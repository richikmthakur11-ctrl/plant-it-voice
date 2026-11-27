"""Black-box HTTP tests. Each test owns a temporary database and server process."""
import json
import os
import socket
import sqlite3
import subprocess
import sys
import tempfile
import time
import unittest
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
from datetime import datetime, timezone
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen
from uuid import uuid4

from backend.database import connection


class NurseryAPI(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.path = Path(tmp.name) / "nursery.db"
        with socket.socket() as probe:
            probe.bind(("127.0.0.1", 0))
            self.port = probe.getsockname()[1]
        self.start()
        self.addCleanup(self.stop)

    def start(self):
        self.server = subprocess.Popen(
            [sys.executable, "-m", "uvicorn", "backend.main:app", "--port", str(self.port),
             "--host", "127.0.0.1", "--log-level", "warning", "--no-access-log"],
            env={**os.environ, "PLANT_IT_DB": str(self.path)},
        )
        for _ in range(120):
            if self.server.poll() is not None:
                self.fail("Server exited during startup")
            try:
                if self.api("health")[0] == 200:
                    return
            except (ConnectionError, URLError):
                pass
            time.sleep(0.05)
        self.stop()
        self.fail("Server did not start")

    def stop(self):
        self.server.terminate()
        self.server.wait(timeout=10)

    def api(self, path, body=None):
        request = Request(f"http://127.0.0.1:{self.port}/api/{path}",
                          data=None if body is None else json.dumps(body).encode(),
                          headers={"Content-Type": "application/json"})
        try:
            with urlopen(request, timeout=6) as response:
                return response.status, json.load(response)
        except HTTPError as err:
            with err:
                return err.code, json.load(err)

    def sale(self, **changes):
        return {"productId": "MP", "quantity": 2, "expectedPricePaise": 12000,
                "requestId": str(uuid4()), **changes}

    def snapshot(self):
        return self.api("dashboard")[1], self.api("inventory/movements")[1]

    def test_seed_and_foreign_keys(self):
        data, movements = self.snapshot()
        self.assertEqual([p["stock"] for p in data["products"]], [32,46,5,18,3])
        self.assertEqual((len(data["sales"]), len(movements), data["lowStockCount"]), (5,10,2))
        self.assertEqual(self.api("products")[1], data["products"])
        with connection(self.path) as db:
            self.assertEqual(db.execute("PRAGMA foreign_keys").fetchone()[0], 1)
            self.assertFalse(db.execute("PRAGMA foreign_key_check").fetchall())

    def test_confirm_refresh_and_process_restart(self):
        body = self.sale()
        status, saved = self.api("sales", body)
        self.assertEqual(status, 201)
        self.assertEqual(self.api("products/MP")[1]["stock"], 44)
        self.assertEqual(saved["sales"][0]["totalPaise"], 24000)
        self.assertEqual(saved["sales"][0]["id"], body["requestId"])
        self.assertEqual(self.api("dashboard")[1], saved)  # Fresh page's data request
        before_restart = self.snapshot()
        self.stop()
        self.start()
        self.assertEqual(self.snapshot(), before_restart)
        self.assertEqual(self.api("sales", body)[0], 200)
        self.assertEqual(self.snapshot(), before_restart)

    def test_restock_and_duplicate(self):
        entry = {"requestId": str(uuid4()), "quantity": 3, "productId": "PL"}
        self.assertEqual(self.api("inventory/restock", entry)[0], 201)
        self.assertEqual(self.api("inventory/restock", entry)[0], 200)
        self.assertEqual(self.api("products/PL")[1]["stock"], 6)
        self.assertEqual(len(self.api("sales")[1]), 5)
        self.assertEqual(self.api("inventory/movements")[1][0]["delta"], 3)

    def test_invalid_requests_are_read_only(self):
        before = self.snapshot()
        for field, values in {"quantity": [0,-1,1.5,"2",True,10000],
                              "expectedPricePaise": [0,-1,1.5,"12000",True],
                              "productId": ["","?"], "requestId":["wrong"]}.items():
            for value in values:
                with self.subTest(field=field,value=value):
                    self.assertEqual(self.api("sales", self.sale(**{field:value}))[0], 422)
        for change, code in [({"productId":"unknown"},404), ({"quantity":47},409),
                             ({"expectedPricePaise":1},409), ({"totalPaise":1},422)]:
            self.assertEqual(self.api("sales", self.sale(**change))[0], code)
        self.assertEqual(self.snapshot(), before)

    def test_duplicate_and_conflicting_reuse(self):
        entry = self.sale()
        with ThreadPoolExecutor(2) as pool:
            results = list(pool.map(lambda _: self.api("sales",entry)[0], range(2)))
        self.assertEqual(sorted(results), [200,201])
        before = self.snapshot()
        self.assertEqual(self.api("sales",{**entry,"quantity":3})[0],409)
        self.assertEqual(self.api("inventory/restock",{k:v for k,v in entry.items() if k!="expectedPricePaise"})[0],409)
        self.assertEqual(self.snapshot(),before)
        self.assertEqual(self.api("products/MP")[1]["stock"],44)

    def test_competing_sales_cannot_oversell(self):
        with ThreadPoolExecutor(2) as pool:
            results = list(pool.map(lambda _: self.api("sales",self.sale(quantity=46))[0], range(2)))
        self.assertEqual(sorted(results),[201,409])
        self.assertEqual(self.api("products/MP")[1]["stock"],0)

    def test_failure_after_stock_update_rolls_back(self):
        before = self.snapshot()
        with connection(self.path, write=True) as db:
            db.execute("""CREATE TRIGGER fail_sale BEFORE INSERT ON sales
                       BEGIN SELECT RAISE(ABORT,'injected test failure'); END""")
        with self.assertRaises(HTTPError) as ctx:
            urlopen(Request(f"http://127.0.0.1:{self.port}/api/sales",data=json.dumps(self.sale()).encode(),
                            headers={"Content-Type":"application/json"}))
        self.assertEqual(ctx.exception.code,500)
        ctx.exception.close()
        self.assertEqual(self.snapshot(),before)

    def test_reports_and_kolkata_boundary(self):
        day = "2020-02-02"
        start = int(datetime(2020,2,1,18,30,tzinfo=timezone.utc).timestamp()*1000)
        with connection(self.path,write=True) as db:
            for at, qty in [(start-1,1),(start,2),(start+86400000-1,3),(start+86400000,4)]:
                key = str(uuid4())
                db.execute("INSERT INTO inventory_movements VALUES (?,'MP','sale',?,?)",(key,-qty,at))
                db.execute("INSERT INTO sales(id,product_id,quantity,unit_price_paise,at) VALUES (?,'MP',?,12000,?)",(key,qty,at))
                db.execute("UPDATE products SET stock=stock-? WHERE id='MP'",(qty,))
        result = self.api("reports/daily?day="+day)[1]
        self.assertEqual((result["revenuePaise"],result["saleCount"]),(60000,2))
        dashboard = self.api("dashboard")[1]
        self.assertEqual(dashboard["report"],self.api("reports/daily")[1])
        with closing(sqlite3.connect(self.path)) as db:
            self.assertEqual(db.execute("SELECT SUM(stock) FROM products").fetchone()[0],dashboard["totalInventory"])
            self.assertEqual(dashboard["report"]["revenuePaise"],216000)

    def interpret(self, text, language="en"):
        status, result = self.api("commands/interpret", {"text":text,"language":language})
        self.assertEqual(status,200)
        return result

    def test_bilingual_sale_previews(self):
        before = self.snapshot()
        phrases = ["Sell two Money Plants", "বিক্রি ২ মানি প্ল্যান্ট", "sell ২টি মানি প্ল্যান্ট",
                   "দুটি মানি প্ল্যান্ট ১২০ টাকা প্রতি বিক্রি করেছি", "sold two MP for 240 rupees total",
                   "SELL ２ MONEY PLANTS"]
        for phrase in phrases:
            with self.subTest(phrase=phrase):
                result = self.interpret(phrase,"bn")
                self.assertEqual(result["intent"],"RECORD_SALE")
                self.assertTrue(result["requiresConfirmation"])
                preview = result["preview"].copy()
                basis = preview.pop("priceBasis")
                terms = preview.pop("explicitPrice")
                self.assertIn(basis, ("catalog","unit","total"))
                self.assertEqual(terms is None, basis == "catalog")
                self.assertEqual(preview,dict(productId="MP",quantity=2,stockAfter=44,
                                                        unitPricePaise=12000,totalPaise=24000))
        self.assertEqual(self.snapshot(),before)

    def test_stock_and_revenue_commands(self):
        before = self.snapshot()
        for phrase in ["restock three Peace Lilies","ADD ৩ PL to stock","তিনটি পিস লিলি যোগ করুন"]:
            result = self.interpret(phrase)
            self.assertEqual(result["intent"],"ADD_STOCK")
            self.assertEqual(result["preview"]["stockAfter"],6)
            self.assertIsNone(result["unitPricePaise"])
        for phrase in ["How many Money Plants are left?", "মানি প্ল্যান্টের স্টক কত?", "stock of MP"]:
            result = self.interpret(phrase)
            self.assertEqual(result["intent"],"CHECK_STOCK")
            self.assertEqual(result["availableStock"],46)
            self.assertFalse(result["requiresConfirmation"])
        for phrase in ["আজকের আয় কত?", "Today's revenue", "আজকের revenue কত"]:
            result = self.interpret(phrase,"bn")
            self.assertEqual(result["intent"],"DAILY_REVENUE")
            self.assertEqual(result["revenuePaise"],before[0]["report"]["revenuePaise"])
            self.assertIn("আয়",result["message"])
        self.assertEqual(self.snapshot(),before)

    def test_clarifications_and_unsupported_commands(self):
        before = self.snapshot()
        for phrase, field in [
            ("Sold three Snake Plants for 200 rupees","priceBasis"),
            ("Sell SP","quantity"),("Sell MP for 120 each","quantity"),
            ("Sell 3 SP at 0 each","price"),("Sell 1 unknown","productId"),("sell 2 plant","productId"),
            ("Sell 99 SP","quantity"),("Sell 0 MP","quantity"),("Sell -2 MP","command"),
            ("Sell 1.5 MP","command"),("sell 2 MP and add 1 MP","command"),
            ("Sell 2 MP SP","command"),("sell 2 MP sell 1","command"),
            ("order pizza","command"),("do not sell 2 MP","command"),("Add 2 MP for ₹40","priceBasis")
        ]:
            with self.subTest(phrase=phrase):
                result = self.interpret(phrase)
                self.assertIn(field,result["missingInformation"])
                self.assertTrue(result["requiresClarification"])
                self.assertFalse(result["requiresConfirmation"])
                self.assertIsNone(result["preview"])
        self.assertEqual(self.snapshot(),before)

    def test_command_input_validation_and_catalog_source(self):
        for invalid in [{"text":" "},{"text":"a"*401},{"text":"sell 2 MP","language":"fr"},
                        {"text":"sell 2 MP","totalPaise":1}]:
            self.assertEqual(self.api("commands/interpret",invalid)[0],422)
        with connection(self.path,write=True) as db:
            db.execute("UPDATE products SET en='Jade',bn='জেড' WHERE id='MP'")
        self.assertEqual(self.interpret("Stock of Jade")["productId"],"MP")
        self.assertTrue(self.interpret("Sell 2 Money Plant")["requiresClarification"])
        self.assertEqual(self.interpret("জেড কত আছে")["availableStock"],46)

    def test_custom_prices_costs_and_replays(self):
        for action, kind, field in [("Sell","sales","sellingPrice"),("Add","inventory/restock","purchaseCost")]:
            for basis, suffix, expected in [("total","total",20000),("unit","each",60000)]:
                result = self.interpret(f"{action} 3 MP for 200 rupees {suffix}")
                preview = result["preview"]
                self.assertEqual(preview["totalPaise"],expected)
                entry = {"requestId":str(uuid4()),"quantity":3,"productId":"MP",field:preview["explicitPrice"]}
                status, snapshot = self.api(kind,entry)
                self.assertEqual(status,201)
                if kind == "sales":
                    self.assertEqual(snapshot["sales"][0]["totalPaise"],expected)
                else:
                    self.assertEqual(self.api("inventory/movements")[1][0]["purchaseTotalPaise"],expected)
                self.assertEqual(self.api(kind,entry)[0],200)
                self.assertEqual(self.api(kind,{**entry,field:{"basis":basis,"amountPaise":20001}})[0],409)
        self.assertEqual(self.api("products/MP")[1]["pricePaise"],12000)
        self.assertEqual(self.interpret("Sold two MP")["preview"]["priceBasis"],"catalog")
        old = self.snapshot()
        self.stop()
        self.start()
        self.assertEqual(self.snapshot(),old)

    def test_upgrade_existing_v1_database(self):
        from backend.seed import seed
        self.stop()
        self.path = self.path.with_name("legacy.db")
        schema = Path(__file__).resolve().parents[1].joinpath("schema.sql").read_text()
        with closing(sqlite3.connect(self.path)) as db:
            db.executescript(schema)
            seed(db)
            key = str(uuid4())
            db.execute("INSERT INTO inventory_movements VALUES (?,'SP','sale',-1,123456)",(key,))
            db.execute("INSERT INTO sales(id,product_id,quantity,unit_price_paise,at) VALUES (?,'SP',1,25000,123456)",(key,))
            db.execute("UPDATE products SET stock=stock-1 WHERE id='SP'")
            db.execute("PRAGMA user_version=1")
            db.commit()
            def legacy_records():
                return [db.execute(sql).fetchall() for sql in (
                    "SELECT * FROM products ORDER BY id","SELECT * FROM inventory_movements ORDER BY id",
                    "SELECT id,product_id,quantity,unit_price_paise,total_paise,at FROM sales ORDER BY id")]
            original = legacy_records()
            self.start()
            self.assertEqual(legacy_records(),original)
            self.assertEqual(db.execute("PRAGMA user_version").fetchone()[0],2)
            self.assertEqual(db.execute("PRAGMA foreign_key_check").fetchall(),[])
        self.assertEqual(self.api("sales",self.sale(requestId=key,productId="SP",quantity=1,expectedPricePaise=25000))[0],200)

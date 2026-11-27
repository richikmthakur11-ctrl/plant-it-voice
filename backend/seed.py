from datetime import datetime
from uuid import uuid4
from zoneinfo import ZoneInfo

KOLKATA = ZoneInfo("Asia/Kolkata")
PLANTS = [
    ("SP", "Snake Plant", "স্নেক প্ল্যান্ট", 32, 25000),
    ("MP", "Money Plant", "মানি প্ল্যান্ট", 46, 12000),
    ("MO", "Monstera", "মনস্টেরা", 5, 65000),
    ("AD", "Adenium", "অ্যাডেনিয়াম", 18, 35000),
    ("PL", "Peace Lily", "পিস লিলি", 3, 32000),
]


def seed(db):
    now = datetime.now(KOLKATA)
    midnight = int(now.replace(hour=0, minute=0, second=0, microsecond=0).timestamp()*1000)
    for i, (pid, en, bn, remaining, price) in enumerate(PLANTS):
        qty = 1 + i % 2
        at = max(midnight, int(now.timestamp()*1000) - (i+1)*17*60000)
        sale_id = str(uuid4())
        db.execute("INSERT INTO products VALUES (?,?,?,?,?)", (pid, en, bn, remaining, price))
        db.execute("INSERT INTO inventory_movements VALUES (?,?,?,?,?)",
                   (str(uuid4()), pid, "opening", remaining+qty, midnight))
        db.execute("INSERT INTO inventory_movements VALUES (?,?,?,?,?)", (sale_id, pid, "sale", -qty, at))
        db.execute("INSERT INTO sales(id,product_id,quantity,unit_price_paise,at) VALUES (?,?,?,?,?)",
                   (sale_id, pid, qty, price, at))

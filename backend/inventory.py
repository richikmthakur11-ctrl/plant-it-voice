from datetime import date, datetime, time, timedelta
from fastapi import HTTPException

from .seed import KOLKATA


def rows(db, sql, args=()):
    return [dict(r) for r in db.execute(sql, args)]


def products(db):
    return rows(db, "SELECT id,en,bn,stock,price_paise AS pricePaise FROM products ORDER BY rowid")


def product(db, pid):
    row = db.execute("SELECT id,en,bn,stock,price_paise AS pricePaise FROM products WHERE id=?", (pid,)).fetchone()
    if row is None:
        raise HTTPException(404, "Unknown product")
    return dict(row)


def sales(db):
    return rows(db, """SELECT id,product_id AS productId,quantity,unit_price_paise AS unitPricePaise,
        total_paise AS totalPaise,price_basis AS priceBasis,at FROM sales ORDER BY at DESC,rowid DESC""")


def daily(db, day: date | None = None):
    day = day or datetime.now(KOLKATA).date()
    if day == date.max:
        raise HTTPException(422, "Report day must have a representable next day")
    start = datetime.combine(day, time.min, KOLKATA)
    bounds = [int(t.timestamp()*1000) for t in (start, start+timedelta(days=1))]
    totals = rows(db, """SELECT product_id AS productId, SUM(total_paise) AS revenuePaise,
        COUNT(*) AS saleCount FROM sales WHERE at>=? AND at<? GROUP BY product_id""", bounds)
    return {"day": day.isoformat(), "timezone": "Asia/Kolkata", "byProduct": totals,
            "revenuePaise": sum(r["revenuePaise"] for r in totals),
            "saleCount": sum(r["saleCount"] for r in totals)}


def dashboard(db):
    items = products(db)
    return {"products": items, "sales": sales(db), "report": daily(db),
            "totalInventory": sum(p["stock"] for p in items),
            "lowStockLimit": 5, "lowStockCount": sum(p["stock"] <= 5 for p in items)}

from time import time_ns

from fastapi import HTTPException

from .inventory import product
from .schemas import SaleEntry


def record(db, entry):
    """Caller holds BEGIN IMMEDIATE through the duplicate check and all three writes."""
    sale = isinstance(entry, SaleEntry)
    kind = "sale" if sale else "stock"
    delta = -entry.quantity if sale else entry.quantity
    key = str(entry.requestId)
    old = db.execute("""SELECT m.product_id,m.kind,m.delta,s.unit_price_paise
        FROM inventory_movements m LEFT JOIN sales s ON s.id=m.id WHERE m.id=?""", (key,)).fetchone()
    if old:
        expected = (entry.productId, kind, delta, entry.expectedPricePaise if sale else None)
        if tuple(old) != expected:
            raise HTTPException(409, "Request ID already used for a different entry")
        return False

    item = product(db, entry.productId)
    if sale and entry.expectedPricePaise != item["pricePaise"]:
        raise HTTPException(409, "Price changed. Refresh and review again")
    if item["stock"] + delta < 0:
        raise HTTPException(409, "Insufficient stock")
    at = time_ns() // 1000000
    db.execute("UPDATE products SET stock=stock+? WHERE id=?", (delta, entry.productId))
    db.execute("INSERT INTO inventory_movements VALUES (?,?,?,?,?)", (key, entry.productId, kind, delta, at))
    if sale:
        db.execute("INSERT INTO sales(id,product_id,quantity,unit_price_paise,at) VALUES (?,?,?,?,?)",
                   (key, entry.productId, entry.quantity, item["pricePaise"], at))
    return True

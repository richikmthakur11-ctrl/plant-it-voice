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
    terms = entry.sellingPrice if sale else entry.purchaseCost
    basis = terms.basis if terms else ("catalog" if sale else None)
    amount = terms.amountPaise if terms else (entry.expectedPricePaise if sale else None)
    old = db.execute("""SELECT m.product_id,m.kind,m.delta,coalesce(s.price_basis,c.basis),
        coalesce(s.specified_total_paise,s.unit_price_paise,c.amount_paise)
        FROM inventory_movements m LEFT JOIN sales s ON s.id=m.id LEFT JOIN purchase_costs c ON c.movement_id=m.id WHERE m.id=?""", (key,)).fetchone()
    if old:
        expected = (entry.productId, kind, delta, basis, amount)
        if tuple(old) != expected:
            raise HTTPException(409, "Request ID already used for a different entry")
        return False

    item = product(db, entry.productId)
    if basis == "catalog" and entry.expectedPricePaise != item["pricePaise"]:
        raise HTTPException(409, "Price changed. Refresh and review again")
    if item["stock"] + delta < 0:
        raise HTTPException(409, "Insufficient stock")
    at = time_ns() // 1000000
    db.execute("UPDATE products SET stock=stock+? WHERE id=?", (delta, entry.productId))
    db.execute("INSERT INTO inventory_movements VALUES (?,?,?,?,?)", (key, entry.productId, kind, delta, at))
    if sale:
        db.execute("""INSERT INTO sales(id,product_id,quantity,unit_price_paise,at,price_basis,specified_total_paise)
                      VALUES (?,?,?,?,?,?,?)""",
                   (key, entry.productId, entry.quantity, None if basis == "total" else amount, at,
                    basis, amount if basis == "total" else None))
    elif terms:
        db.execute("INSERT INTO purchase_costs VALUES (?,?,?)", (key, basis, amount))
    return True

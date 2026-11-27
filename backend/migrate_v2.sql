CREATE TABLE sales_v2 (
    id TEXT PRIMARY KEY REFERENCES inventory_movements(id),
    product_id TEXT NOT NULL REFERENCES products(id),
    quantity INTEGER NOT NULL CHECK(quantity BETWEEN 1 AND 9999),
    price_basis TEXT NOT NULL DEFAULT 'catalog' CHECK(price_basis IN ('catalog','unit','total')),
    unit_price_paise INTEGER CHECK(unit_price_paise BETWEEN 1 AND 100000000),
    specified_total_paise INTEGER CHECK(specified_total_paise BETWEEN 1 AND 100000000),
    total_paise INTEGER GENERATED ALWAYS AS (coalesce(specified_total_paise,quantity*unit_price_paise)) STORED,
    at INTEGER NOT NULL,
    CHECK ((price_basis='total' AND specified_total_paise IS NOT NULL AND unit_price_paise IS NULL)
        OR (price_basis!='total' AND unit_price_paise IS NOT NULL AND specified_total_paise IS NULL))
) STRICT;
INSERT INTO sales_v2(id,product_id,quantity,unit_price_paise,at)
SELECT id,product_id,quantity,unit_price_paise,at FROM sales;
DROP TABLE sales;
ALTER TABLE sales_v2 RENAME TO sales;
CREATE INDEX sales_by_time ON sales(at);
CREATE TABLE purchase_costs (
    movement_id TEXT PRIMARY KEY REFERENCES inventory_movements(id),
    basis TEXT NOT NULL CHECK(basis IN ('unit','total')),
    amount_paise INTEGER NOT NULL CHECK(amount_paise BETWEEN 1 AND 100000000)
) STRICT;

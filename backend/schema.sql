CREATE TABLE products (
    id TEXT PRIMARY KEY, en TEXT NOT NULL, bn TEXT NOT NULL,
    stock INTEGER NOT NULL CHECK(stock >= 0),
    price_paise INTEGER NOT NULL CHECK(price_paise BETWEEN 1 AND 100000000)
) STRICT;
CREATE TABLE inventory_movements (
    id TEXT PRIMARY KEY, product_id TEXT NOT NULL REFERENCES products(id),
    kind TEXT NOT NULL CHECK(kind IN ('opening','stock','sale')),
    delta INTEGER NOT NULL CHECK((kind='sale' AND delta<0) OR (kind!='sale' AND delta>0)),
    at INTEGER NOT NULL
) STRICT;
CREATE TABLE sales (
    id TEXT PRIMARY KEY REFERENCES inventory_movements(id),
    product_id TEXT NOT NULL REFERENCES products(id),
    quantity INTEGER NOT NULL CHECK(quantity BETWEEN 1 AND 9999),
    unit_price_paise INTEGER NOT NULL CHECK(unit_price_paise BETWEEN 1 AND 100000000),
    total_paise INTEGER GENERATED ALWAYS AS (quantity * unit_price_paise) STORED,
    at INTEGER NOT NULL
) STRICT;
CREATE INDEX sales_by_time ON sales(at);

BEGIN;

ALTER TABLE products
    ADD COLUMN min_stock_threshold INTEGER NOT NULL DEFAULT 10
    CHECK (min_stock_threshold >= 0);

COMMIT;

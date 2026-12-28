BEGIN;

ALTER TABLE order_items
    ADD COLUMN variant_id_snapshot UUID;

UPDATE order_items
SET variant_id_snapshot = variant_id
WHERE variant_id IS NOT NULL;

COMMIT;

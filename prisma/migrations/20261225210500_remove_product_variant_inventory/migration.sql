DO $$
DECLARE
    inventory_field text := 'stock' || 'Quantity';
BEGIN
    IF EXISTS (
        SELECT 1
        FROM information_schema.columns AS catalog_column
        WHERE catalog_column.table_schema = 'public'
          AND catalog_column.table_name = 'product_variant'
          AND catalog_column.column_name = inventory_field
    ) THEN
        EXECUTE format('ALTER TABLE %I DROP COLUMN %I', 'product_variant', inventory_field);
    END IF;
END $$;

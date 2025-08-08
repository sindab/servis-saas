/*
  # Dodavanje vozila i servisera u stavke radnih naloga

  1. Izmene tabele work_order_items
    - Dodavanje vehicle_id kolone za povezivanje sa vozilima
    - Dodavanje servicer_id kolone za povezivanje sa serviserima
    - Ažuriranje check constraint-a za validaciju tipova stavki

  2. Sigurnost
    - RLS politike ostaju iste jer koriste postojeće company_id logiku
*/

-- Dodaj nove kolone u work_order_items tabelu
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'work_order_items' AND column_name = 'vehicle_id'
  ) THEN
    ALTER TABLE work_order_items ADD COLUMN vehicle_id uuid;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'work_order_items' AND column_name = 'servicer_id'
  ) THEN
    ALTER TABLE work_order_items ADD COLUMN servicer_id uuid;
  END IF;
END $$;

-- Dodaj foreign key constraints
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'work_order_items_vehicle_id_fkey'
  ) THEN
    ALTER TABLE work_order_items 
    ADD CONSTRAINT work_order_items_vehicle_id_fkey 
    FOREIGN KEY (vehicle_id) REFERENCES vehicles(id);
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'work_order_items_servicer_id_fkey'
  ) THEN
    ALTER TABLE work_order_items 
    ADD CONSTRAINT work_order_items_servicer_id_fkey 
    FOREIGN KEY (servicer_id) REFERENCES users(id);
  END IF;
END $$;

-- Ukloni stari check constraint
ALTER TABLE work_order_items DROP CONSTRAINT IF EXISTS work_order_items_item_type_check;

-- Dodaj novi check constraint koji uključuje vozila i servisere
ALTER TABLE work_order_items 
ADD CONSTRAINT work_order_items_item_type_check 
CHECK (
  (((((device_id IS NOT NULL)::integer + 
       (material_id IS NOT NULL)::integer) + 
       (service_id IS NOT NULL)::integer) + 
       (vehicle_id IS NOT NULL)::integer) + 
       (servicer_id IS NOT NULL)::integer) = 1
);

-- Dodaj indexe za performance
CREATE INDEX IF NOT EXISTS work_order_items_vehicle_id_idx ON work_order_items(vehicle_id);
CREATE INDEX IF NOT EXISTS work_order_items_servicer_id_idx ON work_order_items(servicer_id);
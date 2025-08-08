/*
  # Kreiranje tabela za uređaje i materijale

  1. Nove tabele
    - `devices` - uređaji
    - `device_data` - custom podaci za uređaje
    - `materials` - materijali (repromaterijali)
    - `services` - usluge
    - `vehicles` - vozila
    - `material_stock` - stanje lagera materijala

  2. Sigurnost
    - RLS omogućeno na svim tabelama
    - Pristup samo za korisnike iste firme
*/

-- Uređaji
CREATE TABLE IF NOT EXISTS devices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  name text NOT NULL,
  device_model_id uuid REFERENCES device_models(id),
  serial_number text,
  partner_id uuid REFERENCES partners(id),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Custom podaci za uređaje
CREATE TABLE IF NOT EXISTS device_data (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  device_id uuid NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
  name text NOT NULL,
  value text,
  unit_of_measure_id uuid REFERENCES units_of_measure(id),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Materijali
CREATE TABLE IF NOT EXISTS materials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  name text NOT NULL,
  material_type_id uuid REFERENCES material_types(id),
  unit_of_measure_id uuid REFERENCES units_of_measure(id),
  wholesale_price numeric(10,2) DEFAULT 0,
  tax_rate_id uuid REFERENCES tax_rates(id),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Usluge
CREATE TABLE IF NOT EXISTS services (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  name text NOT NULL,
  service_type_id uuid REFERENCES service_types(id), 
  unit_of_measure_id uuid REFERENCES units_of_measure(id),
  wholesale_price numeric(10,2) DEFAULT 0,
  tax_rate_id uuid REFERENCES tax_rates(id),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Vozila
CREATE TABLE IF NOT EXISTS vehicles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  name text NOT NULL,
  license_plate text,
  registration_date date,
  last_service_date date,
  notes text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Stanje lagera materijala
CREATE TABLE IF NOT EXISTS material_stock (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  material_id uuid NOT NULL REFERENCES materials(id) ON DELETE CASCADE,
  quantity numeric(10,3) DEFAULT 0,
  last_updated timestamptz DEFAULT now(),
  UNIQUE(company_id, material_id)
);

-- RLS politike
ALTER TABLE devices ENABLE ROW LEVEL SECURITY;
ALTER TABLE device_data ENABLE ROW LEVEL SECURITY;
ALTER TABLE materials ENABLE ROW LEVEL SECURITY;
ALTER TABLE services ENABLE ROW LEVEL SECURITY;
ALTER TABLE vehicles ENABLE ROW LEVEL SECURITY;
ALTER TABLE material_stock ENABLE ROW LEVEL SECURITY;

-- Politike za sve tabele
DO $$
DECLARE
  table_name text;
BEGIN
  FOR table_name IN VALUES ('devices'), ('materials'), ('services'), ('vehicles'), ('material_stock')
  LOOP
    -- Super admin može sve
    EXECUTE format('
      CREATE POLICY "Super admin can manage %I"
        ON %I
        FOR ALL
        TO authenticated
        USING (
          EXISTS (
            SELECT 1 FROM users 
            WHERE users.id = auth.uid() 
            AND users.role = ''super_admin''
          )
        )', table_name, table_name);

    -- Company users mogu pristupiti samo svojoj firmi
    EXECUTE format('
      CREATE POLICY "Company users can manage own company %I"
        ON %I
        FOR ALL
        TO authenticated
        USING (
          EXISTS (
            SELECT 1 FROM users 
            WHERE users.id = auth.uid() 
            AND users.company_id = %I.company_id
          )
        )', table_name, table_name, table_name);
  END LOOP;
END $$;

-- Posebne politike za device_data (nema company_id kolonu)
CREATE POLICY "Super admin can manage device_data"
  ON device_data
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users 
      WHERE users.id = auth.uid() 
      AND users.role = 'super_admin'
    )
  );

CREATE POLICY "Company users can manage own company device_data"
  ON device_data
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users u
      JOIN devices d ON d.company_id = u.company_id
      WHERE u.id = auth.uid() 
      AND d.id = device_data.device_id
    )
  );

-- Trigger za updated_at
DO $$
DECLARE
  table_name text;
BEGIN
  FOR table_name IN VALUES ('devices'), ('device_data'), ('materials'), ('services'), ('vehicles')
  LOOP
    EXECUTE format('
      CREATE TRIGGER update_%I_updated_at 
      BEFORE UPDATE ON %I
      FOR EACH ROW EXECUTE FUNCTION update_updated_at_column()', table_name, table_name);
  END LOOP;
END $$;

-- Trigger za ažuriranje material_stock.last_updated
CREATE TRIGGER update_material_stock_last_updated 
  BEFORE UPDATE ON material_stock
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Funkcija za ažuriranje stanja lagera
CREATE OR REPLACE FUNCTION update_material_stock(
  p_company_id uuid,
  p_material_id uuid,
  p_quantity_change numeric
)
RETURNS void AS $$
BEGIN
  INSERT INTO material_stock (company_id, material_id, quantity, last_updated)
  VALUES (p_company_id, p_material_id, p_quantity_change, now())
  ON CONFLICT (company_id, material_id)
  DO UPDATE SET 
    quantity = material_stock.quantity + p_quantity_change,
    last_updated = now();
END;
$$ LANGUAGE plpgsql;
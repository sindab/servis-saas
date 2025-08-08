/*
  # Kreiranje osnovnih entiteta sistema

  1. Nove tabele
    - `units_of_measure` - jedinice mjere
    - `device_groups` - grupe uređaja
    - `device_brands` - marke uređaja
    - `device_models` - modeli uređaja
    - `partners` - partneri (vlasnici uređaja)
    - `tax_rates` - tarifne stope
    - `service_types` - tipovi usluga
    - `material_types` - tipovi materijala

  2. Sigurnost
    - RLS omogućeno na svim tabelama
    - Korisnici mogu pristupiti samo podacima svoje firme
*/

-- Jedinice mjere
CREATE TABLE IF NOT EXISTS units_of_measure (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  symbol text NOT NULL,
  name text NOT NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Grupe uređaja
CREATE TABLE IF NOT EXISTS device_groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  name text NOT NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Marke uređaja
CREATE TABLE IF NOT EXISTS device_brands (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  name text NOT NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Modeli uređaja
CREATE TABLE IF NOT EXISTS device_models (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  name text NOT NULL,
  device_group_id uuid REFERENCES device_groups(id),
  device_brand_id uuid REFERENCES device_brands(id),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Partneri
CREATE TABLE IF NOT EXISTS partners (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  name text NOT NULL,
  address text,
  city_id uuid REFERENCES cities(id),
  phone text,
  contact_person text,
  notes text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Tarifne stope
CREATE TABLE IF NOT EXISTS tax_rates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  name text NOT NULL,
  rate numeric(5,2) NOT NULL DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Tipovi usluga
CREATE TABLE IF NOT EXISTS service_types (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  name text NOT NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Tipovi materijala
CREATE TABLE IF NOT EXISTS material_types (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  name text NOT NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- RLS politike
ALTER TABLE units_of_measure ENABLE ROW LEVEL SECURITY;
ALTER TABLE device_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE device_brands ENABLE ROW LEVEL SECURITY;
ALTER TABLE device_models ENABLE ROW LEVEL SECURITY;
ALTER TABLE partners ENABLE ROW LEVEL SECURITY;
ALTER TABLE tax_rates ENABLE ROW LEVEL SECURITY;
ALTER TABLE service_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE material_types ENABLE ROW LEVEL SECURITY;

-- Generička politika za sve tabele - korisnici mogu pristupiti samo podacima svoje firme
DO $$
DECLARE
  table_name text;
BEGIN
  FOR table_name IN VALUES ('units_of_measure'), ('device_groups'), ('device_brands'), ('device_models'), ('partners'), ('tax_rates'), ('service_types'), ('material_types')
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

    -- Company admin i serviseri mogu pristupiti samo svojoj firmi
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

-- Trigger za updated_at
DO $$
DECLARE
  table_name text;
BEGIN
  FOR table_name IN VALUES ('units_of_measure'), ('device_groups'), ('device_brands'), ('device_models'), ('partners'), ('tax_rates'), ('service_types'), ('material_types')
  LOOP
    EXECUTE format('
      CREATE TRIGGER update_%I_updated_at 
      BEFORE UPDATE ON %I
      FOR EACH ROW EXECUTE FUNCTION update_updated_at_column()', table_name, table_name);
  END LOOP;
END $$;
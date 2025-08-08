/*
  # Kreiranje tabela za ulaz materijala

  1. Nove tabele
    - `material_receipts` - glavni ulazi materijala
      - `id` (uuid, primary key)
      - `company_id` (uuid, foreign key)
      - `receipt_number` (text, unique broj ulaza)
      - `receipt_date` (date, datum ulaza)
      - `supplier_name` (text, optional, naziv dobavljača)
      - `total_amount` (numeric, ukupan iznos)
      - `notes` (text, optional, napomene)
      - `created_by` (uuid, foreign key to users)
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)
    
    - `material_receipt_items` - stavke ulaza materijala
      - `id` (uuid, primary key)
      - `receipt_id` (uuid, foreign key)
      - `material_id` (uuid, foreign key)
      - `quantity` (numeric, količina)
      - `unit_price` (numeric, jedinična cena)
      - `total_price` (numeric, ukupna cena)
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)

  2. Bezbednost
    - Omogući RLS na obe tabele
    - Dodaj politike za company users i super admin
*/

-- Kreiranje tabele material_receipts
CREATE TABLE IF NOT EXISTS material_receipts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  receipt_number text NOT NULL,
  receipt_date date NOT NULL DEFAULT CURRENT_DATE,
  supplier_name text,
  total_amount numeric(12,2) DEFAULT 0,
  notes text,
  created_by uuid REFERENCES users(id),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(company_id, receipt_number)
);

-- Kreiranje tabele material_receipt_items
CREATE TABLE IF NOT EXISTS material_receipt_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  receipt_id uuid NOT NULL REFERENCES material_receipts(id) ON DELETE CASCADE,
  material_id uuid NOT NULL REFERENCES materials(id) ON DELETE CASCADE,
  quantity numeric(10,3) NOT NULL DEFAULT 1,
  unit_price numeric(10,2) NOT NULL DEFAULT 0,
  total_price numeric(12,2) NOT NULL DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Omogući RLS
ALTER TABLE material_receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE material_receipt_items ENABLE ROW LEVEL SECURITY;

-- Politike za material_receipts
CREATE POLICY "Company users can manage own company material_receipts"
  ON material_receipts
  FOR ALL
  TO authenticated
  USING (EXISTS (
    SELECT 1 FROM users 
    WHERE users.id = auth.uid() 
    AND users.company_id = material_receipts.company_id
  ));

CREATE POLICY "Super admin can manage material_receipts"
  ON material_receipts
  FOR ALL
  TO authenticated
  USING (EXISTS (
    SELECT 1 FROM users 
    WHERE users.id = auth.uid() 
    AND users.role = 'super_admin'
  ));

-- Politike za material_receipt_items
CREATE POLICY "Company users can manage own company material_receipt_items"
  ON material_receipt_items
  FOR ALL
  TO authenticated
  USING (EXISTS (
    SELECT 1 FROM users u
    JOIN material_receipts mr ON mr.company_id = u.company_id
    WHERE u.id = auth.uid() 
    AND mr.id = material_receipt_items.receipt_id
  ));

CREATE POLICY "Super admin can manage material_receipt_items"
  ON material_receipt_items
  FOR ALL
  TO authenticated
  USING (EXISTS (
    SELECT 1 FROM users 
    WHERE users.id = auth.uid() 
    AND users.role = 'super_admin'
  ));

-- Triggeri za updated_at
CREATE TRIGGER update_material_receipts_updated_at
  BEFORE UPDATE ON material_receipts
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_material_receipt_items_updated_at
  BEFORE UPDATE ON material_receipt_items
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- Indeksi za performanse
CREATE INDEX IF NOT EXISTS material_receipts_company_id_idx ON material_receipts(company_id);
CREATE INDEX IF NOT EXISTS material_receipts_receipt_date_idx ON material_receipts(receipt_date);
CREATE INDEX IF NOT EXISTS material_receipt_items_receipt_id_idx ON material_receipt_items(receipt_id);
CREATE INDEX IF NOT EXISTS material_receipt_items_material_id_idx ON material_receipt_items(material_id);
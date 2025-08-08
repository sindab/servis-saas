/*
  # Create work_order_items table

  1. New Tables
    - `work_order_items`
      - `id` (uuid, primary key)
      - `work_order_id` (uuid, foreign key to work_orders)
      - `device_id` (uuid, optional foreign key to devices)
      - `material_id` (uuid, optional foreign key to materials)
      - `service_id` (uuid, optional foreign key to services)
      - `quantity` (numeric)
      - `unit_price` (numeric)
      - `total_price` (numeric)
      - `description` (text, optional)
      - `created_at` (timestamp)
      - `updated_at` (timestamp)

  2. Security
    - Enable RLS on `work_order_items` table
    - Add policies for company users and super admin

  3. Constraints
    - At least one of device_id, material_id, or service_id must be set
    - All foreign key relationships properly defined
*/

CREATE TABLE IF NOT EXISTS work_order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  work_order_id uuid NOT NULL,
  device_id uuid,
  material_id uuid,
  service_id uuid,
  quantity numeric(10,3) NOT NULL DEFAULT 1,
  unit_price numeric(10,2) NOT NULL DEFAULT 0,
  total_price numeric(10,2) NOT NULL DEFAULT 0,
  description text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  
  -- Constraint to ensure at least one item type is specified
  CONSTRAINT work_order_items_item_type_check CHECK (
    (device_id IS NOT NULL)::int + 
    (material_id IS NOT NULL)::int + 
    (service_id IS NOT NULL)::int = 1
  )
);

-- Add foreign key constraints
ALTER TABLE work_order_items 
ADD CONSTRAINT work_order_items_work_order_id_fkey 
FOREIGN KEY (work_order_id) REFERENCES work_orders(id) ON DELETE CASCADE;

ALTER TABLE work_order_items 
ADD CONSTRAINT work_order_items_device_id_fkey 
FOREIGN KEY (device_id) REFERENCES devices(id);

ALTER TABLE work_order_items 
ADD CONSTRAINT work_order_items_material_id_fkey 
FOREIGN KEY (material_id) REFERENCES materials(id);

ALTER TABLE work_order_items 
ADD CONSTRAINT work_order_items_service_id_fkey 
FOREIGN KEY (service_id) REFERENCES services(id);

-- Enable RLS
ALTER TABLE work_order_items ENABLE ROW LEVEL SECURITY;

-- Create policies
CREATE POLICY "Company users can manage own company work_order_items"
  ON work_order_items
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users u
      JOIN work_orders wo ON wo.company_id = u.company_id
      WHERE u.id = auth.uid() AND wo.id = work_order_items.work_order_id
    )
  );

CREATE POLICY "Super admin can manage work_order_items"
  ON work_order_items
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid() AND users.role = 'super_admin'
    )
  );

-- Create trigger for updated_at
CREATE TRIGGER update_work_order_items_updated_at
  BEFORE UPDATE ON work_order_items
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- Create indexes for better performance
CREATE INDEX work_order_items_work_order_id_idx ON work_order_items(work_order_id);
CREATE INDEX work_order_items_device_id_idx ON work_order_items(device_id);
CREATE INDEX work_order_items_material_id_idx ON work_order_items(material_id);
CREATE INDEX work_order_items_service_id_idx ON work_order_items(service_id);
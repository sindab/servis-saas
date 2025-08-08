/*
  # Create work_orders table

  1. New Tables
    - `work_orders`
      - `id` (uuid, primary key)
      - `company_id` (uuid, foreign key to companies)
      - `order_number` (text, unique order number)
      - `received_at` (timestamp, when order was received)
      - `opened_at` (timestamp, when work started)
      - `closed_at` (timestamp, when work completed)
      - `description` (text, description of work)
      - `partner_id` (uuid, foreign key to partners)
      - `status` (text, order status: open, in_progress, closed)
      - `created_by` (uuid, foreign key to users)
      - `created_at` (timestamp)
      - `updated_at` (timestamp)

  2. Security
    - Enable RLS on `work_orders` table
    - Add policies for company users and super admin
*/

CREATE TABLE IF NOT EXISTS work_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  order_number text NOT NULL,
  received_at timestamptz,
  opened_at timestamptz,
  closed_at timestamptz,
  description text,
  partner_id uuid REFERENCES partners(id),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'closed')),
  created_by uuid REFERENCES users(id),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Enable RLS
ALTER TABLE work_orders ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Company users can manage own company work_orders"
  ON work_orders
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users 
      WHERE users.id = auth.uid() 
      AND users.company_id = work_orders.company_id
    )
  );

CREATE POLICY "Super admin can manage work_orders"
  ON work_orders
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users 
      WHERE users.id = auth.uid() 
      AND users.role = 'super_admin'
    )
  );

-- Create trigger for updated_at
CREATE TRIGGER update_work_orders_updated_at
  BEFORE UPDATE ON work_orders
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- Create index for better performance
CREATE INDEX IF NOT EXISTS work_orders_company_id_idx ON work_orders(company_id);
CREATE INDEX IF NOT EXISTS work_orders_status_idx ON work_orders(status);
CREATE INDEX IF NOT EXISTS work_orders_partner_id_idx ON work_orders(partner_id);
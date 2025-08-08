/*
  # Fix infinite recursion in users RLS policies

  1. Security Changes
    - Drop existing problematic policies that cause infinite recursion
    - Create new policies that don't reference users table from within users policies
    - Use auth.uid() directly instead of subqueries to users table

  2. Policy Changes
    - Users can read their own data using auth.uid() = id
    - Super admin policy uses auth.jwt() to check role claim
    - Company admin policy uses auth.jwt() to check role and company claims
*/

-- Drop existing problematic policies
DROP POLICY IF EXISTS "Users can read own data" ON users;
DROP POLICY IF EXISTS "Super admin can manage all users" ON users;
DROP POLICY IF EXISTS "Company admin can manage company users" ON users;

-- Create new policies without recursion
CREATE POLICY "Users can read own data"
  ON users
  FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

CREATE POLICY "Super admin can manage all users"
  ON users
  FOR ALL
  TO authenticated
  USING (
    (auth.jwt() ->> 'role')::text = 'super_admin'
  );

CREATE POLICY "Company admin can manage company users"
  ON users
  FOR ALL
  TO authenticated
  USING (
    (auth.jwt() ->> 'role')::text = 'company_admin' 
    AND (auth.jwt() ->> 'company_id')::uuid = company_id
  );

-- Update users can update their own basic info
CREATE POLICY "Users can update own basic info"
  ON users
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);
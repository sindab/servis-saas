/*
  # Fix infinite recursion in users RLS policies

  1. Security Changes
    - Drop all existing problematic policies on users table
    - Create simple, non-recursive policies
    - Use only auth.uid() and auth.jwt() functions to avoid recursion

  2. New Policies
    - Users can read their own data
    - Super admin can manage all users (using JWT claims)
    - Company admin can manage company users (using JWT claims)
    - Users can update their own basic info
*/

-- Drop all existing policies on users table to start fresh
DROP POLICY IF EXISTS "Users can read own data" ON users;
DROP POLICY IF EXISTS "Users can update own basic info" ON users;
DROP POLICY IF EXISTS "Company admin can manage company users" ON users;
DROP POLICY IF EXISTS "Super admin can manage all users" ON users;

-- Create simple, non-recursive policies
CREATE POLICY "Users can read own data"
  ON users
  FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

CREATE POLICY "Users can update own basic info"
  ON users
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

CREATE POLICY "Super admin can manage all users"
  ON users
  FOR ALL
  TO authenticated
  USING (
    (auth.jwt() ->> 'role') = 'super_admin'
  )
  WITH CHECK (
    (auth.jwt() ->> 'role') = 'super_admin'
  );

CREATE POLICY "Company admin can manage company users"
  ON users
  FOR ALL
  TO authenticated
  USING (
    (auth.jwt() ->> 'role') = 'company_admin' 
    AND (auth.jwt() ->> 'company_id')::uuid = company_id
  )
  WITH CHECK (
    (auth.jwt() ->> 'role') = 'company_admin' 
    AND (auth.jwt() ->> 'company_id')::uuid = company_id
  );
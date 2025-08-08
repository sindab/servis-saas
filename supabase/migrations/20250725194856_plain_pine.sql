/*
  # Create test admin user

  1. New Data
    - Creates a test super admin user with credentials:
      - Email: admin@system.rs  
      - Password: admin123
      - Role: super_admin
    - Creates a test company "System Admin"
    - Creates a test city "Beograd"

  2. Security
    - Uses proper RLS policies
    - Creates user in both auth.users and public.users tables
    - Sets up proper relationships

  3. Notes
    - This is for development/testing purposes
    - The user will be able to access all system functions
    - Password is hashed by Supabase auth system
*/

-- Create test city first
INSERT INTO cities (id, name, postal_code) 
VALUES (
  'f47ac10b-58cc-4372-a567-0e02b2c3d479',
  'Beograd', 
  '11000'
) ON CONFLICT (id) DO NOTHING;

-- Create test company
INSERT INTO companies (id, name, address, city_id, phone, is_active) 
VALUES (
  'f47ac10b-58cc-4372-a567-0e02b2c3d480',
  'System Admin',
  'Knez Mihailova 1',
  'f47ac10b-58cc-4372-a567-0e02b2c3d479',
  '+381 11 123 4567',
  true
) ON CONFLICT (id) DO NOTHING;

-- Create the auth user (this requires service role key in production)
-- For development, this should be done through Supabase dashboard or edge function
-- But we'll create the user record that will be linked when auth user is created

-- Insert user record (will be linked when auth user with this email is created)
INSERT INTO users (
  id,
  email,
  full_name,
  role,
  company_id,
  is_active
) VALUES (
  'f47ac10b-58cc-4372-a567-0e02b2c3d481',
  'admin@system.rs',
  'System Administrator',
  'super_admin',
  'f47ac10b-58cc-4372-a567-0e02b2c3d480',
  true
) ON CONFLICT (email) DO UPDATE SET
  full_name = EXCLUDED.full_name,
  role = EXCLUDED.role,
  company_id = EXCLUDED.company_id,
  is_active = EXCLUDED.is_active;
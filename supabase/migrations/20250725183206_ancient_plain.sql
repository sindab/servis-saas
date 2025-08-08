/*
  # Dodavanje početnih podataka

  1. Kreiranje default super admin korisnika
    - Email: admin@system.rs
    - Password: admin123
    - Role: super_admin

  2. Osnovni gradovi i test podaci
*/

-- Dodavanje osnovnih gradova
INSERT INTO cities (name, postal_code) VALUES
('Beograd', '11000'),
('Novi Sad', '21000'),
('Niš', '18000'),
('Kragujevac', '34000'),
('Subotica', '24000');

-- Funkcija za kreiranje super admin korisnika
CREATE OR REPLACE FUNCTION create_super_admin()
RETURNS void AS $$
DECLARE
  admin_user_id uuid;
BEGIN
  -- Kreiramo korisnika u auth.users tabeli
  INSERT INTO auth.users (
    instance_id,
    id,
    aud,
    role,
    email,
    encrypted_password,
    email_confirmed_at,
    invited_at,
    confirmation_token,
    confirmation_sent_at,
    recovery_token,
    recovery_sent_at,
    email_change_token_new,
    email_change,
    email_change_sent_at,
    last_sign_in_at,
    raw_app_meta_data,
    raw_user_meta_data,
    is_super_admin,
    created_at,
    updated_at,
    phone,
    phone_confirmed_at,
    phone_change,
    phone_change_token,
    phone_change_sent_at,
    email_change_token_current,
    email_change_confirm_status,
    banned_until,
    reauthentication_token,
    reauthentication_sent_at
  ) VALUES (
    '00000000-0000-0000-0000-000000000000',
    gen_random_uuid(),
    'authenticated',
    'authenticated',
    'admin@system.rs',
    crypt('admin123', gen_salt('bf')),
    now(),
    now(),
    '',
    now(),
    '',
    now(),
    '',
    '',
    now(),
    now(),
    '{"provider":"email","providers":["email"]}',
    '{}',
    false,
    now(),
    now(),
    null,
    null,
    '',
    '',
    now(),
    '',
    0,
    now(),
    '',
    now()
  )
  RETURNING id INTO admin_user_id;

  -- Dodajemo korisnika u našu users tabelu
  INSERT INTO users (id, email, full_name, role, is_active)
  VALUES (admin_user_id, 'admin@system.rs', 'Super Administrator', 'super_admin', true);

EXCEPTION
  WHEN unique_violation THEN
    -- Korisnik već postoji, ignorišemo grešku
    RAISE NOTICE 'Super admin user already exists';
END;
$$ LANGUAGE plpgsql;

-- Pozivamo funkciju za kreiranje super admin-a
SELECT create_super_admin();

-- Test firma za razvoj
DO $$
DECLARE
  test_company_id uuid;
  test_city_id uuid;
BEGIN
  -- Dodajemo test firmu
  SELECT id INTO test_city_id FROM cities WHERE name = 'Beograd' LIMIT 1;
  
  INSERT INTO companies (name, address, city_id, phone, is_active)
  VALUES ('Test Servis d.o.o.', 'Knez Mihailova 1', test_city_id, '+381 11 123-456', true)
  RETURNING id INTO test_company_id;

  -- Dodajemo osnovne jedinice mjere
  INSERT INTO units_of_measure (company_id, symbol, name) VALUES
  (test_company_id, 'kom', 'Komad'),
  (test_company_id, 'kg', 'Kilogram'),
  (test_company_id, 'l', 'Litar'),
  (test_company_id, 'm', 'Metar'),
  (test_company_id, 'h', 'Sat');

  -- Dodajemo osnovne tarifne stope
  INSERT INTO tax_rates (company_id, name, rate) VALUES
  (test_company_id, 'Osnovni PDV', 20.00),
  (test_company_id, 'Sniženi PDV', 10.00),
  (test_company_id, 'Bez PDV', 0.00);

EXCEPTION
  WHEN OTHERS THEN
    RAISE NOTICE 'Test data already exists or error occurred: %', SQLERRM;
END $$;

-- Čistimo funkciju
DROP FUNCTION IF EXISTS create_super_admin();
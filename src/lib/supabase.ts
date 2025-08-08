import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Missing Supabase environment variables');
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

// Helper funkcije za autentifikaciju
export const auth = {
  signIn: async (email: string, password: string) => {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    return { data, error };
  },

  signOut: async () => {
    const { error } = await supabase.auth.signOut();
    return { error };
  },

  getCurrentUser: async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return null;

    // Dobijamo dodatne informacije o korisniku
    const { data: userData } = await supabase
      .from('users')
      .select(`
        *,
        company:companies(*)
      `)
      .eq('id', user.id)
      .single();

    return userData;
  }
};

// Tipovi za TypeScript
export interface User {
  id: string;
  email: string;
  full_name: string;
  role: 'super_admin' | 'company_admin' | 'serviser';
  company_id?: string;
  is_active: boolean;
  company?: Company;
}

export interface Company {
  id: string;
  name: string;
  address?: string;
  city_id?: string;
  phone?: string;
  bank_account?: string;
  is_active: boolean;
}

export interface City {
  id: string;
  name: string;
  postal_code?: string;
}

export interface Partner {
  id: string;
  company_id: string;
  name: string;
  address?: string;
  city_id?: string;
  phone?: string;
  contact_person?: string;
  notes?: string;
}

export interface WorkOrder {
  id: string;
  company_id: string;
  order_number: string;
  received_at?: string;
  opened_at?: string;
  closed_at?: string;
  description?: string;
  partner_id?: string;
  status: 'open' | 'in_progress' | 'closed';
  created_by?: string;
  partner?: Partner;
}
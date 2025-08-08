import React, { useEffect, useState } from 'react';
import { 
  Plus, 
  Edit2, 
  Trash2, 
  Search, 
  Building2,
  Phone,
  MapPin,
  ToggleLeft,
  ToggleRight,
  UserPlus
} from 'lucide-react';
import { supabase, Company, City } from '../../lib/supabase';

interface CompanyWithUsers extends Company {
  users_count?: number;
  admin_assigned?: boolean;
}

const CompaniesManager: React.FC = () => {
  const [companies, setCompanies] = useState<CompanyWithUsers[]>([]);
  const [cities, setCities] = useState<City[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingCompany, setEditingCompany] = useState<CompanyWithUsers | null>(null);
  const [showAssignAdmin, setShowAssignAdmin] = useState(false);
  const [selectedCompany, setSelectedCompany] = useState<CompanyWithUsers | null>(null);
  const [adminFormData, setAdminFormData] = useState({
    email: '',
    full_name: '',
    password: '',
  });
  const [formData, setFormData] = useState({
    name: '',
    address: '',
    city_id: '',
    phone: '',
    bank_account: '',
    is_active: true,
  });

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      
      const [companiesResult, citiesResult] = await Promise.all([
        supabase
          .from('companies')
          .select(`
            *,
            city:cities(name),
            users!users_company_id_fkey(id, role)
          `)
          .order('name'),
        supabase
          .from('cities')
          .select('*')
          .order('name')
      ]);

      if (companiesResult.data) {
        // Dodaj informacije o korisnicima
        const companiesWithUsers = companiesResult.data.map(company => ({
          ...company,
          users_count: company.users?.length || 0,
          admin_assigned: company.users?.some((user: any) => user.role === 'company_admin') || false
        }));
        setCompanies(companiesWithUsers);
      }
      
      if (citiesResult.data) {
        setCities(citiesResult.data);
      }
    } catch (error) {
      console.error('Error loading data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    try {
      if (editingCompany) {
        const { error } = await supabase
          .from('companies')
          .update(formData)
          .eq('id', editingCompany.id);
        
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('companies')
          .insert([formData]);
        
        if (error) throw error;
      }
      
      setShowForm(false);
      setEditingCompany(null);
      setFormData({
        name: '',
        address: '',
        city_id: '',
        phone: '',
        bank_account: '',
        is_active: true,
      });
      
      loadData();
    } catch (error) {
      console.error('Error saving company:', error);
    }
  };

  const handleAssignAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!selectedCompany) return;
    
    try {
      // Pozovi Edge funkciju za kreiranje korisnika
      const { data, error } = await supabase.functions.invoke('create-user', {
        body: {
          email: adminFormData.email,
          password: adminFormData.password,
          full_name: adminFormData.full_name,
          role: 'company_admin',
          company_id: selectedCompany.id,
        },
      });

      if (error) throw error;
      if (data.error) throw new Error(data.error);
      
      setShowAssignAdmin(false);
      setSelectedCompany(null);
      setAdminFormData({
        email: '',
        full_name: '',
        password: '',
      });
      
      loadData();
      alert('Administrator je uspešno dodeljen firmi!');
    } catch (error) {
      console.error('Error assigning admin:', error);
      alert('Greška pri dodeljivanju administratora: ' + (error as any).message);
    }
  };

  const openAssignAdmin = (company: CompanyWithUsers) => {
    setSelectedCompany(company);
    setShowAssignAdmin(true);
  };

  const handleEdit = (company: CompanyWithUsers) => {
    setEditingCompany(company);
    setFormData({
      name: company.name,
      address: company.address || '',
      city_id: company.city_id || '',
      phone: company.phone || '',
      bank_account: company.bank_account || '',
      is_active: company.is_active,
    });
    setShowForm(true);
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Da li ste sigurni da želite da obrišete ovu firmu?')) {
      return;
    }
    
    try {
      const { error } = await supabase
        .from('companies')
        .delete()
        .eq('id', id);
      
      if (error) throw error;
      
      loadData();
    } catch (error) {
      console.error('Error deleting company:', error);
    }
  };

  const toggleActive = async (company: CompanyWithUsers) => {
    try {
      const { error } = await supabase
        .from('companies')
        .update({ is_active: !company.is_active })
        .eq('id', company.id);
      
      if (error) throw error;
      
      loadData();
    } catch (error) {
      console.error('Error updating company:', error);
    }
  };

  const filteredCompanies = companies.filter(company =>
    company.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (loading) {
    return (
      <div className="p-6">
        <div className="flex items-center justify-center h-64">
          <div className="text-gray-500">Učitavanje...</div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Upravljanje firmama</h1>
          <p className="text-gray-600 mt-1">Dodajte i upravljajte firmama koje koriste sistem</p>
        </div>
        <button
          onClick={() => setShowForm(true)}
          className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors flex items-center space-x-2"
        >
          <Plus className="w-4 h-4" />
          <span>Nova firma</span>
        </button>
      </div>

      {/* Search */}
      <div className="mb-6">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
          <input
            type="text"
            placeholder="Pretraži firme..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10 pr-4 py-2 w-full max-w-md border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          />
        </div>
      </div>

      {/* Companies Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredCompanies.map((company) => (
          <div key={company.id} className="bg-white rounded-lg border border-gray-200 p-6 hover:shadow-lg transition-shadow">
            <div className="flex items-start justify-between">
              <div className="flex items-center space-x-3">
                <div className="p-2 bg-blue-100 rounded-lg">
                  <Building2 className="w-6 h-6 text-blue-600" />
                </div>
                <div>
                  <h3 className="font-semibold text-gray-900">{company.name}</h3>
                  <div className="flex items-center space-x-2 mt-1">
                    <button
                      onClick={() => toggleActive(company)}
                      className="flex items-center space-x-1"
                    >
                      {company.is_active ? (
                        <ToggleRight className="w-5 h-5 text-green-600" />
                      ) : (
                        <ToggleLeft className="w-5 h-5 text-gray-400" />
                      )}
                      <span className={`text-sm ${company.is_active ? 'text-green-600' : 'text-gray-400'}`}>
                        {company.is_active ? 'Aktivna' : 'Neaktivna'}
                      </span>
                    </button>
                  </div>
                </div>
              </div>
              
              <div className="flex items-center space-x-2">
                <button
                  onClick={() => handleEdit(company)}
                  className="p-2 text-gray-400 hover:text-blue-600 transition-colors"
                >
                  <Edit2 className="w-4 h-4" />
                </button>
                <button
                  onClick={() => handleDelete(company.id)}
                  className="p-2 text-gray-400 hover:text-red-600 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="mt-4 space-y-2">
              {company.address && (
                <div className="flex items-center text-sm text-gray-600">
                  <MapPin className="w-4 h-4 mr-2" />
                  <span>{company.address}</span>
                </div>
              )}
              {company.phone && (
                <div className="flex items-center text-sm text-gray-600">
                  <Phone className="w-4 h-4 mr-2" />
                  <span>{company.phone}</span>
                </div>
              )}
            </div>

            <div className="mt-4 pt-4 border-t border-gray-200">
              <div className="flex items-center justify-between">
                <div className="text-xs text-gray-500">
                  {company.users_count} korisnik(a)
                </div>
                {!company.admin_assigned ? (
                  <button 
                    onClick={() => openAssignAdmin(company)}
                    className="text-sm text-blue-600 hover:text-blue-700 flex items-center space-x-1"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>Dodeli administratora</span>
                  </button>
                ) : (
                  <span className="text-sm text-green-600 flex items-center space-x-1">
                    <UserPlus className="w-4 h-4" />
                    <span>Administrator dodeljen</span>
                  </span>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Assign Admin Modal */}
      {showAssignAdmin && selectedCompany && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg max-w-md w-full p-6">
            <h2 className="text-xl font-semibold text-gray-900 mb-4">
              Dodeli administratora firmi "{selectedCompany.name}"
            </h2>
            
            <form onSubmit={handleAssignAdmin} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Email adresa *
                </label>
                <input
                  type="email"
                  value={adminFormData.email}
                  onChange={(e) => setAdminFormData({ ...adminFormData, email: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Puno ime *
                </label>
                <input
                  type="text"
                  value={adminFormData.full_name}
                  onChange={(e) => setAdminFormData({ ...adminFormData, full_name: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Početna lozinka *
                </label>
                <input
                  type="password"
                  value={adminFormData.password}
                  onChange={(e) => setAdminFormData({ ...adminFormData, password: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  required
                  minLength={6}
                />
                <p className="text-xs text-gray-500 mt-1">Minimum 6 karaktera</p>
              </div>

              <div className="flex justify-end space-x-3 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setShowAssignAdmin(false);
                    setSelectedCompany(null);
                    setAdminFormData({
                      email: '',
                      full_name: '',
                      password: '',
                    });
                  }}
                  className="px-4 py-2 text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  Otkaži
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                >
                  Dodeli administratora
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Company Form Modal */}
      {showForm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg max-w-md w-full p-6">
            <h2 className="text-xl font-semibold text-gray-900 mb-4">
              {editingCompany ? 'Izmeni firmu' : 'Nova firma'}
            </h2>
            
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Naziv firme *
                </label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Adresa
                </label>
                <input
                  type="text"
                  value={formData.address}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Grad
                </label>
                <select
                  value={formData.city_id}
                  onChange={(e) => setFormData({ ...formData, city_id: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value="">Izaberite grad</option>
                  {cities.map((city) => (
                    <option key={city.id} value={city.id}>
                      {city.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Telefon
                </label>
                <input
                  type="text"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Žiro račun
                </label>
                <input
                  type="text"
                  value={formData.bank_account}
                  onChange={(e) => setFormData({ ...formData, bank_account: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>

              <div className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  id="is_active"
                  checked={formData.is_active}
                  onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                  className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                />
                <label htmlFor="is_active" className="text-sm text-gray-700">
                  Aktivna firma
                </label>
              </div>

              <div className="flex justify-end space-x-3 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setShowForm(false);
                    setEditingCompany(null);
                    setFormData({
                      name: '',
                      address: '',
                      city_id: '',
                      phone: '',
                      bank_account: '',
                      is_active: true,
                    });
                  }}
                  className="px-4 py-2 text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  Otkaži
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                >
                  {editingCompany ? 'Sačuvaj izmene' : 'Dodaj firmu'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default CompaniesManager;
import React, { useEffect, useState } from 'react';
import { Plus, Edit2, Trash2, Search, Clipboard, DollarSign } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';

interface Service {
  id: string;
  company_id: string;
  name: string;
  service_type_id?: string;
  unit_of_measure_id?: string;
  wholesale_price: number;
  tax_rate_id?: string;
  created_at: string;
  service_type?: { name: string };
  unit_of_measure?: { name: string; symbol: string };
  tax_rate?: { name: string; rate: number };
}

interface ServiceType {
  id: string;
  name: string;
}

interface UnitOfMeasure {
  id: string;
  name: string;
  symbol: string;
}

interface TaxRate {
  id: string;
  name: string;
  rate: number;
}

const ServicesManager: React.FC = () => {
  const { user } = useAuth();
  const [services, setServices] = useState<Service[]>([]);
  const [serviceTypes, setServiceTypes] = useState<ServiceType[]>([]);
  const [unitsOfMeasure, setUnitsOfMeasure] = useState<UnitOfMeasure[]>([]);
  const [taxRates, setTaxRates] = useState<TaxRate[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingService, setEditingService] = useState<Service | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    service_type_id: '',
    unit_of_measure_id: '',
    wholesale_price: 0,
    tax_rate_id: '',
  });

  useEffect(() => {
    if (user && user.company_id) {
      loadData();
    }
  }, [user]);

  const loadData = async () => {
    try {
      setLoading(true);
      
      const [servicesResult, serviceTypesResult, unitsResult, taxRatesResult] = await Promise.all([
        supabase
          .from('services')
          .select(`
            *,
            service_type:service_types(name),
            unit_of_measure:units_of_measure(name, symbol),
            tax_rate:tax_rates(name, rate)
          `)
          .eq('company_id', user!.company_id)
          .order('name'),
        supabase
          .from('service_types')
          .select('*')
          .eq('company_id', user!.company_id)
          .order('name'),
        supabase
          .from('units_of_measure')
          .select('*')
          .eq('company_id', user!.company_id)
          .order('name'),
        supabase
          .from('tax_rates')
          .select('*')
          .eq('company_id', user!.company_id)
          .order('name')
      ]);

      if (servicesResult.data) {
        setServices(servicesResult.data);
      }
      
      if (serviceTypesResult.data) {
        setServiceTypes(serviceTypesResult.data);
      }
      
      if (unitsResult.data) {
        setUnitsOfMeasure(unitsResult.data);
      }
      
      if (taxRatesResult.data) {
        setTaxRates(taxRatesResult.data);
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
      const dataToSave = {
        ...formData,
        company_id: user?.company_id,
        service_type_id: formData.service_type_id || null,
        unit_of_measure_id: formData.unit_of_measure_id || null,
        tax_rate_id: formData.tax_rate_id || null,
      };

      if (editingService) {
        const { error } = await supabase
          .from('services')
          .update(dataToSave)
          .eq('id', editingService.id);
        
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('services')
          .insert([dataToSave]);
        
        if (error) throw error;
      }
      
      setShowForm(false);
      setEditingService(null);
      setFormData({
        name: '',
        service_type_id: '',
        unit_of_measure_id: '',
        wholesale_price: 0,
        tax_rate_id: '',
      });
      
      loadData();
    } catch (error) {
      console.error('Error saving service:', error);
    }
  };

  const handleEdit = (service: Service) => {
    setEditingService(service);
    setFormData({
      name: service.name,
      service_type_id: service.service_type_id || '',
      unit_of_measure_id: service.unit_of_measure_id || '',
      wholesale_price: service.wholesale_price,
      tax_rate_id: service.tax_rate_id || '',
    });
    setShowForm(true);
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Da li ste sigurni da želite da obrišete ovu uslugu?')) {
      return;
    }
    
    try {
      const { error } = await supabase
        .from('services')
        .delete()
        .eq('id', id);
      
      if (error) throw error;
      
      loadData();
    } catch (error) {
      console.error('Error deleting service:', error);
    }
  };

  const filteredServices = services.filter(service =>
    service.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (service.service_type?.name && service.service_type.name.toLowerCase().includes(searchTerm.toLowerCase()))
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
          <h1 className="text-2xl font-bold text-gray-900">Usluge</h1>
          <p className="text-gray-600 mt-1">Upravljanje uslugama koje firma pruža</p>
        </div>
        <button
          onClick={() => setShowForm(true)}
          className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors flex items-center space-x-2"
        >
          <Plus className="w-4 h-4" />
          <span>Nova usluga</span>
        </button>
      </div>

      {/* Search */}
      <div className="mb-6">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
          <input
            type="text"
            placeholder="Pretraži usluge..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10 pr-4 py-2 w-full max-w-md border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          />
        </div>
      </div>

      {/* Services Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredServices.map((service) => (
          <div key={service.id} className="bg-white rounded-lg border border-gray-200 p-6 hover:shadow-lg transition-shadow">
            <div className="flex items-start justify-between">
              <div className="flex items-center space-x-3">
                <div className="p-2 bg-purple-100 rounded-lg">
                  <Clipboard className="w-6 h-6 text-purple-600" />
                </div>
                <div>
                  <h3 className="font-semibold text-gray-900">{service.name}</h3>
                  {service.service_type && (
                    <p className="text-sm text-gray-600">{service.service_type.name}</p>
                  )}
                </div>
              </div>
              
              <div className="flex items-center space-x-2">
                <button
                  onClick={() => handleEdit(service)}
                  className="p-2 text-gray-400 hover:text-blue-600 transition-colors"
                >
                  <Edit2 className="w-4 h-4" />
                </button>
                <button
                  onClick={() => handleDelete(service.id)}
                  className="p-2 text-gray-400 hover:text-red-600 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="mt-4 space-y-2">
              <div className="flex items-center text-sm text-gray-600">
                <DollarSign className="w-4 h-4 mr-2" />
                <span className="font-medium">{service.wholesale_price.toFixed(2)} RSD</span>
                {service.unit_of_measure && (
                  <span className="ml-1">/ {service.unit_of_measure.symbol}</span>
                )}
              </div>
              
              {service.tax_rate && (
                <div className="text-sm text-gray-600">
                  <span className="font-medium">PDV:</span> {service.tax_rate.rate}% ({service.tax_rate.name})
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {filteredServices.length === 0 && (
        <div className="text-center py-12">
          <Clipboard className="w-12 h-12 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">Nema usluga</h3>
          <p className="text-gray-600">Dodajte prvu uslugu klikom na dugme "Nova usluga"</p>
        </div>
      )}

      {/* Form Modal */}
      {showForm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg max-w-md w-full p-6 max-h-[90vh] overflow-y-auto">
            <h2 className="text-xl font-semibold text-gray-900 mb-4">
              {editingService ? 'Izmeni uslugu' : 'Nova usluga'}
            </h2>
            
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Naziv usluge *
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
                  Tip usluge
                </label>
                <select
                  value={formData.service_type_id}
                  onChange={(e) => setFormData({ ...formData, service_type_id: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value="">Izaberite tip</option>
                  {serviceTypes.map((type) => (
                    <option key={type.id} value={type.id}>
                      {type.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Jedinica mere
                </label>
                <select
                  value={formData.unit_of_measure_id}
                  onChange={(e) => setFormData({ ...formData, unit_of_measure_id: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value="">Izaberite jedinicu</option>
                  {unitsOfMeasure.map((unit) => (
                    <option key={unit.id} value={unit.id}>
                      {unit.name} ({unit.symbol})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Veleprodajna cena (RSD) *
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={formData.wholesale_price}
                  onChange={(e) => setFormData({ ...formData, wholesale_price: parseFloat(e.target.value) || 0 })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Poreska stopa
                </label>
                <select
                  value={formData.tax_rate_id}
                  onChange={(e) => setFormData({ ...formData, tax_rate_id: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value="">Izaberite stopu</option>
                  {taxRates.map((rate) => (
                    <option key={rate.id} value={rate.id}>
                      {rate.name} ({rate.rate}%)
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex justify-end space-x-3 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setShowForm(false);
                    setEditingService(null);
                    setFormData({
                      name: '',
                      service_type_id: '',
                      unit_of_measure_id: '',
                      wholesale_price: 0,
                      tax_rate_id: '',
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
                  {editingService ? 'Sačuvaj izmene' : 'Dodaj uslugu'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default ServicesManager;
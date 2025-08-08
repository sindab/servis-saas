import React, { useEffect, useState } from 'react';
import { Plus, Edit2, Trash2, Search, Wrench, Smartphone } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';

interface Device {
  id: string;
  company_id: string;
  name: string;
  device_model_id?: string;
  serial_number?: string;
  partner_id?: string;
  created_at: string;
  device_model?: { name: string; device_brand?: { name: string }; device_group?: { name: string } };
  partner?: { name: string };
}

interface DeviceModel {
  id: string;
  name: string;
  device_brand?: { name: string };
  device_group?: { name: string };
}

interface Partner {
  id: string;
  name: string;
}

const DevicesManager: React.FC = () => {
  const { user } = useAuth();
  const [devices, setDevices] = useState<Device[]>([]);
  const [deviceModels, setDeviceModels] = useState<DeviceModel[]>([]);
  const [partners, setPartners] = useState<Partner[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingDevice, setEditingDevice] = useState<Device | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    device_model_id: '',
    serial_number: '',
    partner_id: '',
  });

  useEffect(() => {
    if (user && user.company_id) {
      loadData();
    }
  }, [user]);

  const loadData = async () => {
    try {
      setLoading(true);
      
      const [devicesResult, deviceModelsResult, partnersResult] = await Promise.all([
        supabase
          .from('devices')
          .select(`
            *,
            device_model:device_models(
              name,
              device_brand:device_brands(name),
              device_group:device_groups(name)
            ),
            partner:partners(name)
          `)
          .eq('company_id', user!.company_id)
          .order('name'),
        supabase
          .from('device_models')
          .select(`
            *,
            device_brand:device_brands(name),
            device_group:device_groups(name)
          `)
          .eq('company_id', user!.company_id)
          .order('name'),
        supabase
          .from('partners')
          .select('id, name')
          .eq('company_id', user!.company_id)
          .order('name')
      ]);

      if (devicesResult.data) {
        setDevices(devicesResult.data);
      }
      
      if (deviceModelsResult.data) {
        setDeviceModels(deviceModelsResult.data);
      }
      
      if (partnersResult.data) {
        setPartners(partnersResult.data);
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
        device_model_id: formData.device_model_id || null,
        partner_id: formData.partner_id || null,
      };

      if (editingDevice) {
        const { error } = await supabase
          .from('devices')
          .update(dataToSave)
          .eq('id', editingDevice.id);
        
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('devices')
          .insert([dataToSave]);
        
        if (error) throw error;
      }
      
      setShowForm(false);
      setEditingDevice(null);
      setFormData({
        name: '',
        device_model_id: '',
        serial_number: '',
        partner_id: '',
      });
      
      loadData();
    } catch (error) {
      console.error('Error saving device:', error);
    }
  };

  const handleEdit = (device: Device) => {
    setEditingDevice(device);
    setFormData({
      name: device.name,
      device_model_id: device.device_model_id || '',
      serial_number: device.serial_number || '',
      partner_id: device.partner_id || '',
    });
    setShowForm(true);
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Da li ste sigurni da želite da obrišete ovaj uređaj?')) {
      return;
    }
    
    try {
      const { error } = await supabase
        .from('devices')
        .delete()
        .eq('id', id);
      
      if (error) throw error;
      
      loadData();
    } catch (error) {
      console.error('Error deleting device:', error);
    }
  };

  const filteredDevices = devices.filter(device =>
    device.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (device.serial_number && device.serial_number.toLowerCase().includes(searchTerm.toLowerCase())) ||
    (device.partner?.name && device.partner.name.toLowerCase().includes(searchTerm.toLowerCase()))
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
          <h1 className="text-2xl font-bold text-gray-900">Uređaji</h1>
          <p className="text-gray-600 mt-1">Upravljanje uređajima u servisu</p>
        </div>
        <button
          onClick={() => setShowForm(true)}
          className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors flex items-center space-x-2"
        >
          <Plus className="w-4 h-4" />
          <span>Novi uređaj</span>
        </button>
      </div>

      {/* Search */}
      <div className="mb-6">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
          <input
            type="text"
            placeholder="Pretraži uređaje..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10 pr-4 py-2 w-full max-w-md border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          />
        </div>
      </div>

      {/* Devices Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredDevices.map((device) => (
          <div key={device.id} className="bg-white rounded-lg border border-gray-200 p-6 hover:shadow-lg transition-shadow">
            <div className="flex items-start justify-between">
              <div className="flex items-center space-x-3">
                <div className="p-2 bg-blue-100 rounded-lg">
                  <Smartphone className="w-6 h-6 text-blue-600" />
                </div>
                <div>
                  <h3 className="font-semibold text-gray-900">{device.name}</h3>
                  {device.device_model && (
                    <p className="text-sm text-gray-600">
                      {device.device_model.device_brand?.name} {device.device_model.name}
                    </p>
                  )}
                </div>
              </div>
              
              <div className="flex items-center space-x-2">
                <button
                  onClick={() => handleEdit(device)}
                  className="p-2 text-gray-400 hover:text-blue-600 transition-colors"
                >
                  <Edit2 className="w-4 h-4" />
                </button>
                <button
                  onClick={() => handleDelete(device.id)}
                  className="p-2 text-gray-400 hover:text-red-600 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="mt-4 space-y-2">
              {device.serial_number && (
                <div className="text-sm text-gray-600">
                  <span className="font-medium">Serijski broj:</span> {device.serial_number}
                </div>
              )}
              {device.partner && (
                <div className="text-sm text-gray-600">
                  <span className="font-medium">Vlasnik:</span> {device.partner.name}
                </div>
              )}
              {device.device_model?.device_group && (
                <div className="text-sm text-gray-600">
                  <span className="font-medium">Grupa:</span> {device.device_model.device_group.name}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {filteredDevices.length === 0 && (
        <div className="text-center py-12">
          <Wrench className="w-12 h-12 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">Nema uređaja</h3>
          <p className="text-gray-600">Dodajte prvi uređaj klikom na dugme "Novi uređaj"</p>
        </div>
      )}

      {/* Form Modal */}
      {showForm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg max-w-md w-full p-6 max-h-[90vh] overflow-y-auto">
            <h2 className="text-xl font-semibold text-gray-900 mb-4">
              {editingDevice ? 'Izmeni uređaj' : 'Novi uređaj'}
            </h2>
            
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Naziv uređaja *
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
                  Model uređaja
                </label>
                <select
                  value={formData.device_model_id}
                  onChange={(e) => setFormData({ ...formData, device_model_id: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value="">Izaberite model</option>
                  {deviceModels.map((model) => (
                    <option key={model.id} value={model.id}>
                      {model.device_brand?.name} {model.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Serijski broj
                </label>
                <input
                  type="text"
                  value={formData.serial_number}
                  onChange={(e) => setFormData({ ...formData, serial_number: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Vlasnik uređaja
                </label>
                <select
                  value={formData.partner_id}
                  onChange={(e) => setFormData({ ...formData, partner_id: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value="">Izaberite vlasnika</option>
                  {partners.map((partner) => (
                    <option key={partner.id} value={partner.id}>
                      {partner.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex justify-end space-x-3 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setShowForm(false);
                    setEditingDevice(null);
                    setFormData({
                      name: '',
                      device_model_id: '',
                      serial_number: '',
                      partner_id: '',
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
                  {editingDevice ? 'Sačuvaj izmene' : 'Dodaj uređaj'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default DevicesManager;
import React, { useEffect, useState } from 'react';
import { 
  X, 
  Edit2, 
  Plus, 
  Trash2, 
  Wrench, 
  Package, 
  Clock, 
  User,
  FileText,
  Save,
  Car,
  Printer
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';

interface WorkOrderDetailsProps {
  workOrderId: string;
  onClose: () => void;
  onUpdate: () => void;
}

interface WorkOrderItem {
  id: string;
  work_order_id: string;
  device_id?: string;
  material_id?: string;
  service_id?: string;
  vehicle_id?: string;
  servicer_id?: string;
  quantity: number;
  unit_price: number;
  total_price: number;
  description?: string;
  device?: { name: string; serial_number?: string };
  material?: { name: string };
  service?: { name: string };
  vehicle?: { name: string; license_plate?: string };
  servicer?: { full_name: string };
}

interface Device {
  id: string;
  name: string;
  serial_number?: string;
}

interface Material {
  id: string;
  name: string;
  wholesale_price: number;
}

interface Service {
  id: string;
  name: string;
  wholesale_price: number;
}

interface Vehicle {
  id: string;
  name: string;
  license_plate?: string;
}

interface Servicer {
  id: string;
  full_name: string;
}

const WorkOrderDetails: React.FC<WorkOrderDetailsProps> = ({ workOrderId, onClose, onUpdate }) => {
  const { user } = useAuth();
  const [workOrder, setWorkOrder] = useState<any>(null);
  const [items, setItems] = useState<WorkOrderItem[]>([]);
  const [devices, setDevices] = useState<Device[]>([]);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [servicers, setServicers] = useState<Servicer[]>([]);
  const [loading, setLoading] = useState(true);
  const [showItemForm, setShowItemForm] = useState(false);
  const [editingItem, setEditingItem] = useState<WorkOrderItem | null>(null);
  const [itemType, setItemType] = useState<'device' | 'material' | 'service' | 'vehicle' | 'servicer'>('device');
  const [itemFormData, setItemFormData] = useState({
    device_id: '',
    material_id: '',
    service_id: '',
    vehicle_id: '',
    servicer_id: '',
    quantity: 1,
    unit_price: 0,
    description: '',
  });

  useEffect(() => {
    loadData();
  }, [workOrderId]);

  const loadData = async () => {
    try {
      setLoading(true);
      
      const [workOrderResult, itemsResult, devicesResult, materialsResult, servicesResult, vehiclesResult, servicersResult] = await Promise.all([
        supabase
          .from('work_orders')
          .select(`
            *,
            partner:partners(name),
            creator:users!work_orders_created_by_fkey(full_name)
          `)
          .eq('id', workOrderId)
          .single(),
        supabase
          .from('work_order_items')
          .select(`
            *,
            device:devices(name, serial_number),
            material:materials(name),
            service:services(name),
            vehicle:vehicles(name, license_plate),
            servicer:users!work_order_items_servicer_id_fkey(full_name)
          `)
          .eq('work_order_id', workOrderId)
          .order('created_at'),
        supabase
          .from('devices')
          .select('id, name, serial_number')
          .eq('company_id', user!.company_id)
          .order('name'),
        supabase
          .from('materials')
          .select('id, name, wholesale_price')
          .eq('company_id', user!.company_id)
          .order('name'),
        supabase
          .from('services')
          .select('id, name, wholesale_price')
          .eq('company_id', user!.company_id)
          .order('name'),
        supabase
          .from('vehicles')
          .select('id, name, license_plate')
          .eq('company_id', user!.company_id)
          .order('name'),
        supabase
          .from('users')
          .select('id, full_name')
          .eq('company_id', user!.company_id)
          .in('role', ['company_admin', 'serviser'])
          .order('full_name')
      ]);

      if (workOrderResult.data) {
        setWorkOrder(workOrderResult.data);
      }
      
      if (itemsResult.data) {
        setItems(itemsResult.data);
      }
      
      if (devicesResult.data) {
        setDevices(devicesResult.data);
      }
      
      if (materialsResult.data) {
        setMaterials(materialsResult.data);
      }
      
      if (servicesResult.data) {
        setServices(servicesResult.data);
      }
      
      if (vehiclesResult.data) {
        setVehicles(vehiclesResult.data);
      }
      
      if (servicersResult.data) {
        setServicers(servicersResult.data);
      }
    } catch (error) {
      console.error('Error loading data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleItemSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    try {
      const dataToSave = {
        work_order_id: workOrderId,
        device_id: itemType === 'device' ? itemFormData.device_id || null : null,
        material_id: itemType === 'material' ? itemFormData.material_id || null : null,
        service_id: itemType === 'service' ? itemFormData.service_id || null : null,
        vehicle_id: itemType === 'vehicle' ? itemFormData.vehicle_id || null : null,
        servicer_id: itemType === 'servicer' ? itemFormData.servicer_id || null : null,
        quantity: itemFormData.quantity,
        unit_price: itemFormData.unit_price,
        total_price: itemFormData.quantity * itemFormData.unit_price,
        description: itemFormData.description || null,
      };

      if (editingItem) {
        const { error } = await supabase
          .from('work_order_items')
          .update(dataToSave)
          .eq('id', editingItem.id);
        
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('work_order_items')
          .insert([dataToSave]);
        
        if (error) throw error;
      }
      
      setShowItemForm(false);
      setEditingItem(null);
      setItemFormData({
        device_id: '',
        material_id: '',
        service_id: '',
        vehicle_id: '',
        servicer_id: '',
        quantity: 1,
        unit_price: 0,
        description: '',
      });
      
      loadData();
    } catch (error) {
      console.error('Error saving item:', error);
    }
  };

  const handleEditItem = (item: WorkOrderItem) => {
    setEditingItem(item);
    
    if (item.device_id) {
      setItemType('device');
      setItemFormData({
        device_id: item.device_id,
        material_id: '',
        service_id: '',
        vehicle_id: '',
        servicer_id: '',
        quantity: item.quantity,
        unit_price: item.unit_price,
        description: item.description || '',
      });
    } else if (item.material_id) {
      setItemType('material');
      setItemFormData({
        device_id: '',
        material_id: item.material_id,
        service_id: '',
        vehicle_id: '',
        servicer_id: '',
        quantity: item.quantity,
        unit_price: item.unit_price,
        description: item.description || '',
      });
    } else if (item.service_id) {
      setItemType('service');
      setItemFormData({
        device_id: '',
        material_id: '',
        service_id: item.service_id,
        vehicle_id: '',
        servicer_id: '',
        quantity: item.quantity,
        unit_price: item.unit_price,
        description: item.description || '',
      });
    } else if (item.vehicle_id) {
      setItemType('vehicle');
      setItemFormData({
        device_id: '',
        material_id: '',
        service_id: '',
        vehicle_id: item.vehicle_id,
        servicer_id: '',
        quantity: item.quantity,
        unit_price: item.unit_price,
        description: item.description || '',
      });
    } else if (item.servicer_id) {
      setItemType('servicer');
      setItemFormData({
        device_id: '',
        material_id: '',
        service_id: '',
        vehicle_id: '',
        servicer_id: item.servicer_id,
        quantity: item.quantity,
        unit_price: item.unit_price,
        description: item.description || '',
      });
    }
    
    setShowItemForm(true);
  };

  const handleDeleteItem = async (id: string) => {
    if (!confirm('Da li ste sigurni da želite da obrišete ovu stavku?')) {
      return;
    }
    
    try {
      const { error } = await supabase
        .from('work_order_items')
        .delete()
        .eq('id', id);
      
      if (error) throw error;
      
      loadData();
    } catch (error) {
      console.error('Error deleting item:', error);
    }
  };

  const handleItemTypeChange = (type: 'device' | 'material' | 'service' | 'vehicle' | 'servicer') => {
    setItemType(type);
    setItemFormData({
      device_id: '',
      material_id: '',
      service_id: '',
      vehicle_id: '',
      servicer_id: '',
      quantity: 1,
      unit_price: 0,
      description: '',
    });
  };

  const handleItemSelection = (value: string) => {
    if (itemType === 'device') {
      setItemFormData({ ...itemFormData, device_id: value });
    } else if (itemType === 'material') {
      const material = materials.find(m => m.id === value);
      setItemFormData({ 
        ...itemFormData, 
        material_id: value,
        unit_price: material?.wholesale_price || 0
      });
    } else if (itemType === 'service') {
      const service = services.find(s => s.id === value);
      setItemFormData({ 
        ...itemFormData, 
        service_id: value,
        unit_price: service?.wholesale_price || 0
      });
    } else if (itemType === 'vehicle') {
      setItemFormData({ ...itemFormData, vehicle_id: value });
    } else if (itemType === 'servicer') {
      setItemFormData({ ...itemFormData, servicer_id: value });
    }
  };

  const getTotalAmount = () => {
    return items.reduce((sum, item) => sum + item.total_price, 0);
  };

  const printWorkOrder = async () => {
    try {
      const printContent = document.getElementById('work-order-print-content');
      if (!printContent) return;

      const canvas = await html2canvas(printContent, {
        scale: 2,
        useCORS: true,
        allowTaint: true,
      });

      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF('p', 'mm', 'a4');
      
      const imgWidth = 210;
      const pageHeight = 295;
      const imgHeight = (canvas.height * imgWidth) / canvas.width;
      let heightLeft = imgHeight;
      let position = 0;

      pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
      heightLeft -= pageHeight;

      while (heightLeft >= 0) {
        position = heightLeft - imgHeight;
        pdf.addPage();
        pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
        heightLeft -= pageHeight;
      }

      pdf.save(`radni-nalog-${workOrder?.order_number}.pdf`);
    } catch (error) {
      console.error('Error printing work order:', error);
    }
  };
  if (loading) {
    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
        <div className="bg-white rounded-lg p-6">
          <div className="text-gray-500">Učitavanje...</div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-lg max-w-4xl w-full max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <div>
            <h2 className="text-xl font-semibold text-gray-900">
              Radni nalog: {workOrder?.order_number}
            </h2>
            <p className="text-sm text-gray-600 mt-1">
              {workOrder?.partner?.name} • {workOrder?.creator?.full_name}
            </p>
          </div>
          <div className="flex items-center space-x-2">
            <button
              onClick={printWorkOrder}
              className="p-2 text-gray-400 hover:text-blue-600 transition-colors"
              title="Štampaj radni nalog"
            >
              <Printer className="w-6 h-6" />
            </button>
            <button
              onClick={onClose}
              className="p-2 text-gray-400 hover:text-gray-600 transition-colors"
            >
              <X className="w-6 h-6" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6">
          <div id="work-order-print-content">
            {/* Work Order Header for Print */}
            <div className="mb-6">
              <div className="text-center mb-6">
                <h1 className="text-2xl font-bold text-gray-900">RADNI NALOG</h1>
                <p className="text-lg text-gray-700 mt-2">{workOrder?.order_number}</p>
              </div>
              
              <div className="grid grid-cols-2 gap-6 mb-6">
                <div>
                  <h3 className="text-sm font-semibold text-gray-900 mb-2">PODACI O NALOGU</h3>
                  <div className="space-y-1 text-sm">
                    <div><span className="font-medium">Broj naloga:</span> {workOrder?.order_number}</div>
                    <div><span className="font-medium">Status:</span> {workOrder?.status}</div>
                    <div><span className="font-medium">Datum kreiranja:</span> {new Date(workOrder?.created_at).toLocaleDateString('sr-RS')}</div>
                    <div><span className="font-medium">Kreirao:</span> {workOrder?.creator?.full_name}</div>
                  </div>
                </div>
                
                <div>
                  <h3 className="text-sm font-semibold text-gray-900 mb-2">PARTNER</h3>
                  <div className="space-y-1 text-sm">
                    <div><span className="font-medium">Naziv:</span> {workOrder?.partner?.name || 'Nije definisan'}</div>
                  </div>
                </div>
              </div>
              
              {workOrder?.description && (
                <div className="mb-6">
                  <h3 className="text-sm font-semibold text-gray-900 mb-2">OPIS PROBLEMA</h3>
                  <p className="text-sm text-gray-700 border border-gray-200 rounded p-3">{workOrder.description}</p>
                </div>
              )}
            </div>

            {/* Items Section */}
            <div className="mb-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-gray-900">Stavke radnog naloga</h3>
                <button
                  onClick={() => setShowItemForm(true)}
                  className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors flex items-center space-x-2 print:hidden"
                >
                  <Plus className="w-4 h-4" />
                  <span>Dodaj stavku</span>
                </button>
              </div>

              {/* Items List */}
              {items.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full border border-gray-200">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase border-b">Tip</th>
                        <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase border-b">Naziv</th>
                        <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase border-b">Količina</th>
                        <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase border-b">Cena</th>
                        <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase border-b">Ukupno</th>
                        <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase border-b print:hidden">Akcije</th>
                      </tr>
                    </thead>
                    <tbody>
                      {items.map((item) => (
                        <tr key={item.id} className="border-b">
                          <td className="px-4 py-2 text-sm">
                            <div className="flex items-center space-x-1">
                              {item.device && <><Wrench className="w-4 h-4 text-blue-600" /><span>Uređaj</span></>}
                              {item.material && <><Package className="w-4 h-4 text-green-600" /><span>Materijal</span></>}
                              {item.service && <><Clock className="w-4 h-4 text-purple-600" /><span>Usluga</span></>}
                              {item.vehicle && <><Car className="w-4 h-4 text-orange-600" /><span>Vozilo</span></>}
                              {item.servicer && <><User className="w-4 h-4 text-indigo-600" /><span>Serviser</span></>}
                            </div>
                          </td>
                          <td className="px-4 py-2 text-sm">
                            <div>
                              <div className="font-medium">
                                {item.device?.name || item.material?.name || item.service?.name || item.vehicle?.name || item.servicer?.full_name}
                              </div>
                              {item.device?.serial_number && (
                                <div className="text-xs text-gray-500">S/N: {item.device.serial_number}</div>
                              )}
                              {item.vehicle?.license_plate && (
                                <div className="text-xs text-gray-500">Tablice: {item.vehicle.license_plate}</div>
                              )}
                              {item.description && (
                                <div className="text-xs text-gray-500 mt-1">{item.description}</div>
                              )}
                            </div>
                          </td>
                          <td className="px-4 py-2 text-sm">{item.quantity}</td>
                          <td className="px-4 py-2 text-sm">{item.unit_price.toFixed(2)} RSD</td>
                          <td className="px-4 py-2 text-sm font-medium">{item.total_price.toFixed(2)} RSD</td>
                          <td className="px-4 py-2 text-sm print:hidden">
                            <div className="flex items-center space-x-2">
                              <button
                                onClick={() => handleEditItem(item)}
                                className="p-1 text-gray-400 hover:text-blue-600 transition-colors"
                              >
                                <Edit2 className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => handleDeleteItem(item.id)}
                                className="p-1 text-gray-400 hover:text-red-600 transition-colors"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="text-center py-8 print:hidden">
                  <FileText className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                  <h3 className="text-lg font-medium text-gray-900 mb-2">Nema stavki</h3>
                  <p className="text-gray-600">Dodajte stavke u radni nalog</p>
                </div>
              )}
            </div>

            {/* Total */}
            {items.length > 0 && (
              <div className="mt-6 pt-4 border-t-2 border-gray-900">
                <div className="flex justify-end">
                  <div className="text-xl font-bold text-gray-900">
                    UKUPNO: {getTotalAmount().toFixed(2)} RSD
                  </div>
                </div>
              </div>
            )}
            
            {/* Signature Section for Print */}
            <div className="mt-12 grid grid-cols-2 gap-12">
              <div>
                <div className="border-t border-gray-400 pt-2">
                  <p className="text-sm text-center">Potpis servisera</p>
                </div>
              </div>
              <div>
                <div className="border-t border-gray-400 pt-2">
                  <p className="text-sm text-center">Potpis klijenta</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Item Form Modal */}
        {showItemForm && (
          <div className="absolute inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-lg max-w-md w-full p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">
                {editingItem ? 'Izmeni stavku' : 'Nova stavka'}
              </h3>
              
              <form onSubmit={handleItemSubmit} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Tip stavke
                  </label>
                  <div className="flex space-x-2">
                    <button
                      type="button"
                      onClick={() => handleItemTypeChange('device')}
                      className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                        itemType === 'device'
                          ? 'bg-blue-100 text-blue-700 border border-blue-200'
                          : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                      }`}
                    >
                      Uređaj
                    </button>
                    <button
                      type="button"
                      onClick={() => handleItemTypeChange('material')}
                      className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                        itemType === 'material'
                          ? 'bg-green-100 text-green-700 border border-green-200'
                          : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                      }`}
                    >
                      Materijal
                    </button>
                    <button
                      type="button"
                      onClick={() => handleItemTypeChange('service')}
                      className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                        itemType === 'service'
                          ? 'bg-purple-100 text-purple-700 border border-purple-200'
                          : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                      }`}
                    >
                      Usluga
                    </button>
                    <button
                      type="button"
                      onClick={() => handleItemTypeChange('vehicle')}
                      className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                        itemType === 'vehicle'
                          ? 'bg-orange-100 text-orange-700 border border-orange-200'
                          : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                      }`}
                    >
                      Vozilo
                    </button>
                    <button
                      type="button"
                      onClick={() => handleItemTypeChange('servicer')}
                      className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                        itemType === 'servicer'
                          ? 'bg-indigo-100 text-indigo-700 border border-indigo-200'
                          : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                      }`}
                    >
                      Serviser
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    {itemType === 'device' ? 'Uređaj' : 
                     itemType === 'material' ? 'Materijal' : 
                     itemType === 'service' ? 'Usluga' :
                     itemType === 'vehicle' ? 'Vozilo' : 'Serviser'}
                  </label>
                  <select
                    value={
                      itemType === 'device' ? itemFormData.device_id :
                      itemType === 'material' ? itemFormData.material_id :
                      itemType === 'service' ? itemFormData.service_id :
                      itemType === 'vehicle' ? itemFormData.vehicle_id :
                      itemFormData.servicer_id
                    }
                    onChange={(e) => handleItemSelection(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    required
                  >
                    <option value="">Izaberite...</option>
                    {itemType === 'device' && devices.map((device) => (
                      <option key={device.id} value={device.id}>
                        {device.name} {device.serial_number && `(${device.serial_number})`}
                      </option>
                    ))}
                    {itemType === 'material' && materials.map((material) => (
                      <option key={material.id} value={material.id}>
                        {material.name}
                      </option>
                    ))}
                    {itemType === 'service' && services.map((service) => (
                      <option key={service.id} value={service.id}>
                        {service.name}
                      </option>
                    ))}
                    {itemType === 'vehicle' && vehicles.map((vehicle) => (
                      <option key={vehicle.id} value={vehicle.id}>
                        {vehicle.name} {vehicle.license_plate && `(${vehicle.license_plate})`}
                      </option>
                    ))}
                    {itemType === 'servicer' && servicers.map((servicer) => (
                      <option key={servicer.id} value={servicer.id}>
                        {servicer.full_name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Količina
                    </label>
                    <input
                      type="number"
                      min="1"
                      step="0.01"
                      value={itemFormData.quantity}
                      onChange={(e) => setItemFormData({ ...itemFormData, quantity: parseFloat(e.target.value) || 1 })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Jedinična cena (RSD)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={itemFormData.unit_price}
                      onChange={(e) => setItemFormData({ ...itemFormData, unit_price: parseFloat(e.target.value) || 0 })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Opis/Napomena
                  </label>
                  <textarea
                    value={itemFormData.description}
                    onChange={(e) => setItemFormData({ ...itemFormData, description: e.target.value })}
                    rows={3}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>

                <div className="bg-gray-50 p-3 rounded-lg">
                  <div className="text-sm font-medium text-gray-700">
                    Ukupno: {(itemFormData.quantity * itemFormData.unit_price).toFixed(2)} RSD
                  </div>
                </div>

                <div className="flex justify-end space-x-3 pt-4">
                  <button
                    type="button"
                    onClick={() => {
                      setShowItemForm(false);
                      setEditingItem(null);
                      setItemFormData({
                        device_id: '',
                        material_id: '',
                        service_id: '',
                        vehicle_id: '',
                        servicer_id: '',
                        quantity: 1,
                        unit_price: 0,
                        description: '',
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
                    {editingItem ? 'Sačuvaj izmene' : 'Dodaj stavku'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default WorkOrderDetails;
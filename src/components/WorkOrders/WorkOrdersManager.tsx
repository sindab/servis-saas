import React, { useEffect, useState } from 'react';
import { 
  Plus, 
  Edit2, 
  Eye, 
  Search, 
  FileText, 
  Clock, 
  CheckCircle, 
  AlertCircle,
  Calendar,
  User
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import WorkOrderDetails from './WorkOrderDetails';

interface WorkOrder {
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
  created_at: string;
  partner?: { name: string };
  creator?: { full_name: string };
}

interface Partner {
  id: string;
  name: string;
}

const WorkOrdersManager: React.FC = () => {
  const { user } = useAuth();
  const [workOrders, setWorkOrders] = useState<WorkOrder[]>([]);
  const [partners, setPartners] = useState<Partner[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [showForm, setShowForm] = useState(false);
  const [editingWorkOrder, setEditingWorkOrder] = useState<WorkOrder | null>(null);
  const [showDetails, setShowDetails] = useState(false);
  const [selectedWorkOrderId, setSelectedWorkOrderId] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    order_number: '',
    description: '',
    partner_id: '',
    status: 'open' as 'open' | 'in_progress' | 'closed',
    received_at: '',
    opened_at: '',
    closed_at: '',
  });

  useEffect(() => {
    if (user && user.company_id) {
      loadData();
    }
  }, [user]);

  const loadData = async () => {
    try {
      setLoading(true);
      
      const [workOrdersResult, partnersResult] = await Promise.all([
        supabase
          .from('work_orders')
          .select(`
            *,
            partner:partners(name),
            creator:users!work_orders_created_by_fkey(full_name)
          `)
          .eq('company_id', user!.company_id)
          .order('created_at', { ascending: false }),
        supabase
          .from('partners')
          .select('id, name')
          .eq('company_id', user!.company_id)
          .order('name')
      ]);

      if (workOrdersResult.data) {
        setWorkOrders(workOrdersResult.data);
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

  const generateOrderNumber = () => {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    const time = String(now.getTime()).slice(-4);
    return `RN-${year}${month}${day}-${time}`;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    try {
      const dataToSave = {
        ...formData,
        company_id: user?.company_id,
        created_by: user?.id,
        partner_id: formData.partner_id || null,
        received_at: formData.received_at || null,
        opened_at: formData.opened_at || null,
        closed_at: formData.closed_at || null,
      };

      if (editingWorkOrder) {
        const { error } = await supabase
          .from('work_orders')
          .update(dataToSave)
          .eq('id', editingWorkOrder.id);
        
        if (error) throw error;
      } else {
        if (!formData.order_number) {
          dataToSave.order_number = generateOrderNumber();
        }
        
        const { error } = await supabase
          .from('work_orders')
          .insert([dataToSave]);
        
        if (error) throw error;
      }
      
      setShowForm(false);
      setEditingWorkOrder(null);
      setFormData({
        order_number: '',
        description: '',
        partner_id: '',
        status: 'open',
        received_at: '',
        opened_at: '',
        closed_at: '',
      });
      
      loadData();
    } catch (error) {
      console.error('Error saving work order:', error);
    }
  };

  const handleEdit = (workOrder: WorkOrder) => {
    setEditingWorkOrder(workOrder);
    setFormData({
      order_number: workOrder.order_number,
      description: workOrder.description || '',
      partner_id: workOrder.partner_id || '',
      status: workOrder.status,
      received_at: workOrder.received_at ? workOrder.received_at.split('T')[0] : '',
      opened_at: workOrder.opened_at ? workOrder.opened_at.split('T')[0] : '',
      closed_at: workOrder.closed_at ? workOrder.closed_at.split('T')[0] : '',
    });
    setShowForm(true);
  };

  const handleViewDetails = (workOrderId: string) => {
    setSelectedWorkOrderId(workOrderId);
    setShowDetails(true);
  };

  const handleCloseDetails = () => {
    setShowDetails(false);
    setSelectedWorkOrderId(null);
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'open':
        return <AlertCircle className="w-5 h-5 text-orange-500" />;
      case 'in_progress':
        return <Clock className="w-5 h-5 text-blue-500" />;
      case 'closed':
        return <CheckCircle className="w-5 h-5 text-green-500" />;
      default:
        return <FileText className="w-5 h-5 text-gray-500" />;
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'open':
        return 'Otvoren';
      case 'in_progress':
        return 'U toku';
      case 'closed':
        return 'Zatvoren';
      default:
        return status;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'open':
        return 'bg-orange-100 text-orange-800';
      case 'in_progress':
        return 'bg-blue-100 text-blue-800';
      case 'closed':
        return 'bg-green-100 text-green-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const filteredWorkOrders = workOrders.filter(workOrder => {
    const matchesSearch = workOrder.order_number.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (workOrder.description && workOrder.description.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (workOrder.partner?.name && workOrder.partner.name.toLowerCase().includes(searchTerm.toLowerCase()));
    
    const matchesStatus = statusFilter === 'all' || workOrder.status === statusFilter;
    
    return matchesSearch && matchesStatus;
  });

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
          <h1 className="text-2xl font-bold text-gray-900">Radni nalozi</h1>
          <p className="text-gray-600 mt-1">Upravljanje radnim nalozima i intervencijama</p>
        </div>
        <button
          onClick={() => setShowForm(true)}
          className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors flex items-center space-x-2"
        >
          <Plus className="w-4 h-4" />
          <span>Novi radni nalog</span>
        </button>
      </div>

      {/* Filters */}
      <div className="mb-6 flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
          <input
            type="text"
            placeholder="Pretraži radne naloge..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10 pr-4 py-2 w-full border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          />
        </div>
        
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
        >
          <option value="all">Svi statusi</option>
          <option value="open">Otvoreni</option>
          <option value="in_progress">U toku</option>
          <option value="closed">Zatvoreni</option>
        </select>
      </div>

      {/* Work Orders Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
        {filteredWorkOrders.map((workOrder) => (
          <div key={workOrder.id} className="bg-white rounded-lg border border-gray-200 p-6 hover:shadow-lg transition-shadow">
            <div className="flex items-start justify-between mb-4">
              <div className="flex items-center space-x-3">
                {getStatusIcon(workOrder.status)}
                <div>
                  <h3 className="font-semibold text-gray-900">{workOrder.order_number}</h3>
                  <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusColor(workOrder.status)}`}>
                    {getStatusLabel(workOrder.status)}
                  </span>
                </div>
              </div>
              
              <div className="flex items-center space-x-2">
                <button
                  onClick={() => handleEdit(workOrder)}
                  className="p-2 text-gray-400 hover:text-blue-600 transition-colors"
                  title="Izmeni"
                >
                  <Edit2 className="w-4 h-4" />
                </button>
                <button
                  onClick={() => handleViewDetails(workOrder.id)}
                  className="p-2 text-gray-400 hover:text-green-600 transition-colors"
                  title="Prikaži detalje"
                >
                  <Eye className="w-4 h-4" />
                </button>
              </div>
            </div>

            {workOrder.partner && (
              <div className="flex items-center text-sm text-gray-600 mb-2">
                <User className="w-4 h-4 mr-2" />
                <span>{workOrder.partner.name}</span>
              </div>
            )}

            {workOrder.description && (
              <p className="text-sm text-gray-600 mb-4 line-clamp-3">{workOrder.description}</p>
            )}

            <div className="flex items-center justify-between text-xs text-gray-500">
              <div className="flex items-center">
                <Calendar className="w-4 h-4 mr-1" />
                <span>{new Date(workOrder.created_at).toLocaleDateString('sr-RS')}</span>
              </div>
              {workOrder.creator && (
                <span>{workOrder.creator.full_name}</span>
              )}
            </div>
          </div>
        ))}
      </div>

      {filteredWorkOrders.length === 0 && (
        <div className="text-center py-12">
          <FileText className="w-12 h-12 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">Nema radnih naloga</h3>
          <p className="text-gray-600">Kreirajte prvi radni nalog klikom na dugme "Novi radni nalog"</p>
        </div>
      )}

      {/* Form Modal */}
      {showForm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg max-w-md w-full p-6 max-h-[90vh] overflow-y-auto">
            <h2 className="text-xl font-semibold text-gray-900 mb-4">
              {editingWorkOrder ? 'Izmeni radni nalog' : 'Novi radni nalog'}
            </h2>
            
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Broj naloga
                </label>
                <input
                  type="text"
                  value={formData.order_number}
                  onChange={(e) => setFormData({ ...formData, order_number: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  placeholder="Automatski će biti generisan"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Partner
                </label>
                <select
                  value={formData.partner_id}
                  onChange={(e) => setFormData({ ...formData, partner_id: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value="">Izaberite partnera</option>
                  {partners.map((partner) => (
                    <option key={partner.id} value={partner.id}>
                      {partner.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Status
                </label>
                <select
                  value={formData.status}
                  onChange={(e) => setFormData({ ...formData, status: e.target.value as 'open' | 'in_progress' | 'closed' })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value="open">Otvoren</option>
                  <option value="in_progress">U toku</option>
                  <option value="closed">Zatvoren</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Opis kvara/problema
                </label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  rows={4}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  placeholder="Opišite problem ili kvar koji treba riješiti..."
                />
              </div>

              <div className="grid grid-cols-1 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Datum prijema
                  </label>
                  <input
                    type="date"
                    value={formData.received_at}
                    onChange={(e) => setFormData({ ...formData, received_at: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>

                {formData.status !== 'open' && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Datum otvaranja
                    </label>
                    <input
                      type="date"
                      value={formData.opened_at}
                      onChange={(e) => setFormData({ ...formData, opened_at: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    />
                  </div>
                )}

                {formData.status === 'closed' && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Datum zatvaranja
                    </label>
                    <input
                      type="date"
                      value={formData.closed_at}
                      onChange={(e) => setFormData({ ...formData, closed_at: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    />
                  </div>
                )}
              </div>

              <div className="flex justify-end space-x-3 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setShowForm(false);
                    setEditingWorkOrder(null);
                    setFormData({
                      order_number: '',
                      description: '',
                      partner_id: '',
                      status: 'open',
                      received_at: '',
                      opened_at: '',
                      closed_at: '',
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
                  {editingWorkOrder ? 'Sačuvaj izmene' : 'Kreiraj nalog'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Work Order Details Modal */}
      {showDetails && selectedWorkOrderId && (
        <WorkOrderDetails
          workOrderId={selectedWorkOrderId}
          onClose={handleCloseDetails}
          onUpdate={loadData}
        />
      )}
    </div>
  );
};

export default WorkOrdersManager;
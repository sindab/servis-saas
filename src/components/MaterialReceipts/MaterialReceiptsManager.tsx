import React, { useEffect, useState } from 'react';
import { 
  Plus, 
  Edit2, 
  Trash2, 
  Search, 
  Package, 
  Calendar,
  User,
  FileText,
  TrendingUp,
  AlertCircle
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';

interface MaterialReceipt {
  id: string;
  company_id: string;
  receipt_number: string;
  receipt_date: string;
  supplier_name?: string;
  total_amount: number;
  notes?: string;
  created_by: string;
  created_at: string;
  creator?: { full_name: string };
  items?: MaterialReceiptItem[];
}

interface MaterialReceiptItem {
  id: string;
  receipt_id: string;
  material_id: string;
  quantity: number;
  unit_price: number;
  total_price: number;
  material?: { name: string; unit_of_measure?: { symbol: string } };
}

interface Material {
  id: string;
  name: string;
  wholesale_price: number;
  unit_of_measure?: { symbol: string };
}

const MaterialReceiptsManager: React.FC = () => {
  const { user } = useAuth();
  const [receipts, setReceipts] = useState<MaterialReceipt[]>([]);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingReceipt, setEditingReceipt] = useState<MaterialReceipt | null>(null);
  const [formData, setFormData] = useState({
    receipt_number: '',
    receipt_date: new Date().toISOString().split('T')[0],
    supplier_name: '',
    notes: '',
  });
  const [receiptItems, setReceiptItems] = useState<{
    material_id: string;
    quantity: number;
    unit_price: number;
  }[]>([]);

  useEffect(() => {
    if (user && user.company_id) {
      loadData();
    }
  }, [user]);

  const loadData = async () => {
    try {
      setLoading(true);
      
      const [receiptsResult, materialsResult] = await Promise.all([
        supabase
          .from('material_receipts')
          .select(`
            *,
            creator:users!material_receipts_created_by_fkey(full_name),
            items:material_receipt_items(
              *,
              material:materials(name, unit_of_measure:units_of_measure(symbol))
            )
          `)
          .eq('company_id', user!.company_id)
          .order('created_at', { ascending: false }),
        supabase
          .from('materials')
          .select(`
            *,
            unit_of_measure:units_of_measure(symbol)
          `)
          .eq('company_id', user!.company_id)
          .order('name')
      ]);

      if (receiptsResult.data) {
        setReceipts(receiptsResult.data);
      }
      
      if (materialsResult.data) {
        setMaterials(materialsResult.data);
      }
    } catch (error) {
      console.error('Error loading data:', error);
    } finally {
      setLoading(false);
    }
  };

  const generateReceiptNumber = () => {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    const time = String(now.getTime()).slice(-4);
    return `UM-${year}${month}${day}-${time}`;
  };

  const addReceiptItem = () => {
    setReceiptItems([...receiptItems, {
      material_id: '',
      quantity: 1,
      unit_price: 0,
    }]);
  };

  const updateReceiptItem = (index: number, field: string, value: any) => {
    const updatedItems = [...receiptItems];
    updatedItems[index] = { ...updatedItems[index], [field]: value };
    
    // Ako se menja materijal, postavi default cenu
    if (field === 'material_id') {
      const material = materials.find(m => m.id === value);
      if (material) {
        updatedItems[index].unit_price = material.wholesale_price;
      }
    }
    
    setReceiptItems(updatedItems);
  };

  const removeReceiptItem = (index: number) => {
    const updatedItems = receiptItems.filter((_, i) => i !== index);
    setReceiptItems(updatedItems);
  };

  const getTotalAmount = () => {
    return receiptItems.reduce((sum, item) => sum + (item.quantity * item.unit_price), 0);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (receiptItems.length === 0) {
      alert('Dodajte barem jednu stavku u ulaz materijala');
      return;
    }

    try {
      const receiptData = {
        ...formData,
        company_id: user?.company_id,
        created_by: user?.id,
        total_amount: getTotalAmount(),
        receipt_number: formData.receipt_number || generateReceiptNumber(),
      };

      let receiptId: string;

      if (editingReceipt) {
        const { error } = await supabase
          .from('material_receipts')
          .update(receiptData)
          .eq('id', editingReceipt.id);
        
        if (error) throw error;
        receiptId = editingReceipt.id;

        // Obriši postojeće stavke
        await supabase
          .from('material_receipt_items')
          .delete()
          .eq('receipt_id', receiptId);
      } else {
        const { data, error } = await supabase
          .from('material_receipts')
          .insert([receiptData])
          .select()
          .single();
        
        if (error) throw error;
        receiptId = data.id;
      }

      // Dodaj stavke
      const itemsToInsert = receiptItems.map(item => ({
        receipt_id: receiptId,
        material_id: item.material_id,
        quantity: item.quantity,
        unit_price: item.unit_price,
        total_price: item.quantity * item.unit_price,
      }));

      const { error: itemsError } = await supabase
        .from('material_receipt_items')
        .insert(itemsToInsert);

      if (itemsError) throw itemsError;

      // Ažuriraj stanje materijala
      for (const item of receiptItems) {
        const { data: existingStock } = await supabase
          .from('material_stock')
          .select('*')
          .eq('company_id', user!.company_id)
          .eq('material_id', item.material_id)
          .maybeSingle();

        if (existingStock) {
          // Ažuriraj postojeće stanje
          await supabase
            .from('material_stock')
            .update({
              quantity: existingStock.quantity + item.quantity,
              last_updated: new Date().toISOString(),
            })
            .eq('id', existingStock.id);
        } else {
          // Kreiraj novo stanje
          await supabase
            .from('material_stock')
            .insert([{
              company_id: user!.company_id,
              material_id: item.material_id,
              quantity: item.quantity,
            }]);
        }
      }
      
      setShowForm(false);
      setEditingReceipt(null);
      setFormData({
        receipt_number: '',
        receipt_date: new Date().toISOString().split('T')[0],
        supplier_name: '',
        notes: '',
      });
      setReceiptItems([]);
      
      loadData();
    } catch (error) {
      console.error('Error saving receipt:', error);
      alert('Greška pri čuvanju ulaza materijala: ' + (error as any).message);
    }
  };

  const handleEdit = (receipt: MaterialReceipt) => {
    setEditingReceipt(receipt);
    setFormData({
      receipt_number: receipt.receipt_number,
      receipt_date: receipt.receipt_date.split('T')[0],
      supplier_name: receipt.supplier_name || '',
      notes: receipt.notes || '',
    });
    
    if (receipt.items) {
      setReceiptItems(receipt.items.map(item => ({
        material_id: item.material_id,
        quantity: item.quantity,
        unit_price: item.unit_price,
      })));
    }
    
    setShowForm(true);
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Da li ste sigurni da želite da obrišete ovaj ulaz materijala?')) {
      return;
    }
    
    try {
      const { error } = await supabase
        .from('material_receipts')
        .delete()
        .eq('id', id);
      
      if (error) throw error;
      
      loadData();
    } catch (error) {
      console.error('Error deleting receipt:', error);
    }
  };

  const filteredReceipts = receipts.filter(receipt =>
    receipt.receipt_number.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (receipt.supplier_name && receipt.supplier_name.toLowerCase().includes(searchTerm.toLowerCase()))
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
          <h1 className="text-2xl font-bold text-gray-900">Ulaz materijala</h1>
          <p className="text-gray-600 mt-1">Upravljanje ulaskom materijala u magacin</p>
        </div>
        <button
          onClick={() => setShowForm(true)}
          className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors flex items-center space-x-2"
        >
          <Plus className="w-4 h-4" />
          <span>Novi ulaz</span>
        </button>
      </div>

      {/* Search */}
      <div className="mb-6">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
          <input
            type="text"
            placeholder="Pretraži ulaze materijala..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10 pr-4 py-2 w-full max-w-md border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          />
        </div>
      </div>

      {/* Receipts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
        {filteredReceipts.map((receipt) => (
          <div key={receipt.id} className="bg-white rounded-lg border border-gray-200 p-6 hover:shadow-lg transition-shadow">
            <div className="flex items-start justify-between mb-4">
              <div className="flex items-center space-x-3">
                <div className="p-2 bg-green-100 rounded-lg">
                  <Package className="w-6 h-6 text-green-600" />
                </div>
                <div>
                  <h3 className="font-semibold text-gray-900">{receipt.receipt_number}</h3>
                  <p className="text-sm text-gray-600">
                    {receipt.items?.length || 0} stavki
                  </p>
                </div>
              </div>
              
              <div className="flex items-center space-x-2">
                <button
                  onClick={() => handleEdit(receipt)}
                  className="p-2 text-gray-400 hover:text-blue-600 transition-colors"
                  title="Izmeni"
                >
                  <Edit2 className="w-4 h-4" />
                </button>
                <button
                  onClick={() => handleDelete(receipt.id)}
                  className="p-2 text-gray-400 hover:text-red-600 transition-colors"
                  title="Obriši"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center text-sm text-gray-600">
                <Calendar className="w-4 h-4 mr-2" />
                <span>{new Date(receipt.receipt_date).toLocaleDateString('sr-RS')}</span>
              </div>
              
              {receipt.supplier_name && (
                <div className="flex items-center text-sm text-gray-600">
                  <User className="w-4 h-4 mr-2" />
                  <span>{receipt.supplier_name}</span>
                </div>
              )}

              <div className="flex items-center text-sm text-gray-600">
                <TrendingUp className="w-4 h-4 mr-2" />
                <span className="font-medium">{receipt.total_amount.toFixed(2)} RSD</span>
              </div>
            </div>

            {receipt.notes && (
              <div className="mt-4 pt-4 border-t border-gray-200">
                <div className="flex items-start text-sm text-gray-600">
                  <FileText className="w-4 h-4 mr-2 mt-0.5 flex-shrink-0" />
                  <p className="line-clamp-2">{receipt.notes}</p>
                </div>
              </div>
            )}

            <div className="mt-4 pt-4 border-t border-gray-200 flex items-center justify-between text-xs text-gray-500">
              <span>{new Date(receipt.created_at).toLocaleDateString('sr-RS')}</span>
              {receipt.creator && (
                <span>{receipt.creator.full_name}</span>
              )}
            </div>
          </div>
        ))}
      </div>

      {filteredReceipts.length === 0 && (
        <div className="text-center py-12">
          <Package className="w-12 h-12 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">Nema ulaza materijala</h3>
          <p className="text-gray-600">Kreirajte prvi ulaz materijala klikom na dugme "Novi ulaz"</p>
        </div>
      )}

      {/* Form Modal */}
      {showForm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg max-w-4xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-gray-200">
              <h2 className="text-xl font-semibold text-gray-900">
                {editingReceipt ? 'Izmeni ulaz materijala' : 'Novi ulaz materijala'}
              </h2>
            </div>
            
            <form onSubmit={handleSubmit} className="p-6 space-y-6">
              {/* Basic Info */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Broj ulaza
                  </label>
                  <input
                    type="text"
                    value={formData.receipt_number}
                    onChange={(e) => setFormData({ ...formData, receipt_number: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="Automatski će biti generisan"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Datum ulaza *
                  </label>
                  <input
                    type="date"
                    value={formData.receipt_date}
                    onChange={(e) => setFormData({ ...formData, receipt_date: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Dobavljač
                  </label>
                  <input
                    type="text"
                    value={formData.supplier_name}
                    onChange={(e) => setFormData({ ...formData, supplier_name: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="Naziv dobavljača"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Napomene
                  </label>
                  <input
                    type="text"
                    value={formData.notes}
                    onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="Dodatne napomene"
                  />
                </div>
              </div>

              {/* Items Section */}
              <div>
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-semibold text-gray-900">Stavke ulaza</h3>
                  <button
                    type="button"
                    onClick={addReceiptItem}
                    className="bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 transition-colors flex items-center space-x-2"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Dodaj stavku</span>
                  </button>
                </div>

                {receiptItems.length === 0 && (
                  <div className="text-center py-8 bg-gray-50 rounded-lg">
                    <AlertCircle className="w-8 h-8 text-gray-400 mx-auto mb-2" />
                    <p className="text-gray-600">Dodajte stavke u ulaz materijala</p>
                  </div>
                )}

                <div className="space-y-4">
                  {receiptItems.map((item, index) => (
                    <div key={index} className="bg-gray-50 p-4 rounded-lg">
                      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                        <div className="md:col-span-2">
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Materijal *
                          </label>
                          <select
                            value={item.material_id}
                            onChange={(e) => updateReceiptItem(index, 'material_id', e.target.value)}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                            required
                          >
                            <option value="">Izaberite materijal</option>
                            {materials.map((material) => (
                              <option key={material.id} value={material.id}>
                                {material.name}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Količina *
                          </label>
                          <input
                            type="number"
                            min="0.01"
                            step="0.01"
                            value={item.quantity}
                            onChange={(e) => updateReceiptItem(index, 'quantity', parseFloat(e.target.value) || 0)}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                            required
                          />
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Cena (RSD) *
                          </label>
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={item.unit_price}
                            onChange={(e) => updateReceiptItem(index, 'unit_price', parseFloat(e.target.value) || 0)}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                            required
                          />
                        </div>
                      </div>

                      <div className="flex items-center justify-between mt-4">
                        <div className="text-sm font-medium text-gray-700">
                          Ukupno: {(item.quantity * item.unit_price).toFixed(2)} RSD
                        </div>
                        <button
                          type="button"
                          onClick={() => removeReceiptItem(index)}
                          className="text-red-600 hover:text-red-700 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {receiptItems.length > 0 && (
                  <div className="mt-4 p-4 bg-blue-50 rounded-lg">
                    <div className="text-lg font-semibold text-blue-900">
                      Ukupan iznos: {getTotalAmount().toFixed(2)} RSD
                    </div>
                  </div>
                )}
              </div>

              <div className="flex justify-end space-x-3 pt-4 border-t border-gray-200">
                <button
                  type="button"
                  onClick={() => {
                    setShowForm(false);
                    setEditingReceipt(null);
                    setFormData({
                      receipt_number: '',
                      receipt_date: new Date().toISOString().split('T')[0],
                      supplier_name: '',
                      notes: '',
                    });
                    setReceiptItems([]);
                  }}
                  className="px-4 py-2 text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  Otkaži
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                >
                  {editingReceipt ? 'Sačuvaj izmene' : 'Kreiraj ulaz'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default MaterialReceiptsManager;
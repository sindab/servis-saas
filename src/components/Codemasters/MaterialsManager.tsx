import React, { useEffect, useState } from 'react';
import { Plus, Edit2, Trash2, Search, Package, DollarSign, AlertTriangle, Printer } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';

interface Material {
  id: string;
  company_id: string;
  name: string;
  material_type_id?: string;
  unit_of_measure_id?: string;
  wholesale_price: number;
  tax_rate_id?: string;
  created_at: string;
  material_type?: { name: string };
  unit_of_measure?: { name: string; symbol: string };
  tax_rate?: { name: string; rate: number };
  stock?: { quantity: number };
}

interface MaterialType {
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

const MaterialsManager: React.FC = () => {
  const { user } = useAuth();
  const [materials, setMaterials] = useState<Material[]>([]);
  const [materialTypes, setMaterialTypes] = useState<MaterialType[]>([]);
  const [unitsOfMeasure, setUnitsOfMeasure] = useState<UnitOfMeasure[]>([]);
  const [taxRates, setTaxRates] = useState<TaxRate[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingMaterial, setEditingMaterial] = useState<Material | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    material_type_id: '',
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
      
      const [materialsResult, materialTypesResult, unitsResult, taxRatesResult] = await Promise.all([
        supabase
          .from('materials')
          .select(`
            *,
            material_type:material_types(name),
            unit_of_measure:units_of_measure(name, symbol),
            tax_rate:tax_rates(name, rate),
            stock:material_stock(quantity)
          `)
          .eq('company_id', user!.company_id)
          .order('name'),
        supabase
          .from('material_types')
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

      if (materialsResult.data) {
        setMaterials(materialsResult.data);
      }
      
      if (materialTypesResult.data) {
        setMaterialTypes(materialTypesResult.data);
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
        material_type_id: formData.material_type_id || null,
        unit_of_measure_id: formData.unit_of_measure_id || null,
        tax_rate_id: formData.tax_rate_id || null,
      };

      if (editingMaterial) {
        const { error } = await supabase
          .from('materials')
          .update(dataToSave)
          .eq('id', editingMaterial.id);
        
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('materials')
          .insert([dataToSave]);
        
        if (error) throw error;
      }
      
      setShowForm(false);
      setEditingMaterial(null);
      setFormData({
        name: '',
        material_type_id: '',
        unit_of_measure_id: '',
        wholesale_price: 0,
        tax_rate_id: '',
      });
      
      loadData();
    } catch (error) {
      console.error('Error saving material:', error);
    }
  };

  const handleEdit = (material: Material) => {
    setEditingMaterial(material);
    setFormData({
      name: material.name,
      material_type_id: material.material_type_id || '',
      unit_of_measure_id: material.unit_of_measure_id || '',
      wholesale_price: material.wholesale_price,
      tax_rate_id: material.tax_rate_id || '',
    });
    setShowForm(true);
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Da li ste sigurni da želite da obrišete ovaj materijal?')) {
      return;
    }
    
    try {
      const { error } = await supabase
        .from('materials')
        .delete()
        .eq('id', id);
      
      if (error) throw error;
      
      loadData();
    } catch (error) {
      console.error('Error deleting material:', error);
    }
  };

  const getStockStatus = (quantity?: number) => {
    if (quantity === undefined) return { color: 'text-gray-500', text: 'Nema podataka' };
    if (quantity === 0) return { color: 'text-red-600', text: 'Nema na stanju' };
    if (quantity < 10) return { color: 'text-orange-600', text: 'Malo na stanju' };
    return { color: 'text-green-600', text: 'Na stanju' };
  };

  const filteredMaterials = materials.filter(material =>
    material.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (material.material_type?.name && material.material_type.name.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  const printMaterialCard = async (material: Material) => {
    try {
      // Create a temporary div for the material card
      const cardElement = document.createElement('div');
      cardElement.innerHTML = `
        <div style="padding: 20px; font-family: Arial, sans-serif;">
          <div style="text-align: center; margin-bottom: 20px;">
            <h1 style="font-size: 24px; margin: 0;">KARTICA MATERIJALA</h1>
          </div>
          
          <div style="border: 2px solid #000; padding: 15px; margin-bottom: 20px;">
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 20px;">
              <div>
                <h3 style="margin: 0 0 10px 0; font-size: 16px;">OSNOVNI PODACI</h3>
                <div style="margin-bottom: 5px;"><strong>Naziv:</strong> ${material.name}</div>
                <div style="margin-bottom: 5px;"><strong>Tip:</strong> ${material.material_type?.name || 'Nije definisan'}</div>
                <div style="margin-bottom: 5px;"><strong>Jedinica mere:</strong> ${material.unit_of_measure?.name || 'Nije definisana'} (${material.unit_of_measure?.symbol || ''})</div>
              </div>
              
              <div>
                <h3 style="margin: 0 0 10px 0; font-size: 16px;">CENE I POREZI</h3>
                <div style="margin-bottom: 5px;"><strong>Veleprodajna cena:</strong> ${material.wholesale_price.toFixed(2)} RSD</div>
                <div style="margin-bottom: 5px;"><strong>PDV stopa:</strong> ${material.tax_rate?.rate || 0}% (${material.tax_rate?.name || 'Nije definisana'})</div>
              </div>
            </div>
          </div>
          
          <div style="border: 2px solid #000; padding: 15px;">
            <h3 style="margin: 0 0 10px 0; font-size: 16px;">STANJE NA LAGERU</h3>
            <div style="font-size: 18px; font-weight: bold;">
              Trenutno stanje: ${material.stock?.[0]?.quantity || 0} ${material.unit_of_measure?.symbol || 'kom'}
            </div>
            <div style="margin-top: 10px; color: ${material.stock?.[0]?.quantity && material.stock[0].quantity < 10 ? '#dc2626' : '#16a34a'};">
              Status: ${getStockStatus(material.stock?.[0]?.quantity).text}
            </div>
          </div>
          
          <div style="margin-top: 30px; text-align: center; font-size: 12px; color: #666;">
            Datum štampe: ${new Date().toLocaleDateString('sr-RS')}
          </div>
        </div>
      `;
      
      document.body.appendChild(cardElement);
      
      const canvas = await html2canvas(cardElement, {
        scale: 2,
        useCORS: true,
        allowTaint: true,
      });
      
      document.body.removeChild(cardElement);

      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF('p', 'mm', 'a4');
      
      const imgWidth = 210;
      const imgHeight = (canvas.height * imgWidth) / canvas.width;
      
      pdf.addImage(imgData, 'PNG', 0, 0, imgWidth, imgHeight);
      pdf.save(`kartica-materijala-${material.name.replace(/[^a-zA-Z0-9]/g, '-')}.pdf`);
    } catch (error) {
      console.error('Error printing material card:', error);
    }
  };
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
          <h1 className="text-2xl font-bold text-gray-900">Materijali</h1>
          <p className="text-gray-600 mt-1">Upravljanje materijalima i zalihama</p>
        </div>
        <button
          onClick={() => setShowForm(true)}
          className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors flex items-center space-x-2"
        >
          <Plus className="w-4 h-4" />
          <span>Novi materijal</span>
        </button>
      </div>

      {/* Search */}
      <div className="mb-6">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
          <input
            type="text"
            placeholder="Pretraži materijale..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10 pr-4 py-2 w-full max-w-md border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          />
        </div>
      </div>

      {/* Materials Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredMaterials.map((material) => {
          const stockStatus = getStockStatus(material.stock?.[0]?.quantity);
          
          return (
            <div key={material.id} className="bg-white rounded-lg border border-gray-200 p-6 hover:shadow-lg transition-shadow">
              <div className="flex items-start justify-between">
                <div className="flex items-center space-x-3">
                  <div className="p-2 bg-green-100 rounded-lg">
                    <Package className="w-6 h-6 text-green-600" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-gray-900">{material.name}</h3>
                    {material.material_type && (
                      <p className="text-sm text-gray-600">{material.material_type.name}</p>
                    )}
                  </div>
                </div>
                
                <div className="flex items-center space-x-2">
                  <button
                    onClick={() => handleEdit(material)}
                    className="p-2 text-gray-400 hover:text-blue-600 transition-colors"
                    title="Izmeni"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => printMaterialCard(material)}
                    className="p-2 text-gray-400 hover:text-green-600 transition-colors"
                    title="Štampaj karticu"
                  >
                    <Printer className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleDelete(material.id)}
                    className="p-2 text-gray-400 hover:text-red-600 transition-colors"
                    title="Obriši"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="mt-4 space-y-2">
                <div className="flex items-center text-sm text-gray-600">
                  <DollarSign className="w-4 h-4 mr-2" />
                  <span className="font-medium">{material.wholesale_price.toFixed(2)} RSD</span>
                  {material.unit_of_measure && (
                    <span className="ml-1">/ {material.unit_of_measure.symbol}</span>
                  )}
                </div>
                
                <div className="flex items-center text-sm">
                  {material.stock?.[0]?.quantity !== undefined && material.stock[0].quantity < 10 && (
                    <AlertTriangle className="w-4 h-4 mr-2 text-orange-500" />
                  )}
                  <span className={`font-medium ${stockStatus.color}`}>
                    {stockStatus.text}
                  </span>
                  {material.stock?.[0]?.quantity !== undefined && (
                    <span className="ml-2 text-gray-600">
                      ({material.stock[0].quantity} {material.unit_of_measure?.symbol || 'kom'})
                    </span>
                  )}
                </div>
                
                {material.tax_rate && (
                  <div className="text-sm text-gray-600">
                    <span className="font-medium">PDV:</span> {material.tax_rate.rate}% ({material.tax_rate.name})
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {filteredMaterials.length === 0 && (
        <div className="text-center py-12">
          <Package className="w-12 h-12 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">Nema materijala</h3>
          <p className="text-gray-600">Dodajte prvi materijal klikom na dugme "Novi materijal"</p>
        </div>
      )}

      {/* Form Modal */}
      {showForm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg max-w-md w-full p-6 max-h-[90vh] overflow-y-auto">
            <h2 className="text-xl font-semibold text-gray-900 mb-4">
              {editingMaterial ? 'Izmeni materijal' : 'Novi materijal'}
            </h2>
            
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Naziv materijala *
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
                  Tip materijala
                </label>
                <select
                  value={formData.material_type_id}
                  onChange={(e) => setFormData({ ...formData, material_type_id: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value="">Izaberite tip</option>
                  {materialTypes.map((type) => (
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
                    setEditingMaterial(null);
                    setFormData({
                      name: '',
                      material_type_id: '',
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
                  {editingMaterial ? 'Sačuvaj izmene' : 'Dodaj materijal'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default MaterialsManager;
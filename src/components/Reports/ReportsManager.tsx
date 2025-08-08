import React, { useEffect, useState } from 'react';
import { 
  Calendar, 
  Users, 
  FileText, 
  TrendingUp, 
  Download,
  Filter,
  BarChart3,
  PieChart,
  Activity
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
  ArcElement,
} from 'chart.js';
import { Bar, Pie } from 'react-chartjs-2';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
  ArcElement
);

interface WorkOrderReport {
  id: string;
  order_number: string;
  status: string;
  created_at: string;
  partner?: { name: string };
  creator?: { full_name: string };
  total_amount?: number;
}

interface ServicerStats {
  servicer_name: string;
  total_orders: number;
  completed_orders: number;
  total_amount: number;
}

interface StatusStats {
  status: string;
  count: number;
  percentage: number;
}

const ReportsManager: React.FC = () => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [dateFrom, setDateFrom] = useState(new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]);
  const [dateTo, setDateTo] = useState(new Date().toISOString().split('T')[0]);
  const [selectedServicer, setSelectedServicer] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  
  const [workOrders, setWorkOrders] = useState<WorkOrderReport[]>([]);
  const [servicers, setServicers] = useState<any[]>([]);
  const [servicerStats, setServicerStats] = useState<ServicerStats[]>([]);
  const [statusStats, setStatusStats] = useState<StatusStats[]>([]);
  const [totalStats, setTotalStats] = useState({
    totalOrders: 0,
    totalAmount: 0,
    avgOrderValue: 0,
  });

  useEffect(() => {
    if (user && user.company_id) {
      loadServicers();
    }
  }, [user]);

  useEffect(() => {
    if (user && user.company_id) {
      generateReport();
    }
  }, [user, dateFrom, dateTo, selectedServicer, selectedStatus]);

  const loadServicers = async () => {
    try {
      const { data } = await supabase
        .from('users')
        .select('id, full_name')
        .eq('company_id', user!.company_id)
        .in('role', ['company_admin', 'serviser'])
        .order('full_name');

      if (data) {
        setServicers(data);
      }
    } catch (error) {
      console.error('Error loading servicers:', error);
    }
  };

  const generateReport = async () => {
    try {
      setLoading(true);
      
      let query = supabase
        .from('work_orders')
        .select(`
          *,
          partner:partners(name),
          creator:users!work_orders_created_by_fkey(full_name),
          items:work_order_items(total_price)
        `)
        .eq('company_id', user!.company_id)
        .gte('created_at', dateFrom + 'T00:00:00')
        .lte('created_at', dateTo + 'T23:59:59');

      if (selectedServicer !== 'all') {
        query = query.eq('created_by', selectedServicer);
      }

      if (selectedStatus !== 'all') {
        query = query.eq('status', selectedStatus);
      }

      const { data: workOrdersData } = await query.order('created_at', { ascending: false });

      if (workOrdersData) {
        // Kalkuliraj ukupne iznose za svaki radni nalog
        const ordersWithTotals = workOrdersData.map(order => ({
          ...order,
          total_amount: order.items?.reduce((sum: number, item: any) => sum + item.total_price, 0) || 0
        }));

        setWorkOrders(ordersWithTotals);

        // Kalkuliraj statistike po serviserima
        const servicerStatsMap = new Map<string, ServicerStats>();
        ordersWithTotals.forEach(order => {
          const servicerName = order.creator?.full_name || 'Nepoznat';
          const existing = servicerStatsMap.get(servicerName) || {
            servicer_name: servicerName,
            total_orders: 0,
            completed_orders: 0,
            total_amount: 0,
          };

          existing.total_orders += 1;
          if (order.status === 'closed') {
            existing.completed_orders += 1;
          }
          existing.total_amount += order.total_amount;

          servicerStatsMap.set(servicerName, existing);
        });

        setServicerStats(Array.from(servicerStatsMap.values()));

        // Kalkuliraj statistike po statusu
        const statusStatsMap = new Map<string, number>();
        ordersWithTotals.forEach(order => {
          const count = statusStatsMap.get(order.status) || 0;
          statusStatsMap.set(order.status, count + 1);
        });

        const totalOrders = ordersWithTotals.length;
        const statusStatsArray = Array.from(statusStatsMap.entries()).map(([status, count]) => ({
          status: getStatusLabel(status),
          count,
          percentage: totalOrders > 0 ? (count / totalOrders) * 100 : 0,
        }));

        setStatusStats(statusStatsArray);

        // Kalkuliraj ukupne statistike
        const totalAmount = ordersWithTotals.reduce((sum, order) => sum + order.total_amount, 0);
        setTotalStats({
          totalOrders,
          totalAmount,
          avgOrderValue: totalOrders > 0 ? totalAmount / totalOrders : 0,
        });
      }
    } catch (error) {
      console.error('Error generating report:', error);
    } finally {
      setLoading(false);
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'open': return 'Otvoren';
      case 'in_progress': return 'U toku';
      case 'closed': return 'Zatvoren';
      default: return status;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'open': return '#f59e0b';
      case 'in_progress': return '#3b82f6';
      case 'closed': return '#10b981';
      default: return '#6b7280';
    }
  };

  const exportToPDF = async () => {
    try {
      const reportElement = document.getElementById('report-content');
      if (!reportElement) return;

      const canvas = await html2canvas(reportElement, {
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

      pdf.save(`izvjestaj-radni-nalozi-${dateFrom}-${dateTo}.pdf`);
    } catch (error) {
      console.error('Error exporting PDF:', error);
    }
  };

  const servicerChartData = {
    labels: servicerStats.map(s => s.servicer_name),
    datasets: [
      {
        label: 'Ukupno naloga',
        data: servicerStats.map(s => s.total_orders),
        backgroundColor: 'rgba(59, 130, 246, 0.8)',
        borderColor: 'rgba(59, 130, 246, 1)',
        borderWidth: 1,
      },
      {
        label: 'Završeni nalozi',
        data: servicerStats.map(s => s.completed_orders),
        backgroundColor: 'rgba(16, 185, 129, 0.8)',
        borderColor: 'rgba(16, 185, 129, 1)',
        borderWidth: 1,
      },
    ],
  };

  const statusChartData = {
    labels: statusStats.map(s => s.status),
    datasets: [
      {
        data: statusStats.map(s => s.count),
        backgroundColor: statusStats.map(s => getStatusColor(s.status.toLowerCase().replace(' ', '_'))),
        borderWidth: 2,
        borderColor: '#ffffff',
      },
    ],
  };

  const chartOptions = {
    responsive: true,
    plugins: {
      legend: {
        position: 'top' as const,
      },
      title: {
        display: false,
      },
    },
    scales: {
      y: {
        beginAtZero: true,
      },
    },
  };

  const pieChartOptions = {
    responsive: true,
    plugins: {
      legend: {
        position: 'right' as const,
      },
      title: {
        display: false,
      },
    },
  };

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Izvještaji</h1>
          <p className="text-gray-600 mt-1">Analiza radnih naloga i performansi</p>
        </div>
        <button
          onClick={exportToPDF}
          disabled={loading}
          className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors flex items-center space-x-2 disabled:opacity-50"
        >
          <Download className="w-4 h-4" />
          <span>Izvezi PDF</span>
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-lg border border-gray-200 p-6 mb-6">
        <div className="flex items-center space-x-2 mb-4">
          <Filter className="w-5 h-5 text-gray-500" />
          <h3 className="text-lg font-semibold text-gray-900">Filteri</h3>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Od datuma
            </label>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Do datuma
            </label>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Serviser
            </label>
            <select
              value={selectedServicer}
              onChange={(e) => setSelectedServicer(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            >
              <option value="all">Svi serviseri</option>
              {servicers.map((servicer) => (
                <option key={servicer.id} value={servicer.id}>
                  {servicer.full_name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Status
            </label>
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            >
              <option value="all">Svi statusi</option>
              <option value="open">Otvoreni</option>
              <option value="in_progress">U toku</option>
              <option value="closed">Zatvoreni</option>
            </select>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-64">
          <div className="text-gray-500">Generisanje izvještaja...</div>
        </div>
      ) : (
        <div id="report-content">
          {/* Summary Stats */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
            <div className="bg-white rounded-lg border border-gray-200 p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">Ukupno naloga</p>
                  <p className="text-2xl font-bold text-gray-900">{totalStats.totalOrders}</p>
                </div>
                <div className="p-3 rounded-lg bg-blue-100">
                  <FileText className="w-6 h-6 text-blue-600" />
                </div>
              </div>
            </div>

            <div className="bg-white rounded-lg border border-gray-200 p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">Ukupan iznos</p>
                  <p className="text-2xl font-bold text-gray-900">{totalStats.totalAmount.toFixed(2)} RSD</p>
                </div>
                <div className="p-3 rounded-lg bg-green-100">
                  <TrendingUp className="w-6 h-6 text-green-600" />
                </div>
              </div>
            </div>

            <div className="bg-white rounded-lg border border-gray-200 p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">Prosečna vrednost</p>
                  <p className="text-2xl font-bold text-gray-900">{totalStats.avgOrderValue.toFixed(2)} RSD</p>
                </div>
                <div className="p-3 rounded-lg bg-purple-100">
                  <Activity className="w-6 h-6 text-purple-600" />
                </div>
              </div>
            </div>
          </div>

          {/* Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
            {/* Servicer Performance Chart */}
            <div className="bg-white rounded-lg border border-gray-200 p-6">
              <div className="flex items-center space-x-2 mb-4">
                <BarChart3 className="w-5 h-5 text-gray-500" />
                <h3 className="text-lg font-semibold text-gray-900">Performanse po serviserima</h3>
              </div>
              {servicerStats.length > 0 ? (
                <Bar data={servicerChartData} options={chartOptions} />
              ) : (
                <div className="text-center py-8 text-gray-500">
                  Nema podataka za prikaz
                </div>
              )}
            </div>

            {/* Status Distribution Chart */}
            <div className="bg-white rounded-lg border border-gray-200 p-6">
              <div className="flex items-center space-x-2 mb-4">
                <PieChart className="w-5 h-5 text-gray-500" />
                <h3 className="text-lg font-semibold text-gray-900">Distribucija po statusu</h3>
              </div>
              {statusStats.length > 0 ? (
                <Pie data={statusChartData} options={pieChartOptions} />
              ) : (
                <div className="text-center py-8 text-gray-500">
                  Nema podataka za prikaz
                </div>
              )}
            </div>
          </div>

          {/* Servicer Stats Table */}
          {servicerStats.length > 0 && (
            <div className="bg-white rounded-lg border border-gray-200 p-6 mb-6">
              <div className="flex items-center space-x-2 mb-4">
                <Users className="w-5 h-5 text-gray-500" />
                <h3 className="text-lg font-semibold text-gray-900">Detaljne statistike po serviserima</h3>
              </div>
              
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Serviser
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Ukupno naloga
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Završeni nalozi
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Stopa završetka
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Ukupan iznos
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {servicerStats.map((stat, index) => (
                      <tr key={index}>
                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                          {stat.servicer_name}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                          {stat.total_orders}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                          {stat.completed_orders}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                          {stat.total_orders > 0 ? ((stat.completed_orders / stat.total_orders) * 100).toFixed(1) : 0}%
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                          {stat.total_amount.toFixed(2)} RSD
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Work Orders List */}
          <div className="bg-white rounded-lg border border-gray-200 p-6">
            <div className="flex items-center space-x-2 mb-4">
              <FileText className="w-5 h-5 text-gray-500" />
              <h3 className="text-lg font-semibold text-gray-900">Lista radnih naloga</h3>
            </div>
            
            {workOrders.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Broj naloga
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Partner
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Status
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Serviser
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Datum
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Iznos
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {workOrders.map((order) => (
                      <tr key={order.id}>
                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                          {order.order_number}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                          {order.partner?.name || '-'}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                            order.status === 'open' ? 'bg-orange-100 text-orange-800' :
                            order.status === 'in_progress' ? 'bg-blue-100 text-blue-800' :
                            'bg-green-100 text-green-800'
                          }`}>
                            {getStatusLabel(order.status)}
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                          {order.creator?.full_name || '-'}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                          {new Date(order.created_at).toLocaleDateString('sr-RS')}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                          {order.total_amount?.toFixed(2) || '0.00'} RSD
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="text-center py-8 text-gray-500">
                Nema radnih naloga za prikazane filtere
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default ReportsManager;
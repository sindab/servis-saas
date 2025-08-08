import React, { useEffect, useState } from 'react';
import { 
  Building2, 
  Users, 
  FileText, 
  Package, 
  TrendingUp, 
  AlertTriangle,
  CheckCircle,
  Clock
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';

interface DashboardStats {
  totalCompanies?: number;
  totalUsers?: number;
  openWorkOrders: number;
  closedWorkOrders: number;
  inProgressWorkOrders: number;
  lowStockMaterials: number;
}

const Dashboard: React.FC = () => {
  const { user } = useAuth();
  const [stats, setStats] = useState<DashboardStats>({
    openWorkOrders: 0,
    closedWorkOrders: 0,
    inProgressWorkOrders: 0,
    lowStockMaterials: 0,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user && (user.role === 'super_admin' || user.company_id)) {
      loadDashboardData();
    }
  }, [user]);

  const loadDashboardData = async () => {
    try {
      setLoading(true);
      
      // Super admin statistike
      if (user?.role === 'super_admin') {
        const [companiesResult, usersResult] = await Promise.all([
          supabase.from('companies').select('id', { count: 'exact' }),
          supabase.from('users').select('id', { count: 'exact' })
        ]);

        if (companiesResult.count !== null) {
          setStats(prevStats => ({ ...prevStats, totalCompanies: companiesResult.count! }));
        }
        if (usersResult.count !== null) {
          setStats(prevStats => ({ ...prevStats, totalUsers: usersResult.count! }));
        }
      }

      // Statistike za sve uloge (filtriraju se po firmi)
      if (user && (user.role === 'super_admin' || user.company_id)) {
        const workOrdersQuery = supabase
          .from('work_orders')
          .select('status');

        if (user.role !== 'super_admin' && user.company_id) {
          workOrdersQuery.eq('company_id', user.company_id);
        }

        const { data: workOrders } = await workOrdersQuery;

        if (workOrders) {
          const openCount = workOrders.filter(wo => wo.status === 'open').length;
          const inProgressCount = workOrders.filter(wo => wo.status === 'in_progress').length;
          const closedCount = workOrders.filter(wo => wo.status === 'closed').length;

          setStats(prevStats => ({
            ...prevStats,
            openWorkOrders: openCount,
            inProgressWorkOrders: inProgressCount,
            closedWorkOrders: closedCount,
          }));
        }

        // Materijali sa niskim stanjem (količina < 10)
        const materialStockQuery = supabase
          .from('material_stock')
          .select('quantity')
          .lt('quantity', 10);

        if (user.role !== 'super_admin' && user.company_id) {
          materialStockQuery.eq('company_id', user.company_id);
        }

        const { data: lowStockMaterials } = await materialStockQuery;
        
        if (lowStockMaterials) {
          setStats(prevStats => ({
            ...prevStats,
            lowStockMaterials: lowStockMaterials.length,
          }));
        }
      }
    } catch (error) {
      console.error('Error loading dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  const StatCard: React.FC<{
    title: string;
    value: number | string;
    icon: React.ComponentType<any>;
    color: string;
    bgColor: string;
  }> = ({ title, value, icon: Icon, color, bgColor }) => (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-gray-600">{title}</p>
          <p className="text-2xl font-bold text-gray-900 mt-1">
            {loading ? '...' : value}
          </p>
        </div>
        <div className={`p-3 rounded-lg ${bgColor}`}>
          <Icon className={`w-6 h-6 ${color}`} />
        </div>
      </div>
    </div>
  );

  return (
    <div className="p-6">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">Početna</h1>
        <p className="text-gray-600 mt-2">
          Pregled ključnih podataka i aktivnosti
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {user?.role === 'super_admin' && (
          <>
            <StatCard
              title="Ukupno firmi"
              value={stats.totalCompanies || 0}
              icon={Building2}
              color="text-blue-600"
              bgColor="bg-blue-100"
            />
            <StatCard
              title="Ukupno korisnika"
              value={stats.totalUsers || 0}
              icon={Users}
              color="text-green-600"
              bgColor="bg-green-100"
            />
          </>
        )}
        
        <StatCard
          title="Otvoreni nalozi"
          value={stats.openWorkOrders}
          icon={FileText}
          color="text-orange-600"
          bgColor="bg-orange-100"
        />
        
        <StatCard
          title="Nalozi u toku"
          value={stats.inProgressWorkOrders}
          icon={Clock}
          color="text-blue-600"
          bgColor="bg-blue-100"
        />
        
        <StatCard
          title="Zatvoreni nalozi"
          value={stats.closedWorkOrders}
          icon={CheckCircle}
          color="text-green-600"
          bgColor="bg-green-100"
        />
        
        {user?.role !== 'serviser' && (
          <StatCard
            title="Materijali na izmaku"
            value={stats.lowStockMaterials}
            icon={AlertTriangle}
            color="text-red-600"
            bgColor="bg-red-100"
          />
        )}
      </div>

      {/* Brze akcije */}
      <div className="mt-8">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Brze akcije</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <button className="bg-white border border-gray-200 rounded-lg p-4 text-left hover:bg-gray-50 transition-colors">
            <FileText className="w-8 h-8 text-blue-600 mb-2" />
            <h3 className="font-medium text-gray-900">Novi radni nalog</h3>
            <p className="text-sm text-gray-600">Kreiraj novi radni nalog</p>
          </button>
          
          {user?.role === 'company_admin' && (
            <>
              <button className="bg-white border border-gray-200 rounded-lg p-4 text-left hover:bg-gray-50 transition-colors">
                <Package className="w-8 h-8 text-green-600 mb-2" />
                <h3 className="font-medium text-gray-900">Ulaz materijala</h3>
                <p className="text-sm text-gray-600">Unesi novi ulaz materijala</p>
              </button>
              
              <button className="bg-white border border-gray-200 rounded-lg p-4 text-left hover:bg-gray-50 transition-colors">
                <TrendingUp className="w-8 h-8 text-purple-600 mb-2" />
                <h3 className="font-medium text-gray-900">Izvještaji</h3>
                <p className="text-sm text-gray-600">Pogledaj izvještaje</p>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
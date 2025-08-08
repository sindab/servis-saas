import React, { useState } from 'react';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import LoginForm from './components/Auth/LoginForm';
import Header from './components/Layout/Header';
import Sidebar from './components/Layout/Sidebar';
import Dashboard from './components/Dashboard/Dashboard';
import CompaniesManager from './components/Companies/CompaniesManager';
import UsersManager from './components/Users/UsersManager';
import CitiesManager from './components/Codemasters/CitiesManager';
import PartnersManager from './components/Codemasters/PartnersManager';
import DevicesManager from './components/Codemasters/DevicesManager';
import MaterialsManager from './components/Codemasters/MaterialsManager';
import ServicesManager from './components/Codemasters/ServicesManager';
import VehiclesManager from './components/Codemasters/VehiclesManager';
import WorkOrdersManager from './components/WorkOrders/WorkOrdersManager';
import MaterialReceiptsManager from './components/MaterialReceipts/MaterialReceiptsManager';
import ReportsManager from './components/Reports/ReportsManager';

const AppContent: React.FC = () => {
  const { user, loading } = useAuth();
  const [activeSection, setActiveSection] = useState('dashboard');

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Učitavanje...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <LoginForm />;
  }

  const renderContent = () => {
    switch (activeSection) {
      case 'dashboard':
        return <Dashboard />;
      case 'companies':
        if (user.role === 'super_admin') {
          return <CompaniesManager />;
        }
        return <Dashboard />;
      case 'cities':
        return <CitiesManager />;
      case 'partners':
        return <PartnersManager />;
      case 'devices':
        return <DevicesManager />;
      case 'materials':
        return <MaterialsManager />;
      case 'services':
        return <ServicesManager />;
      case 'vehicles':
        return <VehiclesManager />;
      case 'users':
        return <UsersManager />;
      case 'work-orders':
        return <WorkOrdersManager />;
      case 'material-receipts':
        return <MaterialReceiptsManager />;
      case 'reports':
        return <ReportsManager />;
      default:
        return <Dashboard />;
    }
  };

  return (
    <div className="flex h-screen bg-gray-50">
      <Sidebar activeSection={activeSection} setActiveSection={setActiveSection} />
      <div className="flex-1 flex flex-col overflow-hidden">
        <Header />
        <main className="flex-1 overflow-y-auto">
          {renderContent()}
        </main>
      </div>
    </div>
  );
};

function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}

export default App;
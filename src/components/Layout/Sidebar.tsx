import React from 'react';
import { 
  Home, 
  Building2, 
  Users, 
  FileText, 
  Package, 
  Wrench, 
  Car, 
  Settings,
  ChevronDown,
  MapPin,
  UserCheck,
  Clipboard,
  TrendingUp
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';

interface SidebarProps {
  activeSection: string;
  setActiveSection: (section: string) => void;
}

const Sidebar: React.FC<SidebarProps> = ({ activeSection, setActiveSection }) => {
  const { user } = useAuth();
  const [openSubmenus, setOpenSubmenus] = React.useState<Record<string, boolean>>({});

  const toggleSubmenu = (key: string) => {
    setOpenSubmenus(prev => ({
      ...prev,
      [key]: !prev[key]
    }));
  };

  const menuItems = [
    { key: 'dashboard', label: 'Početna', icon: Home, roles: ['super_admin', 'company_admin', 'serviser'] },
    
    // Super admin sekcije
    { key: 'companies', label: 'Firme', icon: Building2, roles: ['super_admin'] },
    
    // Company admin i serviser sekcije
    { 
      key: 'codemasters', 
      label: 'Šifarnici', 
      icon: Settings, 
      roles: ['company_admin'],
      submenu: [
        { key: 'cities', label: 'Gradovi', icon: MapPin },
        { key: 'partners', label: 'Partneri', icon: UserCheck },
        { key: 'devices', label: 'Uređaji', icon: Wrench },
        { key: 'materials', label: 'Materijali', icon: Package },
        { key: 'services', label: 'Usluge', icon: Clipboard },
        { key: 'vehicles', label: 'Vozila', icon: Car },
      ]
    },
    
    { key: 'users', label: 'Korisnici', icon: Users, roles: ['company_admin'] },
    { key: 'work-orders', label: 'Radni nalozi', icon: FileText, roles: ['company_admin', 'serviser'] },
    { key: 'material-receipts', label: 'Ulaz materijala', icon: Package, roles: ['company_admin'] },
    { key: 'reports', label: 'Izvještaji', icon: TrendingUp, roles: ['company_admin'] },
  ];

  const hasRole = (roles: string[]) => {
    return user && roles.includes(user.role);
  };

  return (
    <div className="w-64 bg-white border-r border-gray-200 flex flex-col">
      <div className="p-6 border-b border-gray-200">
        <h1 className="text-xl font-bold text-gray-900">Servis SaaS</h1>
        {user?.company && (
          <p className="text-sm text-gray-600 mt-1">{user.company.name}</p>
        )}
      </div>

      <nav className="flex-1 p-4">
        <ul className="space-y-2">
          {menuItems.map((item) => {
            if (!hasRole(item.roles)) return null;

            const Icon = item.icon;
            const isActive = activeSection === item.key;
            const hasSubmenu = item.submenu && item.submenu.length > 0;
            const isSubmenuOpen = openSubmenus[item.key];

            return (
              <li key={item.key}>
                <button
                  onClick={() => {
                    if (hasSubmenu) {
                      toggleSubmenu(item.key);
                    } else {
                      setActiveSection(item.key);
                    }
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-left transition-colors ${
                    isActive
                      ? 'bg-blue-50 text-blue-700 border border-blue-200'
                      : 'text-gray-700 hover:bg-gray-50 hover:text-gray-900'
                  }`}
                >
                  <div className="flex items-center">
                    <Icon className="w-5 h-5 mr-3" />
                    <span className="font-medium">{item.label}</span>
                  </div>
                  {hasSubmenu && (
                    <ChevronDown 
                      className={`w-4 h-4 transition-transform ${
                        isSubmenuOpen ? 'rotate-180' : ''
                      }`} 
                    />
                  )}
                </button>

                {hasSubmenu && isSubmenuOpen && (
                  <ul className="mt-2 ml-4 space-y-1">
                    {item.submenu?.map((subItem) => {
                      const SubIcon = subItem.icon;
                      const isSubActive = activeSection === subItem.key;
                      
                      return (
                        <li key={subItem.key}>
                          <button
                            onClick={() => setActiveSection(subItem.key)}
                            className={`w-full flex items-center px-3 py-2 rounded-lg text-left transition-colors ${
                              isSubActive
                                ? 'bg-blue-50 text-blue-700 border border-blue-200'
                                : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                            }`}
                          >
                            <SubIcon className="w-4 h-4 mr-3" />
                            <span className="text-sm">{subItem.label}</span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
};

export default Sidebar;
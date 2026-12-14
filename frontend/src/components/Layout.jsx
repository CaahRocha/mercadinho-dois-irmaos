import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { 
  FiHome, 
  FiShoppingCart, 
  FiPackage, 
  FiDollarSign, 
  FiUsers,
  FiLogOut,
  FiMenu,
  FiX,
  FiList,
  FiUserCheck,
  FiCreditCard,
  FiSettings,
  FiTool,
  FiRefreshCw
} from 'react-icons/fi';
import { useState } from 'react';
import toast from 'react-hot-toast';
import api from '../services/api';
import './Layout.css';

function Layout() {
  const { user, logout, isAdmin, isManager } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [updating, setUpdating] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };


  const handleRepair = async () => {
    try {
      // Limpa só cache da tela; login e dados ficam intactos.
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map(key => caches.delete(key)));
      }
      if ('serviceWorker' in navigator) {
        const registrations = await navigator.serviceWorker.getRegistrations();
        await Promise.all(registrations.map(registration => registration.unregister()));
      }
      sessionStorage.clear();
    } catch (error) {
      console.warn('Reparar problema:', error);
    }
    const url = new URL(window.location.href);
    url.searchParams.set('reparado', Date.now().toString());
    window.location.replace(url.toString());
  };

  const handleUpdate = async () => {
    if (!window.confirm('Atualizar o sistema agora? Um backup será feito antes e os dados serão preservados.')) return;
    setUpdating(true);
    try {
      const response = await api.post('/system/update');
      toast.success(response.data.message || 'Sistema atualizado!');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Não foi possível atualizar agora.');
    } finally {
      setUpdating(false);
    }
  };

  const menuItems = [
    { path: '/', icon: FiHome, label: 'Início' },
    { path: '/pdv', icon: FiShoppingCart, label: 'PDV - Vendas' },
    { path: '/products', icon: FiPackage, label: 'Produtos' },
    { path: '/cash-register', icon: FiDollarSign, label: 'Caixa' },
    { path: '/sales', icon: FiList, label: 'Histórico de Vendas' },
    { path: '/customers', icon: FiUserCheck, label: 'Clientes (Fiado)' },
    { path: '/receivables', icon: FiCreditCard, label: 'Contas a Receber' },
  ];

  // Configurações para admin e gerente
  if (isAdmin || isManager) {
    menuItems.push({ path: '/settings', icon: FiSettings, label: 'Configurações' });
  }

  // Usuários só para admin (gerente não pode)
  if (isAdmin) {
    menuItems.push({ path: '/users', icon: FiUsers, label: 'Usuários' });
  }

  return (
    <div className="layout">
      {/* Mobile toggle */}
      <button 
        className="sidebar-toggle"
        onClick={() => setSidebarOpen(!sidebarOpen)}
      >
        {sidebarOpen ? <FiX /> : <FiMenu />}
      </button>

      {/* Sidebar */}
      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="sidebar-header">
          <div className="sidebar-brand">
            <span className="brand-small">Mercadinho</span>
            <span className="brand-main">DOIS IRMÃOS</span>
          </div>
        </div>

        <nav className="sidebar-nav">
          {menuItems.map(item => (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
              onClick={() => setSidebarOpen(false)}
            >
              <item.icon />
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="user-info">
            <span className="user-name">{user?.name}</span>
            <span className="user-role">
              {user?.role === 'admin' && 'Administrador'}
              {user?.role === 'cashier' && 'Operador de Caixa'}
            </span>
          </div>
          <button className="logout-btn menu-action-btn" onClick={handleRepair}>
            <FiTool />
            <span>Reparar problema</span>
          </button>
          {isAdmin && (
            <button className="logout-btn menu-action-btn" onClick={handleUpdate} disabled={updating}>
              <FiRefreshCw />
              <span>{updating ? 'Atualizando...' : 'Atualizar sistema'}</span>
            </button>
          )}
          <button className="logout-btn" onClick={handleLogout}>
            <FiLogOut />
            <span>Sair</span>
          </button>
        </div>
      </aside>

      {/* Overlay mobile */}
      {sidebarOpen && (
        <div 
          className="sidebar-overlay"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Main content */}
      <main className="main-content">
        <Outlet />
      </main>
    </div>
  );
}

export default Layout;

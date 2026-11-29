import React, { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  LayoutDashboard, ShoppingCart, Package, Tags, Boxes, ArrowLeftRight,
  Truck, Building2, Users, Receipt, RotateCcw, Undo2, CalendarClock,
  Trash2, Wallet, Banknote, UserCog, Clock, BarChart3, BookOpen,
  Bell, Settings, ShieldCheck, FileSearch, DatabaseBackup, LogOut, Menu, X, Globe
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { api } from '../services/api';
import { VoiceOrb } from '../components/VoiceOrb';

export const AppLayout: React.FC = () => {
  const { t, i18n } = useTranslation();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleLanguageChange = (lang: string) => {
    i18n.changeLanguage(lang);
    localStorage.setItem('grocery_erp_lang', lang);
    api.updateUserLanguage(lang).catch(() => {});
  };

  const navGroups = [
    {
      label: 'Core Operations',
      items: [
        { to: '/', label: t('nav.dashboard'), icon: LayoutDashboard },
        { to: '/pos', label: t('nav.pos'), icon: ShoppingCart },
        { to: '/sales', label: t('nav.sales_history'), icon: Receipt },
        { to: '/sales-returns', label: t('nav.sales_returns'), icon: RotateCcw },
      ],
    },
    {
      label: 'Catalog & Stock',
      items: [
        { to: '/products', label: t('nav.products'), icon: Package },
        { to: '/categories', label: t('nav.categories'), icon: Tags },
        { to: '/inventory', label: t('nav.inventory'), icon: Boxes },
        { to: '/stock-movements', label: t('nav.stock_movements'), icon: ArrowLeftRight },
        { to: '/expiry', label: t('nav.expiry'), icon: CalendarClock },
        { to: '/wastage', label: t('nav.wastage'), icon: Trash2 },
      ],
    },
    {
      label: 'Purchasing & Parties',
      items: [
        { to: '/purchases', label: t('nav.purchases'), icon: Truck },
        { to: '/purchase-returns', label: t('nav.purchase_returns'), icon: Undo2 },
        { to: '/suppliers', label: t('nav.suppliers'), icon: Building2 },
        { to: '/customers', label: t('nav.customers'), icon: Users },
      ],
    },
    {
      label: 'Finance & Staff',
      items: [
        { to: '/expenses', label: t('nav.expenses'), icon: Wallet },
        { to: '/cash', label: t('nav.cash_management'), icon: Banknote },
        { to: '/ledger', label: t('nav.ledger'), icon: BookOpen },
        { to: '/reports', label: t('nav.reports'), icon: BarChart3 },
        { to: '/employees', label: t('nav.employees'), icon: UserCog },
        { to: '/attendance', label: t('nav.attendance'), icon: Clock },
      ],
    },
    {
      label: 'System',
      items: [
        { to: '/notifications', label: t('nav.notifications'), icon: Bell },
        { to: '/settings', label: t('nav.settings'), icon: Settings },
        { to: '/users', label: t('nav.users'), icon: ShieldCheck },
        { to: '/audit-logs', label: t('nav.audit_logs'), icon: FileSearch },
        { to: '/backup', label: t('nav.backup'), icon: DatabaseBackup },
      ],
    },
  ];

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/30 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-white border-r border-slate-200 flex flex-col transition-transform lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 px-4 border-b border-slate-200 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-green-700 text-white font-bold flex items-center justify-center text-base">
              G
            </div>
            <div>
              <p className="text-sm font-bold text-slate-900 leading-tight">{t('app_name')}</p>
              <p className="text-[11px] text-slate-500 truncate max-w-[140px]">Anna Kirana</p>
            </div>
          </div>
          <button
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1.5 rounded-md text-slate-500 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-5">
          {navGroups.map((group) => (
            <div key={group.label}>
              <p className="px-3 mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                {group.label}
              </p>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.to === '/'}
                      onClick={() => setSidebarOpen(false)}
                      className={({ isActive }) =>
                        `flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors min-h-[40px] ${
                          isActive
                            ? 'bg-green-50 text-green-800 border border-green-200'
                            : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 border border-transparent'
                        }`
                      }
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </NavLink>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="p-3 border-t border-slate-200 shrink-0">
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium text-red-700 hover:bg-red-50 transition-colors min-h-[42px] cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>{t('common.logout')}</span>
          </button>
        </div>
      </aside>

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-slate-200 px-4 lg:px-6 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div>
              <h1 className="text-sm font-semibold text-slate-900">{t('store_name')}</h1>
              <p className="text-xs text-slate-500">INR (₹) · Asia/Kolkata · GST Ready</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-slate-300 bg-white min-h-[38px]">
              <Globe className="w-3.5 h-3.5 text-green-700 shrink-0" />
              <select
                aria-label="Language"
                value={i18n.language}
                onChange={(e) => handleLanguageChange(e.target.value)}
                className="text-xs font-medium text-slate-700 bg-transparent focus:outline-none cursor-pointer"
              >
                <option value="en">English</option>
                <option value="ta">தமிழ்</option>
                <option value="hi">हिंदी</option>
              </select>
            </div>

            <div className="flex items-center gap-2 pl-3 border-l border-slate-200">
              <div className="w-8 h-8 rounded-full bg-green-100 text-green-800 font-semibold text-xs flex items-center justify-center">
                {user?.full_name?.charAt(0) || 'O'}
              </div>
              <div className="hidden sm:block text-right">
                <p className="text-xs font-semibold text-slate-900 leading-tight">{user?.full_name || 'Owner'}</p>
                <p className="text-[11px] text-slate-500">{user?.role || 'OWNER'}</p>
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6 overflow-y-auto pb-28">
          <Outlet />
        </main>
      </div>

      <VoiceOrb />
    </div>
  );
};

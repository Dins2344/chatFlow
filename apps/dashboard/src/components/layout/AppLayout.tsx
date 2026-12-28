import { Link, Outlet, NavLink, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../stores/auth.store';
import {
  LayoutDashboard,
  Bot,
  MessageSquare,
  LogOut,
  Menu,
  X,
  CreditCard,
} from 'lucide-react';
import { useState } from 'react';
import { Logo } from '../Logo';

const navItems = [
  { to: '/dashboard', icon: LayoutDashboard, label: 'Overview' },
  { to: '/bots', icon: Bot, label: 'Bots' },
  { to: '/history', icon: MessageSquare, label: 'Conversations' },
  { to: '/billing', icon: CreditCard, label: 'Billing' },
];

export function AppLayout() {
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen lg:flex">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-surface-950/80 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* `invisible` while closed keeps the off-screen links out of tab order. */}
      <aside
        id="sidebar"
        className={`
          fixed inset-y-0 left-0 z-50 flex w-64 flex-col bg-surface-900
          transition-[translate,visibility] duration-300 ease-out-expo
          lg:visible lg:sticky lg:top-0 lg:h-screen lg:shrink-0 lg:translate-x-0
          ${sidebarOpen ? 'translate-x-0' : 'invisible -translate-x-full'}
        `}
      >
        <div className="flex h-20 items-center justify-between px-5">
          <Link to="/dashboard" className="rounded-lg">
            <Logo />
          </Link>
          <button
            type="button"
            className="icon-button lg:hidden"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close menu"
          >
            <X size={20} />
          </button>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-2">
          {navItems.map(({ to, icon: Icon, label }) => (
            <NavLink
              key={to}
              to={to}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2.5 text-[15px] font-medium transition-colors ${
                  isActive
                    ? 'bg-primary-600 text-white'
                    : 'text-surface-300 hover:bg-surface-800 hover:text-surface-50'
                }`
              }
            >
              <Icon size={18} aria-hidden="true" />
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="flex items-center gap-2 border-t border-surface-800 py-4 pl-5 pr-3">
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-surface-100">{user?.name}</p>
            <p className="truncate text-sm text-surface-400">{user?.email}</p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="icon-button"
            aria-label="Sign out"
            title="Sign out"
          >
            <LogOut size={17} />
          </button>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <div className="flex h-16 items-center gap-2 px-4 lg:hidden">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className="icon-button"
            aria-label="Open menu"
            aria-expanded={sidebarOpen}
            aria-controls="sidebar"
          >
            <Menu size={20} />
          </button>
          <Logo size={26} />
        </div>

        <main className="mx-auto max-w-6xl px-5 pt-4 pb-16 sm:px-8 lg:px-12 lg:pt-12">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

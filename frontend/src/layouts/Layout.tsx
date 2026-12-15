import React, { useEffect, useRef, useState } from 'react';
import { Outlet, Link, useNavigate, useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { useAuth } from '../context/useAuth';
import { ThemeToggle } from '../components/ThemeToggle';

interface NavItem {
  label: string;
  path: string;
  permission?: string;
  role?: string;
}

const Layout: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, hasPermission, hasRole, logout } = useAuth();
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [showMobileNav, setShowMobileNav] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setShowMobileNav(false);
    setShowProfileMenu(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    const onPointerDown = (event: MouseEvent) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(event.target as Node)) {
        setShowProfileMenu(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setShowProfileMenu(false);
        setShowMobileNav(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const handleLogout = () => {
    logout();
    navigate('/signin');
  };

  const primaryRole = user?.roles?.[0]?.name || 'User';

  const allNavItems: NavItem[] = [
    { label: 'Dashboard', path: '/dashboard' },
    { label: hasRole('Contributor') ? 'My Documents' : 'Documents', path: '/documents', permission: 'document.view' },
    { label: 'Upload Document', path: '/documents?upload=true', permission: 'document.upload' },
    { label: 'Knowledge Graph', path: '/knowledge-graph', permission: 'graph.view' },
    { label: 'AI Copilot', path: '/ai-copilot', permission: 'ai.chat' },
    { label: 'Maintenance', path: '/maintenance', permission: 'analytics.view' },
    { label: 'Compliance', path: '/compliance', permission: 'analytics.view' },
    { label: 'Users', path: '/admin/users', permission: 'user.view' },
    { label: 'Roles', path: '/admin/roles', permission: 'role.view' },
    { label: 'Permissions', path: '/admin/permissions', permission: 'permission.view' },
    { label: 'Audit Logs', path: '/admin/audit-logs', permission: 'audit.view' },
    { label: 'Settings', path: '/settings', permission: 'settings.view' },
  ];

  const navItems = allNavItems.filter((item) => {
    if (!item.permission) return true;
    return hasPermission(item.permission);
  });

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <nav className="bg-white shadow-sm border-b border-gray-200 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16">
            <div className="flex items-center space-x-3">
              <Link to="/dashboard" className="flex items-center space-x-2">
                <span className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center text-white font-extrabold text-lg">
                  I
                </span>
                <span className="text-xl font-bold text-gray-900 tracking-tight">IndusMind AI</span>
              </Link>
            </div>

            <div className="hidden md:flex md:space-x-4 md:items-center overflow-x-auto">
              {navItems.map((item) => {
                const isActive = item.path.includes('?')
                  ? `${location.pathname}${location.search}` === item.path
                  : location.pathname === item.path && !location.search;
                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    className={`inline-flex items-center px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                      isActive
                        ? 'bg-indigo-50 text-indigo-700 font-bold'
                        : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </div>

            <div className="flex items-center space-x-3">
              <ThemeToggle compact />

              <span className="hidden sm:inline-flex px-2.5 py-1 text-xs font-semibold rounded-full bg-indigo-100 text-indigo-800 border border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-200 dark:border-indigo-800">
                {primaryRole}
              </span>

              <div className="relative" ref={profileMenuRef}>
                <button
                  onClick={() => setShowProfileMenu(!showProfileMenu)}
                  className="flex items-center space-x-2 p-1.5 rounded-lg hover:bg-gray-100 transition-colors focus:outline-none"
                >
                  <div className="w-8 h-8 bg-indigo-600 text-white rounded-full flex items-center justify-center font-bold text-sm">
                    {user?.full_name ? user.full_name.charAt(0).toUpperCase() : 'U'}
                  </div>
                </button>

                {showProfileMenu && (
                  <div className="absolute right-0 mt-2 w-56 bg-white rounded-xl shadow-lg border border-gray-200 py-2 z-50">
                    <div className="px-4 py-2 border-b border-gray-100">
                      <p className="text-sm font-semibold text-gray-900">{user?.full_name || 'User'}</p>
                      <p className="text-xs text-gray-500 truncate">{user?.email}</p>
                    </div>

                    <Link
                      to="/profile"
                      className="block px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 transition-colors"
                      onClick={() => setShowProfileMenu(false)}
                    >
                      Profile
                    </Link>

                    <button
                      onClick={handleLogout}
                      className="w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-red-50 transition-colors border-t border-gray-100"
                    >
                      Logout
                    </button>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => setShowMobileNav((prev) => !prev)}
                aria-label="Toggle navigation menu"
                aria-expanded={showMobileNav}
                className="md:hidden p-2 rounded-lg text-gray-600 hover:bg-gray-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                {showMobileNav ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              </button>
            </div>
          </div>
        </div>
        {showMobileNav && (
          <div className="md:hidden border-t border-gray-200 px-4 py-3 space-y-1 bg-white">
            {navItems.map((item) => {
              const isActive = item.path.includes('?')
                ? `${location.pathname}${location.search}` === item.path
                : location.pathname === item.path && !location.search;
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`block px-3 py-2 rounded-md text-sm font-medium ${
                    isActive
                      ? 'bg-indigo-50 text-indigo-700 font-semibold'
                      : 'text-gray-700 hover:bg-gray-100'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </div>
        )}
      </nav>

      <main className="flex-1 max-w-7xl w-full mx-auto py-6 px-4 sm:px-6 lg:px-8">
        <Outlet />
      </main>
    </div>
  );
};

export default Layout;

import React, { useEffect, useRef, useState } from 'react';
import { Outlet, Link, useNavigate, useLocation } from 'react-router-dom';
import { ChevronDown, Menu, X } from 'lucide-react';
import { useAuth } from '../context/useAuth';
import { ThemeToggle } from '../components/ThemeToggle';
import { PortalFooter } from '../components/AppFooter';
import BrandLogo from '../components/BrandLogo';
import {
  getAccessiblePortalsForUser,
  getPrimaryPortalForUser,
} from '../config/rolePortals';

interface NavItem {
  label: string;
  path: string;
  permission?: string;
  anyPermission?: string[];
}

const Layout: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, roles, hasPermission, hasAnyPermission, hasRole, logout } = useAuth();
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [showAdminMenu, setShowAdminMenu] = useState(false);
  const [showMobileNav, setShowMobileNav] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement>(null);
  const adminMenuRef = useRef<HTMLLIElement>(null);

  useEffect(() => {
    setShowMobileNav(false);
    setShowProfileMenu(false);
    setShowAdminMenu(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    const onPointerDown = (event: MouseEvent) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(event.target as Node)) {
        setShowProfileMenu(false);
      }
      if (adminMenuRef.current && !adminMenuRef.current.contains(event.target as Node)) {
        setShowAdminMenu(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setShowProfileMenu(false);
        setShowAdminMenu(false);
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

  const primaryPortal = getPrimaryPortalForUser(roles, Boolean(user?.is_superuser));
  const accessiblePortals = getAccessiblePortalsForUser(roles, Boolean(user?.is_superuser));
  const primaryRole = user?.roles?.[0]?.name || primaryPortal.roleName;

  const coreNavItems: NavItem[] = [
    { label: primaryPortal.shortTitle, path: primaryPortal.portalPath },
    { label: 'Ecosystem', path: '/portals' },
    {
      label: hasRole('Contributor') ? 'My Documents' : 'Documents',
      path: hasRole('Contributor') ? '/documents?scope=mine' : '/documents',
      permission: 'document.view',
    },
    {
      label: 'Curation',
      path: '/knowledge-curation',
      anyPermission: ['extraction.view', 'extraction.edit', 'extraction.approve', 'graph.edit'],
    },
    { label: 'Search', path: '/search-workbench', permission: 'search.semantic' },
    { label: 'Graph', path: '/knowledge-graph', permission: 'graph.view' },
    { label: 'AI Copilot', path: '/ai-copilot', permission: 'ai.chat' },
    { label: 'Maintenance', path: '/maintenance', permission: 'analytics.view' },
    { label: 'Compliance', path: '/compliance', permission: 'analytics.view' },
  ].filter((item) => {
    if (item.permission && !hasPermission(item.permission)) return false;
    if (item.anyPermission && !hasAnyPermission(item.anyPermission)) return false;
    return true;
  });

  const adminMenuItems: NavItem[] = [
    { label: 'Users Directory', path: '/admin/users', permission: 'user.view' },
    { label: 'Roles Policy', path: '/admin/roles', permission: 'role.view' },
    { label: 'Permissions Catalog', path: '/admin/permissions', permission: 'permission.view' },
    { label: 'Audit Logs', path: '/admin/audit-logs', permission: 'audit.view' },
    { label: 'System Settings', path: '/settings', permission: 'settings.view' },
  ].filter((item) => !item.permission || hasPermission(item.permission));

  const isPathActive = (targetPath: string): boolean => {
    const cleanTarget = targetPath.split('?')[0];
    if (targetPath.includes('?')) {
      return `${location.pathname}${location.search}` === targetPath;
    }
    return location.pathname === cleanTarget;
  };

  const adminGroupActive = adminMenuItems.some((item) => isPathActive(item.path));

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <header className="bg-white shadow-sm border-b border-gray-200 sticky top-0 z-40">
        <div className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16 items-center gap-3">
            <Link to={primaryPortal.portalPath} className="flex items-center space-x-2.5 shrink-0">
              <BrandLogo className="w-8 h-8 text-gray-900 dark:text-white shrink-0" />
              <span className="text-lg sm:text-xl font-semibold text-gray-900 tracking-tight">
                IndusMind AI
              </span>
            </Link>

            <nav aria-label="Primary" className="hidden lg:flex items-center">
              <ul className="flex items-center gap-1 list-none m-0 p-0">
                {coreNavItems.map((item) => {
                  const active = isPathActive(item.path);
                  return (
                    <li key={item.path}>
                      <Link
                        to={item.path}
                        aria-current={active ? 'page' : undefined}
                        className={`inline-flex items-center px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-gray-900 text-white dark:bg-white dark:text-black underline underline-offset-4'
                            : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
                        }`}
                      >
                        {item.label}
                      </Link>
                    </li>
                  );
                })}

                {adminMenuItems.length > 0 && (
                  <li ref={adminMenuRef} className="relative">
                    <button
                      type="button"
                      aria-expanded={showAdminMenu}
                      aria-controls="governance-submenu"
                      onClick={() => setShowAdminMenu((prev) => !prev)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                        adminGroupActive
                          ? 'bg-gray-900 text-white dark:bg-white dark:text-black'
                          : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
                      }`}
                    >
                      <span>Governance</span>
                      <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>

                    {showAdminMenu && (
                      <ul
                        id="governance-submenu"
                        className="absolute right-0 mt-2 w-52 rounded-xl border border-gray-200 bg-white py-1.5 shadow-lg z-50 list-none m-0"
                      >
                        {adminMenuItems.map((sub) => {
                          const subActive = isPathActive(sub.path);
                          return (
                            <li key={sub.path}>
                              <Link
                                to={sub.path}
                                aria-current={subActive ? 'page' : undefined}
                                className={`block px-4 py-2 text-xs transition-colors ${
                                  subActive
                                    ? 'bg-gray-100 font-semibold text-gray-900'
                                    : 'text-gray-700 hover:bg-gray-50 hover:text-gray-900'
                                }`}
                              >
                                {sub.label}
                              </Link>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </li>
                )}
              </ul>
            </nav>

            <div className="flex items-center space-x-2.5 shrink-0">
              <ThemeToggle compact />

              <Link
                to="/portals"
                className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-full bg-gray-100 text-gray-900 border border-gray-300 hover:border-gray-900 transition-colors"
                title="View Role Ecosystem & Portals"
              >
                <span>{primaryRole}</span>
              </Link>

              <div className="relative" ref={profileMenuRef}>
                <button
                  type="button"
                  onClick={() => setShowProfileMenu(!showProfileMenu)}
                  aria-label="Open account menu"
                  aria-expanded={showProfileMenu}
                  className="flex items-center space-x-2 p-1.5 rounded-lg hover:bg-gray-100 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-gray-900"
                >
                  <div className="w-8 h-8 bg-gray-900 dark:bg-white text-white dark:text-black rounded-full flex items-center justify-center font-semibold text-sm">
                    {user?.full_name ? user.full_name.charAt(0).toUpperCase() : 'U'}
                  </div>
                </button>

                {showProfileMenu && (
                  <div className="absolute right-0 mt-2 w-60 bg-white rounded-xl shadow-lg border border-gray-200 py-2 z-50">
                    <div className="px-4 py-2 border-b border-gray-100">
                      <p className="text-sm font-semibold text-gray-900">{user?.full_name || 'User'}</p>
                      <p className="text-xs text-gray-500 truncate">{user?.email}</p>
                    </div>

                    {accessiblePortals.length > 0 && (
                      <div className="py-1.5 border-b border-gray-100">
                        <p className="px-4 py-1 text-[10px] font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                          Accessible Role Portals
                        </p>
                        {accessiblePortals.map((portalItem) => (
                          <Link
                            key={portalItem.slug}
                            to={portalItem.portalPath}
                            onClick={() => setShowProfileMenu(false)}
                            className="flex items-center justify-between px-4 py-1.5 text-xs text-gray-700 hover:bg-gray-50"
                          >
                            <span>{portalItem.shortTitle}</span>
                            <span className="text-[10px] text-gray-500">{portalItem.code}</span>
                          </Link>
                        ))}
                      </div>
                    )}

                    <Link
                      to="/profile"
                      className="block px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 transition-colors"
                      onClick={() => setShowProfileMenu(false)}
                    >
                      Profile &amp; Password
                    </Link>

                    <button
                      type="button"
                      onClick={handleLogout}
                      className="w-full text-left px-4 py-2 text-sm text-gray-900 hover:bg-gray-100 font-medium transition-colors border-t border-gray-100"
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
                className="lg:hidden p-2 rounded-lg text-gray-600 hover:bg-gray-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-gray-900 dark:focus-visible:ring-white"
              >
                {showMobileNav ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              </button>
            </div>
          </div>
        </div>

        {showMobileNav && (
          <nav aria-label="Mobile Primary" className="lg:hidden border-t border-gray-200 px-4 py-3 space-y-1 bg-white">
            {[...coreNavItems, ...adminMenuItems].map((item) => {
              const active = isPathActive(item.path);
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  aria-current={active ? 'page' : undefined}
                  className={`block px-3 py-2 rounded-md text-sm font-medium ${
                    active
                      ? 'bg-gray-900 text-white font-semibold dark:bg-white dark:text-black'
                      : 'text-gray-700 hover:bg-gray-100'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        )}
      </header>

      <main className="flex-1 max-w-[1380px] w-full mx-auto py-6 px-4 sm:px-6 lg:px-8">
        <Outlet />
      </main>

      {location.pathname.startsWith('/portal/') && (
        <PortalFooter onLogout={handleLogout} />
      )}
    </div>
  );
};

export default Layout;

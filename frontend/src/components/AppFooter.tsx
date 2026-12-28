import { Link } from 'react-router-dom';
import { ArrowUp, LogIn, LogOut, User, UserPlus } from 'lucide-react';
import {
  ROLE_PORTALS,
  getAccessiblePortalsForUser,
  getPrimaryPortalForUser,
} from '../config/rolePortals';
import { useAuth } from '../context/useAuth';
import BrandLogo from './BrandLogo';

const PLATFORM_LINKS = [
  { label: 'About us', path: '/about' },
  { label: 'Terms & conditions', path: '/terms' },
  { label: 'Privacy policy', path: '/privacy' },
  { label: 'Anti-discrimination Policy', path: '/anti-discrimination' },
];

const PUBLIC_CORE_MODULES = [
  { label: 'Document Ingestion', path: '/documents' },
  { label: 'Search Workbench', path: '/search-workbench' },
  { label: 'AI RAG Copilot', path: '/ai-copilot' },
  { label: 'Knowledge Graph', path: '/knowledge-graph' },
  { label: 'Knowledge Curation', path: '/knowledge-curation' },
  { label: 'Compliance & Safety', path: '/compliance' },
];

const PORTAL_MODULES: Array<{
  label: string;
  path: string;
  permission?: string;
  anyPermission?: string[];
}> = [
  { label: 'Document Ingestion', path: '/documents', permission: 'document.view' },
  { label: 'Search Workbench', path: '/search-workbench', permission: 'search.semantic' },
  { label: 'AI RAG Copilot', path: '/ai-copilot', permission: 'ai.chat' },
  { label: 'Knowledge Graph', path: '/knowledge-graph', permission: 'graph.view' },
  {
    label: 'Knowledge Curation',
    path: '/knowledge-curation',
    anyPermission: [
      'extraction.view',
      'extraction.edit',
      'extraction.approve',
      'graph.edit',
    ],
  },
  { label: 'Compliance & Safety', path: '/compliance', permission: 'analytics.view' },
  { label: 'System Settings', path: '/settings', permission: 'settings.view' },
];

const scrollToTop = () => {
  const prefersReduced =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.scrollTo({ top: 0, behavior: prefersReduced ? 'auto' : 'smooth' });
};

const linkClass =
  'text-gray-600 hover:text-gray-900 transition-colors focus:outline-none focus-visible:underline';

const badgeClass =
  'w-full inline-flex items-center gap-2.5 rounded-md bg-gray-900 text-white px-3 py-2 hover:bg-gray-800 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-gray-900 dark:focus-visible:ring-white focus-visible:ring-offset-2 dark:focus-visible:ring-offset-neutral-900';

export function LandingFooter() {
  return (
    <footer className="bg-gray-100 text-gray-900 border-t border-gray-200">
      <div className="max-w-[1340px] mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-12">
        <div className="mb-7 lg:mb-9">
          <Link
            to="/"
            className="group inline-flex items-center gap-2 rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-gray-900 dark:focus-visible:ring-white"
          >
            <BrandLogo className="w-6 h-6 text-gray-900 shrink-0 transition-transform duration-300 group-hover:scale-105" />
            <span className="text-base font-semibold text-gray-900 tracking-tight leading-none">
              IndusMind AI
            </span>
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 lg:gap-10">
          <nav aria-labelledby="landing-footer-platform">
            <h3
              id="landing-footer-platform"
              className="text-sm font-semibold text-gray-900 mb-3"
            >
              Platform
            </h3>
            <ul className="space-y-2 text-[13px]">
              {PLATFORM_LINKS.map((item) => (
                <li key={item.path}>
                  <Link to={item.path} className={linkClass}>
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-labelledby="landing-footer-modules">
            <h3
              id="landing-footer-modules"
              className="text-sm font-semibold text-gray-900 mb-3"
            >
              Core modules
            </h3>
            <ul className="space-y-2 text-[13px]">
              {PUBLIC_CORE_MODULES.map((item) => (
                <li key={item.path}>
                  <Link to={item.path} className={linkClass}>
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-labelledby="landing-footer-roles">
            <h3
              id="landing-footer-roles"
              className="text-sm font-semibold text-gray-900 mb-3"
            >
              For workspace roles
            </h3>
            <ul className="space-y-2 text-[13px]">
              {ROLE_PORTALS.map((portal) => (
                <li key={portal.slug}>
                  <Link to={portal.portalPath} className={linkClass}>
                    {portal.roleName}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div>
            <h3 className="text-sm font-semibold text-gray-900 mb-3">
              Quick access
            </h3>
            <div className="flex flex-col gap-2 max-w-[168px]">
              <Link to="/signup" className={badgeClass}>
                <UserPlus className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="flex flex-col text-left min-w-0">
                  <span className="text-[9px] leading-tight uppercase tracking-wide opacity-80 truncate">
                    Get started
                  </span>
                  <span className="text-xs font-semibold leading-tight truncate">
                    Create Account
                  </span>
                </span>
              </Link>
              <Link to="/signin" className={badgeClass}>
                <LogIn className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="flex flex-col text-left min-w-0">
                  <span className="text-[9px] leading-tight uppercase tracking-wide opacity-80 truncate">
                    Access workspace
                  </span>
                  <span className="text-xs font-semibold leading-tight truncate">
                    Sign In
                  </span>
                </span>
              </Link>
            </div>
          </div>
        </div>

        <div className="border-t border-gray-200 mt-8 sm:mt-10 pt-5 space-y-1.5 text-xs text-gray-500">
          <p>* Roles and modules adapt to assigned workspace permissions.</p>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <p>
              &copy; Copyright 2026 IndusMind AI. All rights reserved. |
              Industrial Knowledge Intelligence Platform
            </p>
            <button
              type="button"
              onClick={scrollToTop}
              className="group inline-flex items-center gap-1.5 self-start sm:self-auto text-gray-600 hover:text-gray-900 transition-colors focus:outline-none focus-visible:underline"
            >
              <span>Back to top</span>
              <ArrowUp
                className="w-3.5 h-3.5 transition-transform duration-200 group-hover:-translate-y-0.5"
                aria-hidden="true"
              />
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}

export function PortalFooter({ onLogout }: { onLogout: () => void }) {
  const { user, roles, hasPermission, hasAnyPermission } = useAuth();
  const isSuper = Boolean(user?.is_superuser);
  const primaryPortal = getPrimaryPortalForUser(roles, isSuper);
  const accessiblePortals = getAccessiblePortalsForUser(roles, isSuper);
  const activeRole = isSuper ? 'Super Administrator' : roles[0] || 'Viewer';

  const permittedModules = PORTAL_MODULES.filter((item) => {
    if (item.permission && !hasPermission(item.permission)) return false;
    if (item.anyPermission && !hasAnyPermission(item.anyPermission)) return false;
    return true;
  });

  return (
    <footer className="bg-gray-100 text-gray-900 border-t border-gray-200 mt-8">
      <div className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-12">
        <div className="mb-7 lg:mb-9">
          <Link
            to={primaryPortal.portalPath}
            className="group inline-flex items-center gap-2 rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-gray-900 dark:focus-visible:ring-white"
          >
            <BrandLogo className="w-6 h-6 text-gray-900 shrink-0 transition-transform duration-300 group-hover:scale-105" />
            <span className="text-base font-semibold text-gray-900 tracking-tight leading-none">
              IndusMind AI
            </span>
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 lg:gap-10">
          <nav aria-labelledby="portal-footer-platform">
            <h3
              id="portal-footer-platform"
              className="text-sm font-semibold text-gray-900 mb-3"
            >
              Platform
            </h3>
            <ul className="space-y-2 text-[13px]">
              {PLATFORM_LINKS.map((item) => (
                <li key={item.path}>
                  <Link to={item.path} className={linkClass}>
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-labelledby="portal-footer-modules">
            <h3
              id="portal-footer-modules"
              className="text-sm font-semibold text-gray-900 mb-3"
            >
              Workspace modules
            </h3>
            <ul className="space-y-2 text-[13px]">
              {permittedModules.map((item) => (
                <li key={item.path}>
                  <Link to={item.path} className={linkClass}>
                    {item.label}
                  </Link>
                </li>
              ))}
              {permittedModules.length === 0 && (
                <li>
                  <Link to={primaryPortal.portalPath} className={linkClass}>
                    Portal Overview
                  </Link>
                </li>
              )}
            </ul>
          </nav>

          <nav aria-labelledby="portal-footer-portals">
            <h3
              id="portal-footer-portals"
              className="text-sm font-semibold text-gray-900 mb-3"
            >
              Your portals
            </h3>
            <ul className="space-y-2 text-[13px]">
              {accessiblePortals.map((portal) => (
                <li key={portal.slug}>
                  <Link to={portal.portalPath} className={linkClass}>
                    {portal.roleName}
                  </Link>
                </li>
              ))}
              <li>
                <Link to="/portals" className={linkClass}>
                  Role Ecosystem
                </Link>
              </li>
            </ul>
          </nav>

          <div>
            <h3 className="text-sm font-semibold text-gray-900 mb-3">
              Account
            </h3>
            <div className="flex flex-col gap-2 max-w-[176px]">
              <Link to="/profile" className={badgeClass}>
                <User className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="flex flex-col text-left min-w-0">
                  <span className="text-[9px] leading-tight uppercase tracking-wide opacity-80 truncate">
                    Account
                  </span>
                  <span className="text-xs font-semibold leading-tight truncate">
                    Profile &amp; Password
                  </span>
                </span>
              </Link>
              <button type="button" onClick={onLogout} className={badgeClass}>
                <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="flex flex-col text-left min-w-0">
                  <span className="text-[9px] leading-tight uppercase tracking-wide opacity-80 truncate">
                    Session
                  </span>
                  <span className="text-xs font-semibold leading-tight truncate">
                    Sign Out
                  </span>
                </span>
              </button>
            </div>
          </div>
        </div>

        <div className="border-t border-gray-200 mt-8 sm:mt-10 pt-5 space-y-1.5 text-xs text-gray-500">
          <p>
            * Active role: {activeRole}. Available links reflect your granted
            workspace permissions.
          </p>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <p>
              &copy; Copyright 2026 IndusMind AI. All rights reserved. |
              Industrial Knowledge Intelligence Platform
            </p>
            <button
              type="button"
              onClick={scrollToTop}
              className="group inline-flex items-center gap-1.5 self-start sm:self-auto text-gray-600 hover:text-gray-900 transition-colors focus:outline-none focus-visible:underline"
            >
              <span>Back to top</span>
              <ArrowUp
                className="w-3.5 h-3.5 transition-transform duration-200 group-hover:-translate-y-0.5"
                aria-hidden="true"
              />
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}

import React from 'react';
import { Link } from 'react-router-dom';

export interface BreadcrumbItem {
  label: string;
  to: string;
  current?: boolean;
}

interface PortalBreadcrumbsProps {
  items: BreadcrumbItem[];
}

export const PortalBreadcrumbs: React.FC<PortalBreadcrumbsProps> = ({ items }) => {
  return (
    <nav aria-label="Breadcrumbs" className="portal-breadcrumb">
      <ol className="flex flex-wrap items-center text-xs text-gray-500 list-none p-0 m-0">
        {items.map((item) => (
          <li key={item.to} className="inline-flex items-center">
            <Link
              to={item.to}
              aria-current={item.current ? 'page' : undefined}
              className={`rounded px-1.5 py-0.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-900 dark:focus-visible:outline-white ${
                item.current
                  ? 'font-semibold text-gray-900 pointer-events-none'
                  : 'text-gray-600 hover:text-gray-900 hover:underline'
              }`}
            >
              {item.label}
            </Link>
          </li>
        ))}
      </ol>
    </nav>
  );
};

import React from 'react';
import { Link } from 'react-router-dom';
import { getPrimaryPortalForUser } from '../config/rolePortals';
import { useAuth } from '../context/useAuth';

const Forbidden: React.FC = () => {
  const { user, roles } = useAuth();
  const primaryPortal = getPrimaryPortalForUser(roles, Boolean(user?.is_superuser));

  return (
    <div className="min-h-[80vh] flex items-center justify-center bg-gray-50 px-4 py-12">
      <div className="max-w-md w-full text-center space-y-6 bg-white p-8 rounded-xl shadow-sm border border-gray-200">
        <div className="w-16 h-16 bg-gray-100 text-gray-900 border border-gray-300 rounded-full flex items-center justify-center mx-auto">
          <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
              d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
            />
          </svg>
        </div>
        <h1 className="text-3xl font-semibold tracking-tight text-gray-900">403 Forbidden</h1>
        <p className="text-gray-600 text-sm">
          This workspace requires permissions outside your assigned role ({primaryPortal.roleName}).
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <Link
            to={primaryPortal.portalPath}
            className="inline-flex items-center justify-center px-5 py-2.5 text-sm font-medium rounded-lg text-white bg-gray-900 hover:bg-gray-800 transition-colors shadow-sm"
          >
            Return to {primaryPortal.shortTitle}
          </Link>
          <Link
            to="/portals"
            className="inline-flex items-center justify-center px-4 py-2.5 text-sm font-medium rounded-lg border border-gray-300 text-gray-800 hover:bg-gray-50 transition-colors"
          >
            View Role Map
          </Link>
        </div>
      </div>
    </div>
  );
};

export default Forbidden;

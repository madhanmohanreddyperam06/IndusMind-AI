import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/useAuth';
import Forbidden from '../pages/Forbidden';

interface ProtectedRouteProps {
  children: React.ReactElement;
  permission?: string;
  anyPermission?: string[];
  role?: string;
  anyRole?: string[];
}

const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  children,
  permission,
  anyPermission,
  role,
  anyRole,
}) => {
  const { user, loading, hasPermission, hasAnyPermission, hasRole } = useAuth();

  if (loading) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-gray-900 dark:border-white"></div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/signin" replace />;
  }

  if (permission && !hasPermission(permission)) {
    return <Forbidden />;
  }

  if (anyPermission && !hasAnyPermission(anyPermission)) {
    return <Forbidden />;
  }

  if (role && !hasRole(role)) {
    return <Forbidden />;
  }

  if (anyRole && !anyRole.some((roleName) => hasRole(roleName))) {
    return <Forbidden />;
  }

  return children;
};

export default ProtectedRoute;

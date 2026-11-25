import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Forbidden from '../pages/Forbidden';

interface ProtectedRouteProps {
  children: React.ReactElement;
  permission?: string;
  anyPermission?: string[];
  role?: string;
}

const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  children,
  permission,
  anyPermission,
  role,
}) => {
  const { user, loading, hasPermission, hasAnyPermission, hasRole } = useAuth();

  if (loading) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  if (!user && !localStorage.getItem('token')) {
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

  return children;
};

export default ProtectedRoute;

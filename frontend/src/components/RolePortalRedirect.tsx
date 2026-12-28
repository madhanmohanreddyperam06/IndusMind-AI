import React from 'react';
import { Navigate } from 'react-router-dom';
import { getPrimaryPortalForUser } from '../config/rolePortals';
import { useAuth } from '../context/useAuth';

const RolePortalRedirect: React.FC = () => {
  const { user, roles } = useAuth();
  const primary = getPrimaryPortalForUser(roles, Boolean(user?.is_superuser));
  return <Navigate to={primary.portalPath} replace />;
};

export default RolePortalRedirect;

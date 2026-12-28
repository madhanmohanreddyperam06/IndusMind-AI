import React, { useState, useEffect, ReactNode } from 'react';
import { User, apiService } from '../services/api';
import { AuthContext } from './useAuth';

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  const fetchUser = async (): Promise<User | null> => {
    const token = localStorage.getItem('token');
    if (!token) {
      setUser(null);
      setLoading(false);
      return null;
    }

    try {
      const currentUser = await apiService.getCurrentUser(token);
      setUser(currentUser);
      return currentUser;
    } catch (err) {
      console.error('Failed to load authenticated user:', err);
      localStorage.removeItem('token');
      setUser(null);
      return null;
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUser();
    const handleExpired = () => {
      localStorage.removeItem('token');
      setUser(null);
      setLoading(false);
    };
    window.addEventListener('auth-expired', handleExpired);
    return () => window.removeEventListener('auth-expired', handleExpired);
  }, []);

  const permissions = user?.permissions || [];
  const roles = user?.roles?.map((r) => r.name) || [];

  const hasPermission = (permission: string): boolean => {
    if (!user) return false;
    if (permissions.includes('*') || roles.includes('Super Administrator')) return true;
    return permissions.includes(permission);
  };

  const hasAnyPermission = (perms: string[]): boolean => {
    if (!user) return false;
    if (permissions.includes('*') || roles.includes('Super Administrator')) return true;
    return perms.some((p) => permissions.includes(p));
  };

  const hasAllPermissions = (perms: string[]): boolean => {
    if (!user) return false;
    if (permissions.includes('*') || roles.includes('Super Administrator')) return true;
    return perms.every((p) => permissions.includes(p));
  };

  const hasRole = (roleName: string): boolean => {
    if (!user) return false;
    return roles.includes(roleName);
  };

  const login = async (token: string, userData?: User): Promise<User | null> => {
    localStorage.setItem('token', token);
    if (userData) {
      setUser(userData);
      setLoading(false);
      return userData;
    }
    return await fetchUser();
  };

  const refreshUser = async (): Promise<void> => {
    await fetchUser();
  };

  const logout = () => {
    localStorage.removeItem('token');
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        permissions,
        roles,
        hasPermission,
        hasAnyPermission,
        hasAllPermissions,
        hasRole,
        login,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

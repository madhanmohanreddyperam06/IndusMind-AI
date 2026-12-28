import React, { useEffect, useState } from 'react';
import { apiService, Permission } from '../../services/api';

const AdminPermissions: React.FC = () => {
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [loading, setLoading] = useState(true);
  const [moduleFilter, setModuleFilter] = useState('');

  useEffect(() => {
    const fetchPermissions = async () => {
      try {
        setLoading(true);
        const list = await apiService.getPermissions(moduleFilter);
        setPermissions(list);
      } catch (err) {
        console.error('Failed to load permissions catalog:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchPermissions();
  }, [moduleFilter]);

  const groupedPermissions = permissions.reduce((acc, p) => {
    acc[p.module] = acc[p.module] || [];
    acc[p.module].push(p);
    return acc;
  }, {} as Record<string, Permission[]>);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Permission Catalog</h1>
          <p className="text-sm text-gray-500">
            Centralized registry of permission capabilities across system modules.
          </p>
        </div>

        <select
          value={moduleFilter}
          onChange={(e) => setModuleFilter(e.target.value)}
          className="px-4 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-gray-900 dark:focus:ring-white"
        >
          <option value="">All Modules</option>
          {['profile', 'document', 'extraction', 'graph', 'search', 'ai', 'analytics', 'user', 'role', 'permission', 'audit', 'system', 'settings'].map(
            (mod) => (
              <option key={mod} value={mod}>
                {mod.toUpperCase()}
              </option>
            )
          )}
        </select>
      </div>

      {loading ? (
        <div className="p-8 text-center text-gray-500">Loading catalog...</div>
      ) : (
        <div className="space-y-6">
          {Object.entries(groupedPermissions).map(([moduleName, perms]) => (
            <div key={moduleName} className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
              <h3 className="text-sm font-semibold text-gray-900 uppercase tracking-wider mb-4 border-b border-gray-100 pb-2">
                Module: {moduleName}
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {perms.map((p) => (
                  <div key={p.id} className="p-3 bg-gray-50 rounded-lg border border-gray-100 space-y-1">
                    <code className="text-xs font-semibold text-gray-900 bg-white px-2 py-0.5 rounded border border-gray-200 inline-block">
                      {p.name}
                    </code>
                    <p className="text-xs text-gray-600 pt-1">{p.description}</p>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default AdminPermissions;

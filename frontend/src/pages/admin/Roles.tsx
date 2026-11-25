import React, { useEffect, useState } from 'react';
import { apiService, Role, Permission } from '../../services/api';

const AdminRoles: React.FC = () => {
  const [roles, setRoles] = useState<Role[]>([]);
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedRole, setSelectedRole] = useState<Role | null>(null);
  const [selectedPermissionIds, setSelectedPermissionIds] = useState<number[]>([]);
  const [isEditing, setIsEditing] = useState(false);

  const loadRoles = async () => {
    try {
      setLoading(true);
      const [roleList, permList] = await Promise.all([
        apiService.getRoles(),
        apiService.getPermissions(),
      ]);
      setRoles(roleList);
      setPermissions(permList);
    } catch (err) {
      console.error('Failed to load roles:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRoles();
  }, []);

  const handleOpenEdit = (role: Role) => {
    setSelectedRole(role);
    setSelectedPermissionIds(role.permissions?.map((p) => p.id) || []);
    setIsEditing(true);
  };

  const handleSavePermissions = async () => {
    if (!selectedRole) return;
    try {
      await apiService.updateRolePermissions(selectedRole.id, selectedPermissionIds);
      setIsEditing(false);
      setSelectedRole(null);
      await loadRoles();
    } catch (err: any) {
      alert(err.message || 'Failed to update role permissions');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Role Management</h1>
        <p className="text-sm text-gray-500">
          View system production roles, assigned users count, and granted permissions.
        </p>
      </div>

      {loading ? (
        <div className="p-8 text-center text-gray-500">Loading system roles...</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {roles.map((role) => (
            <div
              key={role.id}
              className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-bold text-gray-900">{role.name}</h3>
                  {role.is_system_role && (
                    <span className="px-2 py-0.5 text-xs font-semibold bg-blue-50 text-blue-700 rounded border border-blue-100">
                      System Role
                    </span>
                  )}
                </div>
                <p className="text-xs text-gray-600 leading-relaxed min-h-[3rem]">{role.description}</p>
                <div className="flex items-center justify-between text-xs text-gray-500 pt-2 border-t border-gray-100">
                  <span>Users: <strong className="text-gray-800">{role.user_count ?? 0}</strong></span>
                  <span>Permissions: <strong className="text-gray-800">{role.permissions?.length ?? 0}</strong></span>
                </div>
              </div>

              <div className="mt-6 pt-4 border-t border-gray-100 flex justify-end">
                <button
                  onClick={() => handleOpenEdit(role)}
                  className="text-xs font-semibold px-3 py-1.5 bg-indigo-50 text-indigo-700 rounded-lg hover:bg-indigo-100 transition-colors"
                >
                  Configure Permissions
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Permission Edit Modal */}
      {isEditing && selectedRole && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50 p-4">
          <div className="bg-white rounded-xl max-w-2xl w-full p-6 space-y-4 shadow-xl">
            <h3 className="text-lg font-bold text-gray-900">
              Configure Permissions for {selectedRole.name}
            </h3>
            <p className="text-xs text-gray-500">{selectedRole.description}</p>

            <div className="space-y-4 max-h-96 overflow-y-auto pt-2 pr-2">
              {Object.entries(
                permissions.reduce((acc, p) => {
                  acc[p.module] = acc[p.module] || [];
                  acc[p.module].push(p);
                  return acc;
                }, {} as Record<string, Permission[]>)
              ).map(([moduleName, modulePerms]) => (
                <div key={moduleName} className="border border-gray-200 rounded-lg p-3">
                  <h4 className="text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
                    Module: {moduleName}
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {modulePerms.map((p) => (
                      <label
                        key={p.id}
                        className="flex items-start space-x-2 text-xs p-1.5 rounded hover:bg-gray-50 cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={selectedPermissionIds.includes(p.id)}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedPermissionIds([...selectedPermissionIds, p.id]);
                            } else {
                              setSelectedPermissionIds(selectedPermissionIds.filter((id) => id !== p.id));
                            }
                          }}
                          className="mt-0.5 h-3.5 w-3.5 text-indigo-600 focus:ring-indigo-500 border-gray-300 rounded"
                        />
                        <div>
                          <div className="font-semibold text-gray-900">{p.name}</div>
                          <div className="text-[11px] text-gray-500">{p.description}</div>
                        </div>
                      </label>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div className="flex justify-end space-x-3 pt-4 border-t border-gray-100">
              <button
                onClick={() => setIsEditing(false)}
                className="px-4 py-2 border border-gray-300 text-gray-700 text-sm font-medium rounded-lg hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={handleSavePermissions}
                className="px-4 py-2 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700"
              >
                Save Permissions
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminRoles;

import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { apiService, User } from '../services/api';
import { useAuth } from '../context/useAuth';
import { getAccessiblePortalsForUser, getPrimaryPortalForUser } from '../config/rolePortals';
import { PortalBreadcrumbs } from '../components/PortalBreadcrumbs';

function Profile() {
  const navigate = useNavigate();
  const { user: authUser, roles, refreshUser, logout } = useAuth();
  const primaryPortal = getPrimaryPortalForUser(roles, Boolean(authUser?.is_superuser));
  const accessiblePortals = getAccessiblePortalsForUser(roles, Boolean(authUser?.is_superuser));
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [editing, setEditing] = useState(false);
  const [fullName, setFullName] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [passwordLoading, setPasswordLoading] = useState(false);

  useEffect(() => {
    fetchUserProfile();
  }, []);

  const fetchUserProfile = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiService.getCurrentUser();
      setUser(data);
      setFullName(data.full_name || '');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load profile');
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateProfile = async () => {
    setError('');
    setStatusMessage('');
    try {
      const updated = await apiService.updateProfile(fullName);
      setUser(updated);
      setFullName(updated.full_name || '');
      await refreshUser();
      setEditing(false);
      setStatusMessage('Profile updated successfully.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update profile');
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setStatusMessage('');
    setPasswordLoading(true);
    try {
      const res = await apiService.changePassword(currentPassword, newPassword);
      setStatusMessage(res.message || 'Password updated successfully.');
      setCurrentPassword('');
      setNewPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update password');
    } finally {
      setPasswordLoading(false);
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/signin');
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-gray-500 text-sm">Loading...</div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="bg-gray-100 border border-gray-400 text-gray-900 px-4 py-2 rounded-lg text-sm">
          {error || 'Unable to load user profile'}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-3xl mx-auto px-4 py-8 space-y-6">
        <PortalBreadcrumbs
          items={[
            { label: primaryPortal.shortTitle, to: primaryPortal.portalPath },
            { label: 'Profile & Account', to: '/profile', current: true },
          ]}
        />
        {error && (
          <div className="bg-gray-100 border border-gray-400 text-gray-900 px-4 py-3 rounded-lg text-sm">
            {error}
          </div>
        )}
        {statusMessage && (
          <div className="bg-gray-100 border border-gray-300 text-gray-900 px-4 py-3 rounded-lg text-sm">
            {statusMessage}
          </div>
        )}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200">
          <div className="px-6 py-4 border-b border-gray-200">
            <div className="flex items-center space-x-4">
              <div className="w-12 h-12 bg-gray-200 rounded-full flex items-center justify-center">
                <svg className="w-6 h-6 text-gray-600" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M10 9a3 3 0 100-6 3 3 0 000 6zm-7 9a7 7 0 1114 0H3z" clipRule="evenodd" />
                </svg>
              </div>
              <div>
                <h1 className="text-lg font-semibold text-gray-900">{user.full_name || 'User'}</h1>
                <p className="text-sm text-gray-500">{user.email}</p>
              </div>
            </div>
          </div>

          <div className="px-6 py-4 space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-gray-500 mb-1">Email</label>
                <p className="text-sm text-gray-900">{user.email}</p>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-500 mb-1">Status</label>
                <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium border ${
                  user.is_active ? 'bg-gray-900 text-white border-gray-900' : 'bg-gray-100 text-gray-700 border-gray-300'
                }`}>
                  {user.is_active ? 'Active' : 'Inactive'}
                </span>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-500 mb-1">Full Name</label>
                {editing ? (
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full px-3 py-1.5 border border-gray-300 rounded text-sm focus:outline-none focus:ring-1 focus:ring-gray-400 focus:border-transparent"
                  />
                ) : (
                  <p className="text-sm text-gray-900">{user.full_name || 'Not set'}</p>
                )}
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-500 mb-1">Member Since</label>
                <p className="text-sm text-gray-900">{formatDate(user.created_at)}</p>
              </div>
            </div>

            <div className="pt-4 border-t border-gray-200">
              <h2 className="text-sm font-medium text-gray-900 mb-3">Account Information</h2>
              <div className="space-y-2">
                <div className="flex justify-between py-1">
                  <span className="text-xs text-gray-500">User ID</span>
                  <span className="text-xs text-gray-900">{user.id}</span>
                </div>
                <div className="flex justify-between items-center py-1 gap-4">
                  <span className="text-xs text-gray-500">Assigned Roles</span>
                  <div className="flex flex-wrap justify-end gap-1.5">
                    {user.roles.map((r) => (
                      <span
                        key={r.id}
                        className="px-2 py-0.5 rounded bg-gray-100 border border-gray-300 text-xs font-medium text-gray-900"
                      >
                        {r.name}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="flex justify-between items-center py-1 gap-4">
                  <span className="text-xs text-gray-500">Role Portals</span>
                  <div className="flex flex-wrap justify-end gap-2">
                    {accessiblePortals.map((portalItem) => (
                      <Link
                        key={portalItem.slug}
                        to={portalItem.portalPath}
                        className="text-xs font-semibold text-gray-900 hover:underline"
                      >
                        {portalItem.shortTitle} &rarr;
                      </Link>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-gray-200 flex justify-between items-center">
              <div className="space-x-2">
                {editing ? (
                  <>
                    <button
                      onClick={handleUpdateProfile}
                      className="px-4 py-1.5 bg-gray-900 text-white rounded text-sm hover:bg-gray-800 transition-colors"
                    >
                      Save
                    </button>
                    <button
                      onClick={() => {
                        setEditing(false);
                        setFullName(user.full_name || '');
                      }}
                      className="px-4 py-1.5 border border-gray-300 rounded text-sm hover:bg-gray-50 transition-colors"
                    >
                      Cancel
                    </button>
                  </>
                ) : (
                  <button
                    onClick={() => setEditing(true)}
                    className="px-4 py-1.5 bg-gray-900 text-white rounded text-sm hover:bg-gray-800 transition-colors"
                  >
                    Edit
                  </button>
                )}
              </div>
              <button
                onClick={handleLogout}
                className="px-4 py-1.5 text-gray-900 hover:underline text-sm font-medium transition-colors"
              >
                Logout
              </button>
            </div>
          </div>
        </div>

        <form onSubmit={handleChangePassword} className="bg-white rounded-lg shadow-sm border border-gray-200 px-6 py-5 space-y-4">
          <h2 className="text-sm font-semibold text-gray-900">Change Password</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="current_password" className="block text-xs font-medium text-gray-500 mb-1">
                Current Password
              </label>
              <input
                id="current_password"
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full px-3 py-1.5 border border-gray-300 rounded text-sm focus:outline-none focus:ring-1 focus:ring-gray-900 dark:focus:ring-white"
              />
            </div>
            <div>
              <label htmlFor="new_password" className="block text-xs font-medium text-gray-500 mb-1">
                New Password
              </label>
              <input
                id="new_password"
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full px-3 py-1.5 border border-gray-300 rounded text-sm focus:outline-none focus:ring-1 focus:ring-gray-900 dark:focus:ring-white"
              />
            </div>
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={passwordLoading}
              className="px-4 py-1.5 bg-gray-900 text-white rounded text-sm hover:bg-gray-800 transition-colors disabled:opacity-50"
            >
              {passwordLoading ? 'Updating...' : 'Update Password'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default Profile;

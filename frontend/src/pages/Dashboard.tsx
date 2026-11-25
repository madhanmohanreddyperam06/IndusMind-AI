import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const Dashboard: React.FC = () => {
  const { user, hasPermission, hasRole } = useAuth();
  const roleName = user?.roles?.[0]?.name || 'Viewer';

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-indigo-700 via-indigo-600 to-indigo-800 rounded-2xl p-6 text-white shadow-md flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">
            Welcome back, {user?.full_name || 'User'}
          </h1>
          <p className="text-indigo-100 text-sm mt-1">
            IndusMind AI Enterprise Platform — Role: <span className="font-semibold text-white underline">{roleName}</span>
          </p>
        </div>
        <div className="flex items-center space-x-3">
          {hasPermission('document.upload') && (
            <Link
              to="/documents?upload=true"
              className="px-4 py-2 bg-white text-indigo-700 rounded-lg text-xs font-bold shadow-sm hover:bg-indigo-50 transition-colors"
            >
              + Quick Upload
            </Link>
          )}
          {hasPermission('ai.chat') && (
            <Link
              to="/ai-copilot"
              className="px-4 py-2 bg-indigo-500 text-white rounded-lg text-xs font-bold shadow-sm hover:bg-indigo-400 transition-colors border border-indigo-400"
            >
              Ask AI Copilot
            </Link>
          )}
        </div>
      </div>

      {/* Role-Specific Composed Widgets */}
      {/* ------------------------------------------------------------- */}
      {/* SUPER ADMINISTRATOR DASHBOARD WIDGETS */}
      {/* ------------------------------------------------------------- */}
      {hasRole('Super Administrator') && (
        <div className="space-y-6">
          <h2 className="text-lg font-bold text-gray-900">System & Security Monitoring</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm space-y-1">
              <div className="text-xs font-medium text-gray-500 uppercase">System Health</div>
              <div className="text-2xl font-extrabold text-green-600">99.98%</div>
              <div className="text-xs text-gray-400">All microservices operational</div>
            </div>
            <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm space-y-1">
              <div className="text-xs font-medium text-gray-500 uppercase">Total Users</div>
              <div className="text-2xl font-extrabold text-gray-900">142</div>
              <div className="text-xs text-green-600">↑ 12 active today</div>
            </div>
            <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm space-y-1">
              <div className="text-xs font-medium text-gray-500 uppercase">Total Documents</div>
              <div className="text-2xl font-extrabold text-gray-900">1,248</div>
              <div className="text-xs text-gray-400">98% processed</div>
            </div>
            <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm space-y-1">
              <div className="text-xs font-medium text-gray-500 uppercase">Audit Events</div>
              <div className="text-2xl font-extrabold text-indigo-600">3,420</div>
              <div className="text-xs text-gray-400">0 security flags</div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm space-y-4">
              <h3 className="text-sm font-bold text-gray-900">Knowledge Statistics & AI Usage</h3>
              <div className="space-y-3 text-xs">
                <div className="flex justify-between p-2 bg-gray-50 rounded">
                  <span className="text-gray-600">Extracted Entities</span>
                  <span className="font-bold text-gray-900">24,580</span>
                </div>
                <div className="flex justify-between p-2 bg-gray-50 rounded">
                  <span className="text-gray-600">Extracted Relationships</span>
                  <span className="font-bold text-gray-900">68,200</span>
                </div>
                <div className="flex justify-between p-2 bg-gray-50 rounded">
                  <span className="text-gray-600">Knowledge Graph Nodes</span>
                  <span className="font-bold text-gray-900">18,900</span>
                </div>
                <div className="flex justify-between p-2 bg-gray-50 rounded">
                  <span className="text-gray-600">AI Tokens Processed</span>
                  <span className="font-bold text-indigo-600">1.4M / month</span>
                </div>
              </div>
            </div>

            <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm space-y-4">
              <h3 className="text-sm font-bold text-gray-900">Recent Security & Audit Events</h3>
              <div className="space-y-2 text-xs font-mono">
                <div className="p-2 border-l-2 border-green-500 bg-gray-50">
                  [SUCCESS] ROLE_ASSIGNED - Super Admin assigned Knowledge Manager role to User #4
                </div>
                <div className="p-2 border-l-2 border-blue-500 bg-gray-50">
                  [SUCCESS] LOGIN - User admin@indusmind.ai logged in
                </div>
                <div className="p-2 border-l-2 border-red-500 bg-gray-50">
                  [DENY] ACCESS_DENIED - Contributor attempted access to /admin/users
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* ADMINISTRATOR DASHBOARD WIDGETS */}
      {/* ------------------------------------------------------------- */}
      {hasRole('Administrator') && !hasRole('Super Administrator') && (
        <div className="space-y-6">
          <h2 className="text-lg font-bold text-gray-900">Operational Overview</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm space-y-1">
              <div className="text-xs font-medium text-gray-500 uppercase">System Overview</div>
              <div className="text-xl font-bold text-green-600">Healthy</div>
            </div>
            <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm space-y-1">
              <div className="text-xs font-medium text-gray-500 uppercase">Document Statistics</div>
              <div className="text-xl font-bold text-gray-900">1,248 Docs</div>
            </div>
            <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm space-y-1">
              <div className="text-xs font-medium text-gray-500 uppercase">User Accounts</div>
              <div className="text-xl font-bold text-gray-900">142 Users</div>
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* KNOWLEDGE MANAGER DASHBOARD WIDGETS */}
      {/* ------------------------------------------------------------- */}
      {hasRole('Knowledge Manager') && (
        <div className="space-y-6">
          <h2 className="text-lg font-bold text-gray-900">Knowledge Lifecycle & Graph Management</h2>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm space-y-1">
              <div className="text-xs font-medium text-gray-500 uppercase">Pending Extraction</div>
              <div className="text-2xl font-extrabold text-amber-600">14 Docs</div>
            </div>
            <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm space-y-1">
              <div className="text-xs font-medium text-gray-500 uppercase">Extracted Entities</div>
              <div className="text-2xl font-extrabold text-gray-900">24,580</div>
            </div>
            <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm space-y-1">
              <div className="text-xs font-medium text-gray-500 uppercase">Relationships</div>
              <div className="text-2xl font-extrabold text-gray-900">68,200</div>
            </div>
            <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm space-y-1">
              <div className="text-xs font-medium text-gray-500 uppercase">Avg Extraction Confidence</div>
              <div className="text-2xl font-extrabold text-green-600">94.2%</div>
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* ANALYST DASHBOARD WIDGETS */}
      {/* ------------------------------------------------------------- */}
      {hasRole('Analyst') && (
        <div className="space-y-6">
          <h2 className="text-lg font-bold text-gray-900">Industrial Analysis & Search Insights</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm space-y-1">
              <div className="text-xs font-medium text-gray-500 uppercase">Search Activity</div>
              <div className="text-2xl font-extrabold text-indigo-600">420 Queries</div>
            </div>
            <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm space-y-1">
              <div className="text-xs font-medium text-gray-500 uppercase">AI Copilot Insights</div>
              <div className="text-2xl font-extrabold text-gray-900">89 Reports</div>
            </div>
            <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm space-y-1">
              <div className="text-xs font-medium text-gray-500 uppercase">Exported Analytics</div>
              <div className="text-2xl font-extrabold text-gray-900">34 Files</div>
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* CONTRIBUTOR DASHBOARD WIDGETS */}
      {/* ------------------------------------------------------------- */}
      {hasRole('Contributor') && (
        <div className="space-y-6">
          <h2 className="text-lg font-bold text-gray-900">My Workspace & Documents</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm space-y-1">
              <div className="text-xs font-medium text-gray-500 uppercase">My Uploads</div>
              <div className="text-2xl font-extrabold text-indigo-600">18 Documents</div>
            </div>
            <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm space-y-1">
              <div className="text-xs font-medium text-gray-500 uppercase">Processing Status</div>
              <div className="text-2xl font-extrabold text-green-600">Completed</div>
            </div>
            <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm space-y-1">
              <div className="text-xs font-medium text-gray-500 uppercase">Quick Actions</div>
              <Link to="/documents?upload=true" className="text-xs font-bold text-indigo-600 hover:underline block pt-1">
                + Upload New Manual/Report →
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* VIEWER DASHBOARD WIDGETS */}
      {/* ------------------------------------------------------------- */}
      {hasRole('Viewer') && (
        <div className="space-y-6">
          <h2 className="text-lg font-bold text-gray-900">Knowledge Platform Read-Only Portal</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm space-y-2">
              <div className="text-xs font-medium text-gray-500 uppercase">Available Knowledge Base</div>
              <div className="text-2xl font-extrabold text-gray-900">1,248 Manuals & Reports</div>
              <p className="text-xs text-gray-500">Access permitted industrial documents and search graph entities.</p>
            </div>
            <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm space-y-2">
              <div className="text-xs font-medium text-gray-500 uppercase">AI Copilot Search</div>
              <div className="text-2xl font-extrabold text-indigo-600">Active</div>
              <p className="text-xs text-gray-500">Query intelligence database using natural language AI chat.</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Dashboard;

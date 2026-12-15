import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/useAuth';
import { apiService, AuditLog } from '../services/api';

const Dashboard: React.FC = () => {
  const { user, hasPermission, hasRole } = useAuth();
  const roleName = user?.roles?.[0]?.name || 'Viewer';
  const [analytics, setAnalytics] = useState<{
    categories: Record<string, number>;
    statuses: Record<string, number>;
    entities: number;
    relationships: number;
    answers: number;
    failed_answers: number;
  } | null>(null);
  const [healthy, setHealthy] = useState<boolean | null>(null);
  const [userCount, setUserCount] = useState<number | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [loadingStats, setLoadingStats] = useState(true);

  useEffect(() => {
    let active = true;
    const loadDashboard = async () => {
      setLoadingStats(true);
      const tasks: Promise<void>[] = [];

      if (hasPermission('analytics.view')) {
        tasks.push(
          apiService
            .getAnalytics()
            .then((data) => {
              if (active) setAnalytics(data);
            })
            .catch(() => {})
        );
      }

      if (hasPermission('system.health')) {
        tasks.push(
          apiService
            .getWorkspaceHealth()
            .then((data) => {
              if (active) setHealthy(data.healthy);
            })
            .catch(() => {
              if (active) setHealthy(false);
            })
        );
      }

      if (hasPermission('user.view')) {
        tasks.push(
          apiService
            .getUsers()
            .then((users) => {
              if (active) setUserCount(users.length);
            })
            .catch(() => {})
        );
      }

      if (hasPermission('audit.view')) {
        tasks.push(
          apiService
            .getAuditLogs()
            .then((logs) => {
              if (active) setAuditLogs(logs.slice(0, 5));
            })
            .catch(() => {})
        );
      }

      await Promise.all(tasks);
      if (active) setLoadingStats(false);
    };

    loadDashboard();
    return () => {
      active = false;
    };
  }, [hasPermission]);

  const totalDocs = analytics
    ? Object.values(analytics.statuses).reduce((sum, count) => sum + count, 0)
    : 0;
  const completedDocs = analytics ? (analytics.statuses.COMPLETED || 0) : 0;
  const pendingDocs = totalDocs - completedDocs;
  const processedPct = totalDocs > 0 ? Math.round((completedDocs / totalDocs) * 100) : 0;
  const answerSuccessRate =
    analytics && analytics.answers > 0
      ? Math.round(((analytics.answers - analytics.failed_answers) / analytics.answers) * 100)
      : 100;

  return (
    <div className="space-y-6">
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

      {hasRole('Super Administrator') && (
        <div className="space-y-6">
          <h2 className="text-lg font-bold text-gray-900">System & Security Monitoring</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm space-y-1">
              <div className="text-xs font-medium text-gray-500 uppercase">System Health</div>
              <div className={`text-2xl font-extrabold ${healthy === false ? 'text-red-600' : 'text-green-600'}`}>
                {healthy === null ? (loadingStats ? '...' : 'Active') : healthy ? 'Healthy' : 'Degraded'}
              </div>
              <div className="text-xs text-gray-400">Live platform status</div>
            </div>
            <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm space-y-1">
              <div className="text-xs font-medium text-gray-500 uppercase">Total Users</div>
              <div className="text-2xl font-extrabold text-gray-900">{userCount ?? '—'}</div>
              <div className="text-xs text-green-600">RBAC provisioned</div>
            </div>
            <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm space-y-1">
              <div className="text-xs font-medium text-gray-500 uppercase">Total Documents</div>
              <div className="text-2xl font-extrabold text-gray-900">{totalDocs}</div>
              <div className="text-xs text-gray-400">{processedPct}% processed</div>
            </div>
            <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm space-y-1">
              <div className="text-xs font-medium text-gray-500 uppercase">Audit Events</div>
              <div className="text-2xl font-extrabold text-indigo-600">{auditLogs.length}</div>
              <div className="text-xs text-gray-400">Recent tracked events</div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm space-y-4">
              <h3 className="text-sm font-bold text-gray-900">Knowledge Statistics & AI Usage</h3>
              <div className="space-y-3 text-xs">
                <div className="flex justify-between p-2 bg-gray-50 rounded">
                  <span className="text-gray-600">Extracted Entities</span>
                  <span className="font-bold text-gray-900">{analytics?.entities ?? 0}</span>
                </div>
                <div className="flex justify-between p-2 bg-gray-50 rounded">
                  <span className="text-gray-600">Extracted Relationships</span>
                  <span className="font-bold text-gray-900">{analytics?.relationships ?? 0}</span>
                </div>
                <div className="flex justify-between p-2 bg-gray-50 rounded">
                  <span className="text-gray-600">AI Copilot Answers</span>
                  <span className="font-bold text-gray-900">{analytics?.answers ?? 0}</span>
                </div>
                <div className="flex justify-between p-2 bg-gray-50 rounded">
                  <span className="text-gray-600">Answer Success Rate</span>
                  <span className="font-bold text-indigo-600">{answerSuccessRate}%</span>
                </div>
              </div>
            </div>

            <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm space-y-4">
              <h3 className="text-sm font-bold text-gray-900">Recent Security & Audit Events</h3>
              <div className="space-y-2 text-xs font-mono">
                {auditLogs.length === 0 ? (
                  <div className="p-2 bg-gray-50 text-gray-500 rounded">
                    {loadingStats ? 'Loading audit events...' : 'No recent audit events recorded yet.'}
                  </div>
                ) : (
                  auditLogs.map((log) => (
                    <div
                      key={log.id}
                      className={`p-2 border-l-2 bg-gray-50 ${
                        log.result === 'ALLOW' || log.result === 'SUCCESS'
                          ? 'border-green-500'
                          : log.result === 'DENY'
                          ? 'border-red-500'
                          : 'border-blue-500'
                      }`}
                    >
                      [{log.result}] {log.action} {log.permission ? `(${log.permission})` : ''}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {hasRole('Administrator') && !hasRole('Super Administrator') && (
        <div className="space-y-6">
          <h2 className="text-lg font-bold text-gray-900">Operational Overview</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm space-y-1">
              <div className="text-xs font-medium text-gray-500 uppercase">System Overview</div>
              <div className={`text-xl font-bold ${healthy === false ? 'text-red-600' : 'text-green-600'}`}>
                {healthy === false ? 'Degraded' : 'Healthy'}
              </div>
            </div>
            <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm space-y-1">
              <div className="text-xs font-medium text-gray-500 uppercase">Document Statistics</div>
              <div className="text-xl font-bold text-gray-900">{totalDocs} Docs</div>
            </div>
            <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm space-y-1">
              <div className="text-xs font-medium text-gray-500 uppercase">User Accounts</div>
              <div className="text-xl font-bold text-gray-900">{userCount ?? '—'} Users</div>
            </div>
          </div>
        </div>
      )}

      {hasRole('Knowledge Manager') && (
        <div className="space-y-6">
          <h2 className="text-lg font-bold text-gray-900">Knowledge Lifecycle & Graph Management</h2>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm space-y-1">
              <div className="text-xs font-medium text-gray-500 uppercase">Pending Extraction</div>
              <div className="text-2xl font-extrabold text-amber-600">{pendingDocs} Docs</div>
            </div>
            <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm space-y-1">
              <div className="text-xs font-medium text-gray-500 uppercase">Extracted Entities</div>
              <div className="text-2xl font-extrabold text-gray-900">{analytics?.entities ?? 0}</div>
            </div>
            <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm space-y-1">
              <div className="text-xs font-medium text-gray-500 uppercase">Relationships</div>
              <div className="text-2xl font-extrabold text-gray-900">{analytics?.relationships ?? 0}</div>
            </div>
            <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm space-y-1">
              <div className="text-xs font-medium text-gray-500 uppercase">Completed Rate</div>
              <div className="text-2xl font-extrabold text-green-600">{processedPct}%</div>
            </div>
          </div>
        </div>
      )}

      {hasRole('Analyst') && (
        <div className="space-y-6">
          <h2 className="text-lg font-bold text-gray-900">Industrial Analysis & Search Insights</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm space-y-1">
              <div className="text-xs font-medium text-gray-500 uppercase">Indexed Documents</div>
              <div className="text-2xl font-extrabold text-indigo-600">{completedDocs} Docs</div>
            </div>
            <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm space-y-1">
              <div className="text-xs font-medium text-gray-500 uppercase">AI Copilot Answers</div>
              <div className="text-2xl font-extrabold text-gray-900">{analytics?.answers ?? 0}</div>
            </div>
            <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm space-y-1">
              <div className="text-xs font-medium text-gray-500 uppercase">Knowledge Entities</div>
              <div className="text-2xl font-extrabold text-gray-900">{analytics?.entities ?? 0}</div>
            </div>
          </div>
        </div>
      )}

      {hasRole('Contributor') && (
        <div className="space-y-6">
          <h2 className="text-lg font-bold text-gray-900">My Workspace & Documents</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm space-y-1">
              <div className="text-xs font-medium text-gray-500 uppercase">Workspace Documents</div>
              <div className="text-2xl font-extrabold text-indigo-600">{totalDocs} Documents</div>
            </div>
            <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm space-y-1">
              <div className="text-xs font-medium text-gray-500 uppercase">Processed Ready</div>
              <div className="text-2xl font-extrabold text-green-600">{completedDocs} Completed</div>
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

      {hasRole('Viewer') && (
        <div className="space-y-6">
          <h2 className="text-lg font-bold text-gray-900">Knowledge Platform Read-Only Portal</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm space-y-2">
              <div className="text-xs font-medium text-gray-500 uppercase">Available Knowledge Base</div>
              <div className="text-2xl font-extrabold text-gray-900">{totalDocs} Manuals & Reports</div>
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

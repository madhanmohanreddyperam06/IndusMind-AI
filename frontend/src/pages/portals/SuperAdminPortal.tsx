import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Activity, ArrowRight, Database, GitBranch, RefreshCw, ShieldCheck, Sliders } from 'lucide-react';
import { PortalShell } from '../../components/PortalShell';
import { getPortalBySlug } from '../../config/rolePortals';
import { apiService, PortalDescriptor, PortalSummaryResponse } from '../../services/api';

const SuperAdminPortal: React.FC = () => {
  const portal = getPortalBySlug('super-admin')!;
  const [summary, setSummary] = useState<PortalSummaryResponse | null>(null);
  const [portals, setPortals] = useState<PortalDescriptor[]>([]);
  const [serviceHealth, setServiceHealth] = useState<{
    database: string;
    rag: string;
    embeddings: string;
    graph: string;
  }>({
    database: 'checking',
    rag: 'checking',
    embeddings: 'checking',
    graph: 'checking',
  });
  const [syncNotice, setSyncNotice] = useState('');
  const [syncing, setSyncing] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [summaryRes, portalsRes] = await Promise.all([
        apiService.getPortalSummary(),
        apiService.getPortals(),
      ]);
      setSummary(summaryRes);
      setPortals(portalsRes.portals);

      const [dbRes, ragRes, embRes, graphRes] = await Promise.allSettled([
        apiService.getWorkspaceHealth(),
        apiService.getRagHealth(),
        apiService.getEmbeddingsHealth(),
        apiService.getGraphHealth(),
      ]);

      setServiceHealth({
        database: dbRes.status === 'fulfilled' && dbRes.value.healthy ? 'Healthy' : 'Degraded',
        rag: ragRes.status === 'fulfilled' ? ragRes.value.status || 'Active' : 'Unavailable',
        embeddings: embRes.status === 'fulfilled' ? 'Ready' : 'Offline / Lazy',
        graph:
          graphRes.status === 'fulfilled'
            ? String((graphRes.value as { status?: string }).status || 'Connected')
            : 'Unavailable',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleGlobalSync = async () => {
    setSyncing(true);
    setSyncNotice('');
    try {
      await apiService.syncGraphAll();
      setSyncNotice('Global Neo4j knowledge graph synchronization finished.');
      await loadData();
    } catch (err) {
      setSyncNotice(err instanceof Error ? `Neo4j sync note: ${err.message}` : 'Graph sync could not complete');
    } finally {
      setSyncing(false);
    }
  };

  const docs = summary?.documents;
  const knowledge = summary?.knowledge;
  const admin = summary?.administration;

  return (
    <PortalShell portal={portal} headerBadge={`${admin?.permission_count ?? 42} System Permissions`}>
      {syncNotice && (
        <div className="rounded-xl border border-gray-300 bg-gray-100 px-4 py-3 text-xs font-medium text-gray-900">
          {syncNotice}
        </div>
      )}

      <section aria-label="Platform authority KPIs" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-1 shadow-sm">
          <div className="text-xs font-medium text-gray-500 uppercase">Provisioned Accounts</div>
          <div className="text-2xl font-semibold text-gray-900">{admin?.users?.total ?? '—'}</div>
          <div className="text-xs text-gray-500">
            {admin?.users?.active ?? 0} active &middot; {admin?.users?.disabled ?? 0} disabled
          </div>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-1 shadow-sm">
          <div className="text-xs font-medium text-gray-500 uppercase">Enterprise Corpus</div>
          <div className="text-2xl font-semibold text-gray-900">{docs?.total ?? 0} Docs</div>
          <div className="text-xs text-gray-500">
            {docs?.completed ?? 0} processed &middot; {knowledge?.entities ?? 0} entities
          </div>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-1 shadow-sm">
          <div className="text-xs font-medium text-gray-500 uppercase">RBAC Authority</div>
          <div className="text-2xl font-semibold text-gray-900">
            {portals.length || 6} Roles / {admin?.permission_count ?? 42} Perms
          </div>
          <div className="text-xs text-gray-500">Zero-trust policy enforced</div>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-1 shadow-sm">
          <div className="text-xs font-medium text-gray-500 uppercase">Denied / Failure Alerts</div>
          <div className="text-2xl font-semibold text-gray-900">{admin?.denied_audit_count ?? 0}</div>
          <div className="text-xs text-gray-500">Authorization audit trail</div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <section className="bg-white rounded-xl border border-gray-200 p-6 space-y-4 shadow-sm">
          <div className="flex items-center justify-between border-b border-gray-200 pb-3">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-gray-900" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-gray-900">Infrastructure Readiness</h2>
            </div>
            <button
              type="button"
              onClick={loadData}
              disabled={loading}
              aria-label="Refresh platform diagnostics"
              className="rounded-lg border border-gray-200 p-1.5 text-gray-600 hover:bg-gray-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            </button>
          </div>

          <dl className="space-y-2.5 text-xs">
            <div className="flex items-center justify-between rounded-lg bg-gray-50 px-3 py-2 border border-gray-100">
              <dt className="flex items-center gap-2 text-gray-600">
                <Database className="h-3.5 w-3.5" aria-hidden="true" />
                MySQL Relational Store
              </dt>
              <dd className="font-semibold text-gray-900">{serviceHealth.database}</dd>
            </div>
            <div className="flex items-center justify-between rounded-lg bg-gray-50 px-3 py-2 border border-gray-100">
              <dt className="text-gray-600">RAG Copilot Runtime</dt>
              <dd className="font-semibold text-gray-900">{serviceHealth.rag}</dd>
            </div>
            <div className="flex items-center justify-between rounded-lg bg-gray-50 px-3 py-2 border border-gray-100">
              <dt className="text-gray-600">Qdrant Vector Engine</dt>
              <dd className="font-semibold text-gray-900">{serviceHealth.embeddings}</dd>
            </div>
            <div className="flex items-center justify-between rounded-lg bg-gray-50 px-3 py-2 border border-gray-100">
              <dt className="text-gray-600">Neo4j Knowledge Graph</dt>
              <dd className="font-semibold text-gray-900">{serviceHealth.graph}</dd>
            </div>
          </dl>

          <div className="flex flex-wrap gap-2 pt-2">
            <button
              type="button"
              onClick={handleGlobalSync}
              disabled={syncing}
              className="inline-flex items-center gap-1.5 rounded-lg bg-gray-900 px-3 py-2 text-xs font-semibold text-white hover:bg-gray-800 disabled:opacity-50"
            >
              <GitBranch className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{syncing ? 'Syncing Graph...' : 'Sync Neo4j Graph'}</span>
            </button>
            <Link
              to="/settings"
              className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 px-3 py-2 text-xs font-semibold text-gray-800 hover:bg-gray-50"
            >
              <Sliders className="h-3.5 w-3.5" aria-hidden="true" />
              <span>LLM Settings</span>
            </Link>
          </div>
        </section>

        <section className="lg:col-span-2 bg-white rounded-xl border border-gray-200 p-6 space-y-4 shadow-sm">
          <div className="flex items-center justify-between border-b border-gray-200 pb-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-gray-900" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-gray-900">All Role Portals &amp; Live Allocations</h2>
            </div>
            <Link to="/admin/roles" className="text-xs font-semibold text-gray-900 hover:underline">
              Configure Permissions &rarr;
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {portals.map((item) => (
              <div
                key={item.slug}
                className="rounded-xl border border-gray-200 bg-gray-50 p-4 flex flex-col justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-gray-900">
                      {item.code} &middot; {item.role_name}
                    </span>
                    <span className="text-[11px] font-medium text-gray-500">
                      {item.user_count} {item.user_count === 1 ? 'user' : 'users'}
                    </span>
                  </div>
                  <p className="text-xs text-gray-600 line-clamp-2">{item.portal_title}</p>
                </div>

                <div className="flex items-center justify-between border-t border-gray-200 pt-2.5 text-xs">
                  <span className="text-gray-500">{item.permission_count} permissions</span>
                  <Link
                    to={item.portal_path}
                    className="inline-flex items-center gap-1 font-semibold text-gray-900 hover:underline"
                  >
                    <span>Open Portal</span>
                    <ArrowRight className="h-3 w-3" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      <section className="bg-white rounded-xl border border-gray-200 p-6 space-y-4 shadow-sm">
        <div className="flex items-center justify-between border-b border-gray-200 pb-3">
          <h2 className="text-sm font-semibold text-gray-900">Latest Authorization Audit Events</h2>
          <Link to="/admin/audit-logs" className="text-xs font-semibold text-gray-900 hover:underline">
            View Full Audit Stream &rarr;
          </Link>
        </div>

        <div className="space-y-2">
          {(admin?.recent_audit_logs ?? []).length === 0 ? (
            <p className="text-xs text-gray-500 py-2">No audit events recorded yet.</p>
          ) : (
            admin?.recent_audit_logs?.map((log) => (
              <div
                key={log.id}
                className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-xs"
              >
                <div className="flex items-center gap-2">
                  <span
                    className={`px-2 py-0.5 rounded text-[11px] font-semibold border ${
                      log.result === 'ALLOW' || log.result === 'SUCCESS'
                        ? 'bg-gray-900 text-white border-gray-900'
                        : 'bg-white text-gray-900 border-gray-400'
                    }`}
                  >
                    {log.result}
                  </span>
                  <span className="font-semibold text-gray-900">{log.action}</span>
                  {log.permission && <code className="text-gray-600">({log.permission})</code>}
                </div>
                <span className="text-gray-500 truncate">{log.reason || 'Recorded event'}</span>
              </div>
            ))
          )}
        </div>
      </section>
    </PortalShell>
  );
};

export default SuperAdminPortal;

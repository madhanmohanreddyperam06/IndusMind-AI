import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Play, RefreshCw, UserPlus, Users } from 'lucide-react';
import { NativeDialog } from '../../components/NativeDialog';
import { PortalShell } from '../../components/PortalShell';
import { getPortalBySlug } from '../../config/rolePortals';
import { apiService, PortalSummaryResponse, Role } from '../../services/api';
import { Document, documentApiService } from '../../services/documentApi';

const AdminPortal: React.FC = () => {
  const portal = getPortalBySlug('admin')!;
  const [summary, setSummary] = useState<PortalSummaryResponse | null>(null);
  const [pendingDocs, setPendingDocs] = useState<Document[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [loading, setLoading] = useState(true);
  const [processingAll, setProcessingAll] = useState(false);
  const [preparingDocId, setPreparingDocId] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const [showCreateUser, setShowCreateUser] = useState(false);
  const [creatingUser, setCreatingUser] = useState(false);
  const [newUser, setNewUser] = useState({
    full_name: '',
    email: '',
    password: '',
    role_name: 'Contributor',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [summaryRes, docsRes, rolesRes] = await Promise.all([
        apiService.getPortalSummary(),
        documentApiService.listDocuments(1, 20),
        apiService.getRoles(),
      ]);
      setSummary(summaryRes);
      setPendingDocs(docsRes.documents.filter((doc) => doc.processing_status !== 'COMPLETED'));
      setRoles(rolesRes.filter((role) => role.name !== 'Super Administrator'));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load operations workspace');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleBulkProcess = async () => {
    setProcessingAll(true);
    setNotice('');
    setError('');
    try {
      await apiService.processAllDocuments(false);
      setNotice('Bulk document processing started / completed for uploaded queue.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Bulk processing failed');
    } finally {
      setProcessingAll(false);
    }
  };

  const handlePrepareSingle = async (documentId: string) => {
    setPreparingDocId(documentId);
    setNotice('');
    setError('');
    try {
      const res = await apiService.prepareDocument(documentId, false);
      setNotice(`Prepared document (${res.vectors ?? 0} chunks indexed).`);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to prepare document');
    } finally {
      setPreparingDocId(null);
    }
  };

  const handleProvisionUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingUser(true);
    setError('');
    setNotice('');
    try {
      const created = await apiService.createUser(newUser);
      setNotice(`Provisioned account for ${created.email} (${newUser.role_name}).`);
      setNewUser({ full_name: '', email: '', password: '', role_name: 'Contributor' });
      setShowCreateUser(false);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to provision user');
    } finally {
      setCreatingUser(false);
    }
  };

  const docs = summary?.documents;
  const admin = summary?.administration;

  return (
    <PortalShell portal={portal} headerBadge={admin?.db_healthy ? 'DB Healthy' : 'Monitoring'}>
      {error && (
        <div className="rounded-xl border border-gray-400 bg-gray-100 px-4 py-3 text-xs text-gray-900">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-xl border border-gray-300 bg-gray-100 px-4 py-3 text-xs font-medium text-gray-900">
          {notice}
        </div>
      )}

      <section aria-label="Operational metrics" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-1 shadow-sm">
          <div className="text-xs font-medium text-gray-500 uppercase">Workspace Users</div>
          <div className="text-2xl font-semibold text-gray-900">{admin?.users?.total ?? '—'}</div>
          <div className="text-xs text-gray-500">
            {admin?.users?.active ?? 0} active &middot; {admin?.users?.disabled ?? 0} disabled
          </div>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-1 shadow-sm">
          <div className="text-xs font-medium text-gray-500 uppercase">Total Corpus</div>
          <div className="text-2xl font-semibold text-gray-900">{docs?.total ?? 0} Docs</div>
          <div className="text-xs text-gray-500">{docs?.completed ?? 0} AI-ready</div>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-1 shadow-sm">
          <div className="text-xs font-medium text-gray-500 uppercase">Ingestion Queue</div>
          <div className="text-2xl font-semibold text-gray-900">{pendingDocs.length}</div>
          <div className="text-xs text-gray-500">{docs?.failed ?? 0} failed needing triage</div>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-1 shadow-sm">
          <div className="text-xs font-medium text-gray-500 uppercase">Audit Denials / Failures</div>
          <div className="text-2xl font-semibold text-gray-900">{admin?.denied_audit_count ?? 0}</div>
          <div className="text-xs text-gray-500">Review in Security Logs</div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <section className="lg:col-span-2 bg-white rounded-xl border border-gray-200 p-6 space-y-4 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-gray-200 pb-3">
            <div>
              <h2 className="text-sm font-semibold text-gray-900">Unprocessed &amp; Failed Document Queue</h2>
              <p className="text-xs text-gray-500">
                Prepare newly uploaded Contributor manuals or bulk-run document text extraction.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleBulkProcess}
                disabled={processingAll || pendingDocs.length === 0}
                className="inline-flex items-center gap-1.5 rounded-lg bg-gray-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-gray-800 disabled:opacity-50"
              >
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{processingAll ? 'Processing...' : 'Process All Queue'}</span>
              </button>
              <button
                type="button"
                onClick={loadData}
                disabled={loading}
                aria-label="Refresh queue"
                className="rounded-lg border border-gray-300 p-1.5 text-gray-700 hover:bg-gray-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
              </button>
            </div>
          </div>

          {pendingDocs.length === 0 ? (
            <div className="rounded-xl border border-gray-200 bg-gray-50 p-6 text-center text-xs text-gray-600">
              All active documents have completed ingestion.
            </div>
          ) : (
            <div tabIndex={0} role="region" aria-label="Pending document ingestion queue" className="portal-table-region rounded-lg border border-gray-200">
              <table className="min-w-full divide-y divide-gray-200 text-xs">
                <thead className="bg-gray-50">
                  <tr>
                    <th scope="col" className="px-4 py-2.5 text-left font-semibold text-gray-600 uppercase">Document</th>
                    <th scope="col" className="px-4 py-2.5 text-left font-semibold text-gray-600 uppercase">Status</th>
                    <th scope="col" className="px-4 py-2.5 text-right font-semibold text-gray-600 uppercase">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 bg-white">
                  {pendingDocs.slice(0, 6).map((doc) => (
                    <tr key={doc.id} className="hover:bg-gray-50">
                      <td className="px-4 py-3 font-medium text-gray-900">
                        <Link to={`/documents/${doc.id}`} className="hover:underline">
                          {doc.document_name}
                        </Link>
                      </td>
                      <td className="px-4 py-3">
                        <span className="px-2 py-0.5 rounded-full border border-gray-300 bg-gray-100 font-semibold text-gray-900">
                          {doc.processing_status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => handlePrepareSingle(doc.id)}
                          disabled={preparingDocId === doc.id}
                          className="rounded-md bg-gray-900 px-2.5 py-1 text-xs font-semibold text-white hover:bg-gray-800 disabled:opacity-50"
                        >
                          {preparingDocId === doc.id ? 'Preparing...' : 'Prepare AI'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="bg-white rounded-xl border border-gray-200 p-6 space-y-4 shadow-sm">
          <div className="flex items-center justify-between border-b border-gray-200 pb-3">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-gray-900" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-gray-900">User Provisioning</h2>
            </div>
            <button
              type="button"
              onClick={() => setShowCreateUser(true)}
              className="inline-flex items-center gap-1 rounded-lg bg-gray-900 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-gray-800"
            >
              <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Add User</span>
            </button>
          </div>

          <div className="space-y-2 text-xs">
            {(admin?.roles ?? []).map((roleItem) => (
              <div
                key={roleItem.id}
                className="flex items-center justify-between rounded-lg border border-gray-200 bg-gray-50 px-3 py-2"
              >
                <span className="font-medium text-gray-900">{roleItem.name}</span>
                <span className="text-gray-600">{roleItem.user_count} assigned</span>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-2 pt-2">
            <Link
              to="/admin/users"
              className="rounded-lg border border-gray-300 px-3 py-1.5 text-xs font-semibold text-gray-900 hover:bg-gray-50"
            >
              Full Directory
            </Link>
            <Link
              to="/admin/audit-logs"
              className="rounded-lg border border-gray-300 px-3 py-1.5 text-xs font-semibold text-gray-900 hover:bg-gray-50"
            >
              Audit Logs
            </Link>
          </div>
        </section>
      </div>

      <NativeDialog
        open={showCreateUser}
        title="Provision Operational Account"
        subtitle="Create a user and assign an operational or read-only workspace role."
        onClose={() => setShowCreateUser(false)}
      >
        <form onSubmit={handleProvisionUser} className="space-y-4">
          <div>
            <label htmlFor="admin-create-name" className="block text-xs font-medium text-gray-700 mb-1">
              Full Name
            </label>
            <input
              id="admin-create-name"
              type="text"
              required
              autoFocus
              value={newUser.full_name}
              onChange={(e) => setNewUser({ ...newUser, full_name: e.target.value })}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
              placeholder="Alex Rivera"
            />
          </div>
          <div>
            <label htmlFor="admin-create-email" className="block text-xs font-medium text-gray-700 mb-1">
              Work Email
            </label>
            <input
              id="admin-create-email"
              type="email"
              required
              value={newUser.email}
              onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
              placeholder="engineer@plant.local"
            />
          </div>
          <div>
            <label htmlFor="admin-create-role" className="block text-xs font-medium text-gray-700 mb-1">
              Assigned Role
            </label>
            <select
              id="admin-create-role"
              value={newUser.role_name}
              onChange={(e) => setNewUser({ ...newUser, role_name: e.target.value })}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
            >
              {(roles.length > 0
                ? roles.map((role) => role.name)
                : ['Administrator', 'Knowledge Manager', 'Analyst', 'Contributor', 'Viewer']
              ).map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="admin-create-password" className="block text-xs font-medium text-gray-700 mb-1">
              Initial Password (minimum 8 chars)
            </label>
            <input
              id="admin-create-password"
              type="password"
              required
              minLength={8}
              value={newUser.password}
              onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-gray-200">
            <button
              type="button"
              onClick={() => setShowCreateUser(false)}
              className="rounded-lg border border-gray-300 px-4 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={creatingUser}
              className="rounded-lg bg-gray-900 px-4 py-2 text-xs font-semibold text-white hover:bg-gray-800 disabled:opacity-50"
            >
              {creatingUser ? 'Provisioning...' : 'Provision User'}
            </button>
          </div>
        </form>
      </NativeDialog>
    </PortalShell>
  );
};

export default AdminPortal;

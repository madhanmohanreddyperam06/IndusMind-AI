import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Edit3, GitBranch, RefreshCw, Sparkles, Trash2 } from 'lucide-react';
import { NativeDialog } from '../components/NativeDialog';
import { PortalBreadcrumbs } from '../components/PortalBreadcrumbs';
import { useAuth } from '../context/useAuth';
import {
  apiService,
  CurationEntityItem,
  CurationQueueDocument,
} from '../services/api';
import { getPrimaryPortalForUser } from '../config/rolePortals';

const ENTITY_TYPES = [
  'equipment',
  'component',
  'failure',
  'cause',
  'maintenance_activity',
  'inspection',
  'work_order',
  'standard',
  'regulation',
  'risk',
  'safety',
  'quality',
  'location',
  'vendor',
  'person',
];

const KnowledgeCuration: React.FC = () => {
  const { roles, user, hasPermission } = useAuth();
  const primaryPortal = getPrimaryPortalForUser(roles, Boolean(user?.is_superuser));

  const canRunExtraction = hasPermission('extraction.run');
  const canEditExtraction = hasPermission('extraction.edit');
  const canApproveExtraction = hasPermission('extraction.approve');
  const canSyncGraph = hasPermission('graph.sync');

  const [activeTab, setActiveTab] = useState<'entities' | 'documents'>('entities');
  const [onlyNeedsReview, setOnlyNeedsReview] = useState(false);
  const [docFilter, setDocFilter] = useState('');
  const [documents, setDocuments] = useState<CurationQueueDocument[]>([]);
  const [entities, setEntities] = useState<CurationEntityItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const [editingEntity, setEditingEntity] = useState<CurationEntityItem | null>(null);
  const [editForm, setEditForm] = useState({ name: '', entity_type: '', confidence_score: 0.85 });

  const loadQueue = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiService.getCurationQueue({
        document_id: docFilter || undefined,
        only_needs_review: onlyNeedsReview,
        limit: 80,
      });
      setDocuments(data.documents);
      setEntities(data.entities);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load curation queue');
    } finally {
      setLoading(false);
    }
  }, [docFilter, onlyNeedsReview]);

  useEffect(() => {
    loadQueue();
  }, [loadQueue]);

  const handleOpenEdit = (item: CurationEntityItem) => {
    setEditingEntity(item);
    setEditForm({
      name: item.name,
      entity_type: item.entity_type,
      confidence_score: item.confidence_score,
    });
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEntity) return;
    setBusyId(editingEntity.entity_id);
    setNotice('');
    setError('');
    try {
      const updated = await apiService.updateCuratedEntity(editingEntity.entity_id, editForm);
      setNotice(`Updated entity "${updated.name}".`);
      setEditingEntity(null);
      await loadQueue();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update entity');
    } finally {
      setBusyId(null);
    }
  };

  const handleApprove = async (entityId: string) => {
    setBusyId(entityId);
    setNotice('');
    setError('');
    try {
      const approved = await apiService.approveCuratedEntity(entityId);
      setNotice(`Approved "${approved.name}".`);
      await loadQueue();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to approve entity');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (entityId: string, name: string) => {
    setBusyId(entityId);
    setNotice('');
    setError('');
    try {
      await apiService.deleteCuratedEntity(entityId);
      setNotice(`Removed noisy entity "${name}".`);
      await loadQueue();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to remove entity');
    } finally {
      setBusyId(null);
    }
  };

  const handleRunPipeline = async (documentId: string) => {
    setBusyId(documentId);
    setNotice('');
    setError('');
    try {
      const res = await apiService.prepareDocument(documentId, false);
      setNotice(
        `AI extraction pipeline finished (${res.vectors ?? 0} vectors indexed${
          res.warnings.length ? `; ${res.warnings.join(', ')}` : ''
        }).`
      );
      await loadQueue();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Extraction pipeline failed');
    } finally {
      setBusyId(null);
    }
  };

  const handleGlobalSync = async () => {
    setBusyId('sync-all');
    setNotice('');
    setError('');
    try {
      await apiService.syncGraphAll();
      setNotice('Curated entities synchronized to Neo4j topology.');
    } catch (err) {
      setNotice(err instanceof Error ? `Neo4j sync note: ${err.message}` : 'Neo4j sync unavailable');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <PortalBreadcrumbs
        items={[
          { label: primaryPortal.shortTitle, to: primaryPortal.portalPath },
          { label: 'Knowledge Curation Workbench', to: '/knowledge-curation', current: true },
        ]}
      />

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900 tracking-tight">
            Knowledge Extraction &amp; Curation Workbench
          </h1>
          <p className="text-sm text-gray-600 mt-1">
            Inspect extracted industrial entities, refine low-confidence labels, and synchronize validated graph facts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canSyncGraph && (
            <button
              type="button"
              onClick={handleGlobalSync}
              disabled={busyId === 'sync-all'}
              className="inline-flex items-center gap-1.5 rounded-lg bg-gray-900 px-3 py-2 text-xs font-semibold text-white hover:bg-gray-800 disabled:opacity-50"
            >
              <GitBranch className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{busyId === 'sync-all' ? 'Syncing...' : 'Sync Neo4j'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={loadQueue}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>Refresh</span>
          </button>
        </div>
      </div>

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

      <div className="border-b border-gray-200 flex flex-wrap items-center justify-between gap-3">
        <div role="tablist" aria-label="Curation workbench views" className="flex items-center gap-4">
          <button
            type="button"
            role="tab"
            id="tab-entities"
            aria-selected={activeTab === 'entities'}
            onClick={() => setActiveTab('entities')}
            className={`portal-tab py-3 px-1 text-sm font-semibold transition-colors ${
              activeTab === 'entities' ? 'text-gray-900' : 'text-gray-500 hover:text-gray-800'
            }`}
          >
            Entity Validation ({entities.length})
          </button>
          <button
            type="button"
            role="tab"
            id="tab-documents"
            aria-selected={activeTab === 'documents'}
            onClick={() => setActiveTab('documents')}
            className={`portal-tab py-3 px-1 text-sm font-semibold transition-colors ${
              activeTab === 'documents' ? 'text-gray-900' : 'text-gray-500 hover:text-gray-800'
            }`}
          >
            Document Extraction Readiness ({documents.length})
          </button>
        </div>

        {activeTab === 'entities' && (
          <div className="flex flex-wrap items-center gap-3 pb-2 sm:pb-0">
            <select
              aria-label="Filter by source document"
              value={docFilter}
              onChange={(e) => setDocFilter(e.target.value)}
              className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs"
            >
              <option value="">All Documents</option>
              {documents.map((doc) => (
                <option key={doc.document_id} value={doc.document_id}>
                  {doc.document_name}
                </option>
              ))}
            </select>
            <label className="inline-flex items-center gap-2 text-xs text-gray-700 cursor-pointer">
              <input
                type="checkbox"
                checked={onlyNeedsReview}
                onChange={(e) => setOnlyNeedsReview(e.target.checked)}
                className="rounded border-gray-300 accent-black dark:accent-white"
              />
              <span>Needs review only</span>
            </label>
          </div>
        )}
      </div>

      <section
        role="tabpanel"
        aria-labelledby="tab-entities"
        hidden={activeTab !== 'entities'}
        className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden"
      >
        {loading ? (
          <div className="p-8 text-center text-xs text-gray-500">Loading entities...</div>
        ) : entities.length === 0 ? (
          <div className="p-8 text-center text-xs text-gray-500">
            No entities match the current curation filter.
          </div>
        ) : (
          <div tabIndex={0} role="region" aria-label="Extracted entities curation table" className="portal-table-region">
            <table className="min-w-full divide-y divide-gray-200 text-xs">
              <thead className="bg-gray-50">
                <tr>
                  <th scope="col" className="px-5 py-3 text-left font-semibold text-gray-600 uppercase">Entity</th>
                  <th scope="col" className="px-5 py-3 text-left font-semibold text-gray-600 uppercase">Type</th>
                  <th scope="col" className="px-5 py-3 text-left font-semibold text-gray-600 uppercase">Document</th>
                  <th scope="col" className="px-5 py-3 text-left font-semibold text-gray-600 uppercase">Confidence</th>
                  <th scope="col" className="px-5 py-3 text-left font-semibold text-gray-600 uppercase">Status</th>
                  <th scope="col" className="px-5 py-3 text-right font-semibold text-gray-600 uppercase">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 bg-white">
                {entities.map((item) => (
                  <tr key={item.entity_id} className="hover:bg-gray-50">
                    <td className="px-5 py-3 font-medium text-gray-900">{item.name}</td>
                    <td className="px-5 py-3">
                      <span className="rounded-full border border-gray-300 bg-gray-100 px-2 py-0.5 font-semibold text-gray-900">
                        {item.entity_type.replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="px-5 py-3">
                      <Link to={`/documents/${item.document_id}`} className="text-gray-800 hover:underline">
                        {item.document_name}
                      </Link>
                    </td>
                    <td className="px-5 py-3 font-semibold text-gray-900">
                      {Math.round(item.confidence_score * 100)}%
                    </td>
                    <td className="px-5 py-3">
                      {item.approved ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-gray-900">
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Verified
                        </span>
                      ) : (
                        <span className="text-gray-500">Unverified</span>
                      )}
                    </td>
                    <td className="px-5 py-3 text-right space-x-2">
                      {canEditExtraction && (
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(item)}
                          aria-label={`Edit ${item.name}`}
                          className="inline-flex items-center gap-1 rounded border border-gray-300 px-2 py-1 font-medium text-gray-800 hover:bg-gray-100"
                        >
                          <Edit3 className="h-3 w-3" aria-hidden="true" />
                          <span>Edit</span>
                        </button>
                      )}
                      {canApproveExtraction && !item.approved && (
                        <button
                          type="button"
                          onClick={() => handleApprove(item.entity_id)}
                          disabled={busyId === item.entity_id}
                          className="rounded bg-gray-900 px-2.5 py-1 font-semibold text-white hover:bg-gray-800 disabled:opacity-50"
                        >
                          Approve
                        </button>
                      )}
                      {canEditExtraction && (
                        <button
                          type="button"
                          onClick={() => handleDelete(item.entity_id, item.name)}
                          disabled={busyId === item.entity_id}
                          aria-label={`Remove ${item.name}`}
                          className="inline-flex items-center rounded border border-gray-300 p-1 text-gray-600 hover:bg-gray-100 hover:text-gray-900"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section
        role="tabpanel"
        aria-labelledby="tab-documents"
        hidden={activeTab !== 'documents'}
        className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden"
      >
        <div tabIndex={0} role="region" aria-label="Document extraction queue" className="portal-table-region">
          <table className="min-w-full divide-y divide-gray-200 text-xs">
            <thead className="bg-gray-50">
              <tr>
                <th scope="col" className="px-5 py-3 text-left font-semibold text-gray-600 uppercase">Document</th>
                <th scope="col" className="px-5 py-3 text-left font-semibold text-gray-600 uppercase">Status</th>
                <th scope="col" className="px-5 py-3 text-left font-semibold text-gray-600 uppercase">Entities</th>
                <th scope="col" className="px-5 py-3 text-left font-semibold text-gray-600 uppercase">Low Confidence</th>
                <th scope="col" className="px-5 py-3 text-right font-semibold text-gray-600 uppercase">Pipeline</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 bg-white">
              {documents.map((doc) => (
                <tr key={doc.document_id} className="hover:bg-gray-50">
                  <td className="px-5 py-3 font-medium text-gray-900">
                    <Link to={`/documents/${doc.document_id}`} className="hover:underline">
                      {doc.document_name}
                    </Link>
                  </td>
                  <td className="px-5 py-3">{doc.processing_status}</td>
                  <td className="px-5 py-3 font-semibold text-gray-900">{doc.entity_count}</td>
                  <td className="px-5 py-3">{doc.low_confidence_count}</td>
                  <td className="px-5 py-3 text-right space-x-2">
                    <Link
                      to={`/documents/${doc.document_id}`}
                      className="rounded border border-gray-300 px-2.5 py-1 font-medium text-gray-800 hover:bg-gray-100"
                    >
                      Inspect
                    </Link>
                    {canRunExtraction && (
                      <button
                        type="button"
                        onClick={() => handleRunPipeline(doc.document_id)}
                        disabled={busyId === doc.document_id}
                        className="inline-flex items-center gap-1 rounded bg-gray-900 px-2.5 py-1 font-semibold text-white hover:bg-gray-800 disabled:opacity-50"
                      >
                        <Sparkles className="h-3 w-3" aria-hidden="true" />
                        <span>{busyId === doc.document_id ? 'Running...' : 'Run Extraction'}</span>
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <NativeDialog
        open={Boolean(editingEntity)}
        title="Edit Extracted Entity"
        subtitle="Normalize entity naming, classification, or human confidence assessment."
        onClose={() => setEditingEntity(null)}
      >
        <form onSubmit={handleSaveEdit} className="space-y-4">
          <div>
            <label htmlFor="curate-entity-name" className="block text-xs font-medium text-gray-700 mb-1">
              Entity Name
            </label>
            <input
              id="curate-entity-name"
              type="text"
              required
              autoFocus
              value={editForm.name}
              onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="curate-entity-type" className="block text-xs font-medium text-gray-700 mb-1">
              Taxonomy Type
            </label>
            <select
              id="curate-entity-type"
              value={editForm.entity_type}
              onChange={(e) => setEditForm({ ...editForm, entity_type: e.target.value })}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
            >
              {ENTITY_TYPES.map((typeOption) => (
                <option key={typeOption} value={typeOption}>
                  {typeOption.replace(/_/g, ' ')}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="curate-entity-conf" className="block text-xs font-medium text-gray-700 mb-1">
              Confidence ({Math.round(editForm.confidence_score * 100)}%)
            </label>
            <input
              id="curate-entity-conf"
              type="number"
              step="0.05"
              min={0}
              max={1}
              value={editForm.confidence_score}
              onChange={(e) => setEditForm({ ...editForm, confidence_score: Number(e.target.value) })}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-gray-200">
            <button
              type="button"
              onClick={() => setEditingEntity(null)}
              className="rounded-lg border border-gray-300 px-4 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-gray-900 px-4 py-2 text-xs font-semibold text-white hover:bg-gray-800"
            >
              Save Changes
            </button>
          </div>
        </form>
      </NativeDialog>
    </div>
  );
};

export default KnowledgeCuration;

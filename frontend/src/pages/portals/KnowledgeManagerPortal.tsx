import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, GitBranch, RefreshCw, Sparkles } from 'lucide-react';
import { PortalShell } from '../../components/PortalShell';
import { getPortalBySlug } from '../../config/rolePortals';
import {
  apiService,
  CurationEntityItem,
  CurationQueueDocument,
  PortalSummaryResponse,
} from '../../services/api';

const KnowledgeManagerPortal: React.FC = () => {
  const portal = getPortalBySlug('knowledge-manager')!;
  const [summary, setSummary] = useState<PortalSummaryResponse | null>(null);
  const [docsQueue, setDocsQueue] = useState<CurationQueueDocument[]>([]);
  const [entitiesQueue, setEntitiesQueue] = useState<CurationEntityItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [syncingGraph, setSyncingGraph] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [summaryRes, queueRes] = await Promise.all([
        apiService.getPortalSummary(),
        apiService.getCurationQueue({ only_needs_review: true, limit: 8 }),
      ]);
      setSummary(summaryRes);
      setDocsQueue(queueRes.documents);
      setEntitiesQueue(queueRes.entities);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load curation queue');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleApproveEntity = async (entityId: string) => {
    setBusyId(entityId);
    setNotice('');
    setError('');
    try {
      const updated = await apiService.approveCuratedEntity(entityId);
      setNotice(`Verified & approved "${updated.name}".`);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Approval failed');
    } finally {
      setBusyId(null);
    }
  };

  const handleRunExtraction = async (documentId: string) => {
    setBusyId(documentId);
    setNotice('');
    setError('');
    try {
      const res = await apiService.prepareDocument(documentId, false);
      setNotice(`Extraction + indexing completed (${res.vectors ?? 0} vectors stored).`);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Extraction failed');
    } finally {
      setBusyId(null);
    }
  };

  const handleSyncAllGraph = async () => {
    setSyncingGraph(true);
    setNotice('');
    try {
      await apiService.syncGraphAll();
      setNotice('Knowledge graph synchronized across all extracted documents.');
    } catch (err) {
      setNotice(err instanceof Error ? `Neo4j sync note: ${err.message}` : 'Neo4j sync skipped');
    } finally {
      setSyncingGraph(false);
    }
  };

  const knowledge = summary?.knowledge;
  const docsNeedingExtraction = docsQueue.filter((doc) => doc.needs_extraction);

  return (
    <PortalShell portal={portal} headerBadge={`${knowledge?.entities ?? 0} Extracted Entities`}>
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

      <section aria-label="Knowledge lifecycle metrics" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-1 shadow-sm">
          <div className="text-xs font-medium text-gray-500 uppercase">Unextracted Documents</div>
          <div className="text-2xl font-semibold text-gray-900">{knowledge?.unextracted_documents ?? 0}</div>
          <div className="text-xs text-gray-500">Awaiting entity extraction</div>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-1 shadow-sm">
          <div className="text-xs font-medium text-gray-500 uppercase">Low-Confidence Queue</div>
          <div className="text-2xl font-semibold text-gray-900">{knowledge?.low_confidence_entities ?? 0}</div>
          <div className="text-xs text-gray-500">Below 75% model confidence</div>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-1 shadow-sm">
          <div className="text-xs font-medium text-gray-500 uppercase">Approved Entities</div>
          <div className="text-2xl font-semibold text-gray-900">
            {knowledge?.approved_entities ?? 0} / {knowledge?.entities ?? 0}
          </div>
          <div className="text-xs text-gray-500">Curated taxonomy items</div>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-1 shadow-sm">
          <div className="text-xs font-medium text-gray-500 uppercase">Graph Relationships</div>
          <div className="text-2xl font-semibold text-gray-900">{knowledge?.relationships ?? 0}</div>
          <div className="text-xs text-gray-500">Connected dependencies</div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <section className="lg:col-span-2 bg-white rounded-xl border border-gray-200 p-6 space-y-4 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-gray-200 pb-3">
            <div>
              <h2 className="text-sm font-semibold text-gray-900">Entity Verification Queue</h2>
              <p className="text-xs text-gray-500">
                Approve low-confidence or newly extracted industrial entities before publishing to Analysts.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Link
                to="/knowledge-curation"
                className="rounded-lg bg-gray-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-gray-800"
              >
                Full Curation Workbench
              </Link>
              <button
                type="button"
                onClick={loadData}
                disabled={loading}
                aria-label="Refresh curation queue"
                className="rounded-lg border border-gray-300 p-1.5 text-gray-700 hover:bg-gray-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
              </button>
            </div>
          </div>

          {entitiesQueue.length === 0 ? (
            <div className="rounded-xl border border-gray-200 bg-gray-50 p-6 text-center text-xs text-gray-600">
              All extracted entities currently meet verification thresholds.
            </div>
          ) : (
            <div tabIndex={0} role="region" aria-label="Entities pending approval" className="portal-table-region rounded-lg border border-gray-200">
              <table className="min-w-full divide-y divide-gray-200 text-xs">
                <thead className="bg-gray-50">
                  <tr>
                    <th scope="col" className="px-4 py-2.5 text-left font-semibold text-gray-600 uppercase">Entity</th>
                    <th scope="col" className="px-4 py-2.5 text-left font-semibold text-gray-600 uppercase">Type</th>
                    <th scope="col" className="px-4 py-2.5 text-left font-semibold text-gray-600 uppercase">Source</th>
                    <th scope="col" className="px-4 py-2.5 text-left font-semibold text-gray-600 uppercase">Confidence</th>
                    <th scope="col" className="px-4 py-2.5 text-right font-semibold text-gray-600 uppercase">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 bg-white">
                  {entitiesQueue.map((item) => (
                    <tr key={item.entity_id} className="hover:bg-gray-50">
                      <td className="px-4 py-3 font-medium text-gray-900">{item.name}</td>
                      <td className="px-4 py-3 text-gray-600">{item.entity_type.replace(/_/g, ' ')}</td>
                      <td className="px-4 py-3">
                        <Link to={`/documents/${item.document_id}`} className="text-gray-900 hover:underline">
                          {item.document_name}
                        </Link>
                      </td>
                      <td className="px-4 py-3 font-semibold text-gray-900">
                        {Math.round(item.confidence_score * 100)}%
                      </td>
                      <td className="px-4 py-3 text-right">
                        {item.approved ? (
                          <span className="inline-flex items-center gap-1 text-gray-600 font-semibold">
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            Approved
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleApproveEntity(item.entity_id)}
                            disabled={busyId === item.entity_id}
                            className="rounded-md bg-gray-900 px-2.5 py-1 text-xs font-semibold text-white hover:bg-gray-800 disabled:opacity-50"
                          >
                            {busyId === item.entity_id ? 'Saving...' : 'Approve'}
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

        <section className="bg-white rounded-xl border border-gray-200 p-6 space-y-4 shadow-sm">
          <div className="flex items-center justify-between border-b border-gray-200 pb-3">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-gray-900" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-gray-900">Extraction &amp; Neo4j Sync</h2>
            </div>
          </div>

          <div className="space-y-2.5 text-xs">
            {docsNeedingExtraction.length === 0 ? (
              <p className="text-gray-600 bg-gray-50 rounded-lg p-3 border border-gray-200">
                Every active document has extracted entities.
              </p>
            ) : (
              docsNeedingExtraction.slice(0, 4).map((doc) => (
                <div
                  key={doc.document_id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-gray-200 bg-gray-50 p-3"
                >
                  <div className="min-w-0">
                    <div className="font-medium text-gray-900 truncate">{doc.document_name}</div>
                    <div className="text-[11px] text-gray-500">{doc.processing_status}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRunExtraction(doc.document_id)}
                    disabled={busyId === doc.document_id}
                    className="shrink-0 rounded-md border border-gray-300 bg-white px-2.5 py-1 text-xs font-semibold text-gray-900 hover:bg-gray-100 disabled:opacity-50"
                  >
                    {busyId === doc.document_id ? 'Running...' : 'Extract'}
                  </button>
                </div>
              ))
            )}
          </div>

          <div className="pt-2 border-t border-gray-200 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleSyncAllGraph}
              disabled={syncingGraph}
              className="inline-flex items-center gap-1.5 rounded-lg bg-gray-900 px-3 py-2 text-xs font-semibold text-white hover:bg-gray-800 disabled:opacity-50"
            >
              <GitBranch className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{syncingGraph ? 'Syncing Neo4j...' : 'Sync All to Neo4j'}</span>
            </button>
            <Link
              to="/knowledge-graph"
              className="inline-flex items-center rounded-lg border border-gray-300 px-3 py-2 text-xs font-semibold text-gray-800 hover:bg-gray-50"
            >
              Inspect Graph
            </Link>
          </div>
        </section>
      </div>
    </PortalShell>
  );
};

export default KnowledgeManagerPortal;

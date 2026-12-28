import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Download, Search, Sparkles } from 'lucide-react';
import { PortalShell } from '../../components/PortalShell';
import { getPortalBySlug } from '../../config/rolePortals';
import { useAuth } from '../../context/useAuth';
import {
  apiService,
  HybridRetrievalItem,
  PortalSummaryResponse,
} from '../../services/api';
import { ExportableRecord, exportRecordsAsCsv, exportRecordsAsJson } from '../../utils/exportRecords';

const AnalystPortal: React.FC = () => {
  const portal = getPortalBySlug('analyst')!;
  const navigate = useNavigate();
  const { hasPermission } = useAuth();
  const canExport = hasPermission('analytics.export');

  const [summary, setSummary] = useState<PortalSummaryResponse | null>(null);
  const [maintenanceItems, setMaintenanceItems] = useState<ExportableRecord[]>([]);
  const [complianceItems, setComplianceItems] = useState<ExportableRecord[]>([]);
  const [queryText, setQueryText] = useState('');
  const [searching, setSearching] = useState(false);
  const [detectedIntent, setDetectedIntent] = useState('');
  const [evidence, setEvidence] = useState<HybridRetrievalItem[]>([]);
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    try {
      const [summaryRes, maintRes, compRes] = await Promise.all([
        apiService.getPortalSummary(),
        apiService.getRecords('maintenance', { page: 1 }),
        apiService.getRecords('compliance', { page: 1 }),
      ]);
      setSummary(summaryRes);
      setMaintenanceItems(maintRes.items.slice(0, 6));
      setComplianceItems(compRes.items.slice(0, 6));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load analytical intelligence');
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleQuickHybridSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = queryText.trim();
    if (!cleaned) return;
    setSearching(true);
    setError('');
    try {
      const res = await apiService.queryHybridRetrieval({ query: cleaned, top_k: 5 });
      setEvidence(res.merged_evidence || []);
      setDetectedIntent(res.query_analysis?.intent || '');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Hybrid retrieval failed');
    } finally {
      setSearching(false);
    }
  };

  const docs = summary?.documents;
  const knowledge = summary?.knowledge;
  const answerSuccessRate =
    knowledge && knowledge.answers + knowledge.failed_answers > 0
      ? Math.round((knowledge.answers / (knowledge.answers + knowledge.failed_answers)) * 100)
      : 100;

  return (
    <PortalShell portal={portal} headerBadge={`${knowledge?.entities ?? 0} Graph Entities`}>
      {error && (
        <div className="rounded-xl border border-gray-400 bg-gray-100 px-4 py-3 text-xs text-gray-900">
          {error}
        </div>
      )}

      <section aria-label="Analytical overview metrics" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-1 shadow-sm">
          <div className="text-xs font-medium text-gray-500 uppercase">Indexed Corpus</div>
          <div className="text-2xl font-semibold text-gray-900">{docs?.completed ?? 0} Docs</div>
          <div className="text-xs text-gray-500">Out of {docs?.total ?? 0} total files</div>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-1 shadow-sm">
          <div className="text-xs font-medium text-gray-500 uppercase">Maintenance Signals</div>
          <div className="text-2xl font-semibold text-gray-900">{knowledge?.maintenance_records ?? 0}</div>
          <div className="text-xs text-gray-500">Failures, causes &amp; work orders</div>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-1 shadow-sm">
          <div className="text-xs font-medium text-gray-500 uppercase">Compliance &amp; Standards</div>
          <div className="text-2xl font-semibold text-gray-900">{knowledge?.compliance_records ?? 0}</div>
          <div className="text-xs text-gray-500">Regulations &amp; ISO references</div>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-1 shadow-sm">
          <div className="text-xs font-medium text-gray-500 uppercase">AI Answer Reliability</div>
          <div className="text-2xl font-semibold text-gray-900">{answerSuccessRate}%</div>
          <div className="text-xs text-gray-500">{knowledge?.answers ?? 0} verified answers</div>
        </div>
      </section>

      <section className="bg-white rounded-xl border border-gray-200 p-6 space-y-4 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-gray-900">Hybrid Retrieval &amp; Investigation Bar</h2>
            <p className="text-xs text-gray-500">
              Query dense vectors, keywords, and curated graph relations simultaneously.
            </p>
          </div>
          <Link to="/search-workbench" className="text-xs font-semibold text-gray-900 hover:underline">
            Open Full Workbench &rarr;
          </Link>
        </div>

        <form onSubmit={handleQuickHybridSearch} className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              type="text"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder="Query failure causes, vibration tolerances, or ISO safety standards..."
              aria-label="Hybrid investigation search query"
              className="w-full rounded-lg border border-gray-300 pl-9 pr-3 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={searching}
            className="rounded-lg bg-gray-900 px-5 py-2 text-xs font-semibold text-white hover:bg-gray-800 disabled:opacity-50"
          >
            {searching ? 'Searching...' : 'Run Hybrid Query'}
          </button>
          {queryText.trim() && (
            <button
              type="button"
              onClick={() => navigate(`/ai-copilot?q=${encodeURIComponent(queryText.trim())}`)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 px-4 py-2 text-xs font-semibold text-gray-900 hover:bg-gray-50"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Ask Copilot</span>
            </button>
          )}
        </form>

        {evidence.length > 0 && (
          <div className="space-y-2 pt-2">
            <div className="flex items-center justify-between text-xs text-gray-500">
              <span>Top {evidence.length} ranked evidence snippets</span>
              {detectedIntent && (
                <span className="px-2 py-0.5 rounded bg-gray-100 border border-gray-200 font-semibold text-gray-800">
                  Intent: {detectedIntent}
                </span>
              )}
            </div>
            {evidence.map((item) => (
              <div key={item.evidence_id} className="rounded-lg border border-gray-200 bg-gray-50 p-3 text-xs space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold uppercase text-gray-900">
                    {item.source} &middot; {item.evidence_type}
                  </span>
                  <span className="font-semibold text-gray-700">{Math.round(item.score * 100)}% match</span>
                </div>
                <p className="text-gray-700 line-clamp-2">{item.chunk_text || item.content || 'Matched entity context'}</p>
                {item.document_id && (
                  <Link to={`/documents/${item.document_id}`} className="inline-block font-semibold text-gray-900 hover:underline">
                    Inspect Source Document &rarr;
                  </Link>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white rounded-xl border border-gray-200 p-6 space-y-4 shadow-sm">
          <div className="flex items-center justify-between border-b border-gray-200 pb-3">
            <h2 className="text-sm font-semibold text-gray-900">Maintenance &amp; Reliability Snapshot</h2>
            <div className="flex items-center gap-2">
              {canExport && maintenanceItems.length > 0 && (
                <button
                  type="button"
                  onClick={() => exportRecordsAsCsv('maintenance-intelligence.csv', maintenanceItems)}
                  className="inline-flex items-center gap-1 rounded-md border border-gray-300 px-2.5 py-1 text-xs font-semibold text-gray-900 hover:bg-gray-50"
                >
                  <Download className="h-3 w-3" aria-hidden="true" />
                  <span>CSV</span>
                </button>
              )}
              <Link to="/maintenance" className="text-xs font-semibold text-gray-900 hover:underline">
                Full Table &rarr;
              </Link>
            </div>
          </div>

          {maintenanceItems.length === 0 ? (
            <p className="text-xs text-gray-500">No maintenance entities extracted yet.</p>
          ) : (
            <div className="space-y-2 text-xs">
              {maintenanceItems.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-gray-200 bg-gray-50 px-3 py-2"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-gray-900 truncate">{item.name}</div>
                    <div className="text-[11px] text-gray-500 truncate">
                      {item.type.replace(/_/g, ' ')} &middot; {item.document}
                    </div>
                  </div>
                  <Link
                    to={`/knowledge-graph?q=${encodeURIComponent(item.name)}`}
                    className="shrink-0 font-semibold text-gray-900 hover:underline"
                  >
                    Graph &rarr;
                  </Link>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="bg-white rounded-xl border border-gray-200 p-6 space-y-4 shadow-sm">
          <div className="flex items-center justify-between border-b border-gray-200 pb-3">
            <h2 className="text-sm font-semibold text-gray-900">Compliance &amp; Safety Findings</h2>
            <div className="flex items-center gap-2">
              {canExport && complianceItems.length > 0 && (
                <button
                  type="button"
                  onClick={() => exportRecordsAsJson('compliance-intelligence.json', complianceItems)}
                  className="inline-flex items-center gap-1 rounded-md border border-gray-300 px-2.5 py-1 text-xs font-semibold text-gray-900 hover:bg-gray-50"
                >
                  <Download className="h-3 w-3" aria-hidden="true" />
                  <span>JSON</span>
                </button>
              )}
              <Link to="/compliance" className="text-xs font-semibold text-gray-900 hover:underline">
                Full Table &rarr;
              </Link>
            </div>
          </div>

          {complianceItems.length === 0 ? (
            <p className="text-xs text-gray-500">No compliance or safety entities extracted yet.</p>
          ) : (
            <div className="space-y-2 text-xs">
              {complianceItems.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-gray-200 bg-gray-50 px-3 py-2"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-gray-900 truncate">{item.name}</div>
                    <div className="text-[11px] text-gray-500 truncate">
                      {item.type.replace(/_/g, ' ')} &middot; {item.document}
                    </div>
                  </div>
                  <Link
                    to={`/documents/${item.document_id}`}
                    className="shrink-0 font-semibold text-gray-900 hover:underline"
                  >
                    Source &rarr;
                  </Link>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </PortalShell>
  );
};

export default AnalystPortal;

import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Bot, Lock, Network, Search } from 'lucide-react';
import { PortalBreadcrumbs } from '../components/PortalBreadcrumbs';
import { getPrimaryPortalForUser } from '../config/rolePortals';
import { useAuth } from '../context/useAuth';
import { apiService, HybridRetrievalItem } from '../services/api';

interface UnifiedResult {
  id: string;
  title: string;
  snippet: string;
  source: string;
  score: number;
  documentId: string;
  pageNumber?: number;
}

const SearchWorkbench: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { roles, user, hasPermission } = useAuth();
  const primaryPortal = getPrimaryPortalForUser(roles, Boolean(user?.is_superuser));

  const canHybrid = hasPermission('search.hybrid');
  const canGraph = hasPermission('graph.view');
  const canChat = hasPermission('ai.chat');

  const initialMode =
    searchParams.get('mode') === 'semantic' || !canHybrid ? 'semantic' : 'hybrid';

  const [mode, setMode] = useState<'hybrid' | 'semantic'>(initialMode);
  const [query, setQuery] = useState(searchParams.get('q') || '');
  const [results, setResults] = useState<UnifiedResult[]>([]);
  const [analysisSummary, setAnalysisSummary] = useState<{
    intent: string;
    entities: string[];
    keywords: string[];
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [searchedOnce, setSearchedOnce] = useState(false);

  const runSearch = useCallback(
    async (targetQuery: string, targetMode: 'hybrid' | 'semantic') => {
      const cleaned = targetQuery.trim();
      if (!cleaned) return;
      setLoading(true);
      setError('');
      setSearchedOnce(true);

      try {
        if (targetMode === 'hybrid' && canHybrid) {
          const [retRes, analyzeRes] = await Promise.all([
            apiService.queryHybridRetrieval({ query: cleaned, top_k: 12 }),
            apiService.analyzeRetrievalQuery(cleaned).catch(() => null),
          ]);
          const mapped = (retRes.merged_evidence || []).map((item: HybridRetrievalItem, index) => ({
            id: item.evidence_id || `${index}`,
            title: `${item.source.toUpperCase()} — ${item.evidence_type}`,
            snippet: item.chunk_text || item.content || 'Matched entity/graph node',
            source: item.source,
            score: item.score,
            documentId: item.document_id || '',
          }));
          setResults(mapped);
          if (analyzeRes?.analysis) {
            setAnalysisSummary({
              intent: analyzeRes.analysis.intent,
              entities: analyzeRes.analysis.detected_entities.map((e) => e.entity_name),
              keywords: analyzeRes.analysis.keywords,
            });
          } else {
            setAnalysisSummary(null);
          }
        } else {
          const vecRes = await apiService.semanticSearchVectors({ query: cleaned, limit: 12 });
          const mapped = (vecRes.results || []).map((item) => ({
            id: item.chunk_id,
            title: item.section_title || 'Indexed Document Section',
            snippet: item.chunk_text,
            source: 'semantic_vector',
            score: item.score,
            documentId: item.document_id,
            pageNumber: item.page_number,
          }));
          setResults(mapped);
          setAnalysisSummary(null);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Search request failed');
      } finally {
        setLoading(false);
      }
    },
    [canHybrid]
  );

  useEffect(() => {
    const qParam = searchParams.get('q');
    if (qParam) {
      runSearch(qParam, initialMode);
    }
  }, [searchParams, initialMode, runSearch]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    runSearch(query, mode);
  };

  return (
    <div className="space-y-6">
      <PortalBreadcrumbs
        items={[
          { label: primaryPortal.shortTitle, to: primaryPortal.portalPath },
          { label: 'Intelligence Search Workbench', to: '/search-workbench', current: true },
        ]}
      />

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900 tracking-tight">
            Intelligence Search Workbench
          </h1>
          <p className="text-sm text-gray-600 mt-1">
            Query enterprise manuals, knowledge graph entities, and indexed vector chunks according to your role permissions.
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-gray-300 bg-white p-1">
          <button
            type="button"
            disabled={!canHybrid}
            onClick={() => setMode('hybrid')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
              mode === 'hybrid'
                ? 'bg-gray-900 text-white'
                : 'text-gray-700 hover:bg-gray-50 disabled:opacity-45'
            }`}
          >
            {!canHybrid && <Lock className="h-3 w-3" aria-hidden="true" />}
            <span>Hybrid Search</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('semantic')}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
              mode === 'semantic' ? 'bg-gray-900 text-white' : 'text-gray-700 hover:bg-gray-50'
            }`}
          >
            Semantic Search
          </button>
        </div>
      </div>

      {!canHybrid && (
        <div className="rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-xs text-gray-600">
          Your role holds `search.semantic` discovery access. Multi-source `search.hybrid` retrieval is enabled for Contributor, Analyst, Knowledge Manager, and Admin roles.
        </div>
      )}

      <form onSubmit={handleSubmit} className="bg-white rounded-xl border border-gray-200 p-4 flex flex-col sm:flex-row gap-3 shadow-sm">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search pumps, bearings, failure modes, ISO standards, or maintenance steps..."
            aria-label="Search knowledge base"
            className="w-full rounded-lg border border-gray-300 pl-9 pr-3 py-2 text-sm"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="rounded-lg bg-gray-900 px-5 py-2 text-xs font-semibold text-white hover:bg-gray-800 disabled:opacity-50"
        >
          {loading ? 'Searching...' : 'Execute Search'}
        </button>
        {canChat && query.trim() && (
          <button
            type="button"
            onClick={() => navigate(`/ai-copilot?q=${encodeURIComponent(query.trim())}`)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 px-4 py-2 text-xs font-semibold text-gray-900 hover:bg-gray-50"
          >
            <Bot className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Ask AI Copilot</span>
          </button>
        )}
      </form>

      {error && (
        <div className="rounded-xl border border-gray-400 bg-gray-100 px-4 py-3 text-xs text-gray-900">
          {error}
        </div>
      )}

      {analysisSummary && (
        <div className="bg-white rounded-xl border border-gray-200 p-4 flex flex-wrap items-center gap-2 text-xs shadow-sm">
          <span className="font-semibold text-gray-900">Query Intent: {analysisSummary.intent}</span>
          {analysisSummary.entities.map((entity) => (
            <span key={entity} className="rounded-full bg-gray-100 border border-gray-300 px-2.5 py-0.5 text-gray-800">
              Entity: {entity}
            </span>
          ))}
          {analysisSummary.keywords.map((kw) => (
            <span key={kw} className="rounded bg-gray-50 border border-gray-200 px-2 py-0.5 text-gray-600">
              {kw}
            </span>
          ))}
        </div>
      )}

      <section className="space-y-3">
        {loading ? (
          <div className="bg-white rounded-xl border border-gray-200 p-8 text-center text-xs text-gray-500">
            Running {mode} retrieval pipeline...
          </div>
        ) : searchedOnce && results.length === 0 ? (
          <div className="bg-white rounded-xl border border-gray-200 p-8 text-center text-xs text-gray-500">
            No matching evidence found. Ensure target documents have been uploaded and prepared via Prepare AI.
          </div>
        ) : (
          results.map((item) => (
            <article key={item.id} className="bg-white rounded-xl border border-gray-200 p-5 space-y-2 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <span className="rounded bg-gray-900 px-2 py-0.5 text-[11px] font-semibold uppercase text-white">
                    {item.source}
                  </span>
                  <span className="font-semibold text-gray-900">{item.title}</span>
                  {item.pageNumber !== undefined && (
                    <span className="text-gray-500">Page {item.pageNumber}</span>
                  )}
                </div>
                <span className="font-semibold text-gray-700">{Math.round(item.score * 100)}% relevance</span>
              </div>
              <p className="text-xs text-gray-700 leading-relaxed whitespace-pre-wrap">{item.snippet}</p>
              <div className="flex flex-wrap items-center gap-3 pt-1 text-xs">
                {item.documentId && (
                  <Link
                    to={`/documents/${item.documentId}`}
                    className="font-semibold text-gray-900 hover:underline"
                  >
                    Open Source Document &rarr;
                  </Link>
                )}
                {canGraph && query.trim() && (
                  <Link
                    to={`/knowledge-graph?q=${encodeURIComponent(query.trim())}`}
                    className="inline-flex items-center gap-1 font-medium text-gray-700 hover:text-gray-900"
                  >
                    <Network className="h-3 w-3" aria-hidden="true" />
                    <span>Explore in Graph</span>
                  </Link>
                )}
              </div>
            </article>
          ))
        )}
      </section>
    </div>
  );
};

export default SearchWorkbench;

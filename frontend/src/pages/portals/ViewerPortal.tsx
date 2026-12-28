import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Download, Eye, Network, Search } from 'lucide-react';
import { PortalShell } from '../../components/PortalShell';
import { getPortalBySlug } from '../../config/rolePortals';
import { apiService, PortalSummaryResponse } from '../../services/api';
import { Document, documentApiService } from '../../services/documentApi';

const BRIEFING_PROMPTS = [
  'Summarize top operational safety compliance requirements across manuals.',
  'Provide a status briefing on critical equipment inspection findings.',
];

const ViewerPortal: React.FC = () => {
  const portal = getPortalBySlug('viewer')!;
  const navigate = useNavigate();
  const [summary, setSummary] = useState<PortalSummaryResponse | null>(null);
  const [documents, setDocuments] = useState<Document[]>([]);
  const [semanticQuery, setSemanticQuery] = useState('');
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    try {
      const [summaryRes, docsRes] = await Promise.all([
        apiService.getPortalSummary(),
        documentApiService.listDocuments(1, 8),
      ]);
      setSummary(summaryRes);
      setDocuments(docsRes.documents);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load read-only library');
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleDownload = async (documentId: string, filename: string) => {
    try {
      const blob = await documentApiService.downloadDocument(documentId);
      const url = window.URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(anchor);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Download failed');
    }
  };

  const handleSemanticLaunch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!semanticQuery.trim()) return;
    navigate(`/search-workbench?mode=semantic&q=${encodeURIComponent(semanticQuery.trim())}`);
  };

  const docs = summary?.documents;
  const knowledge = summary?.knowledge;

  return (
    <PortalShell portal={portal} headerBadge="Read-Only Governance">
      {error && (
        <div className="rounded-xl border border-gray-400 bg-gray-100 px-4 py-3 text-xs text-gray-900">
          {error}
        </div>
      )}

      <section aria-label="Knowledge briefing metrics" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-1 shadow-sm">
          <div className="text-xs font-medium text-gray-500 uppercase">Published Manuals</div>
          <div className="text-2xl font-semibold text-gray-900">{docs?.total ?? 0}</div>
          <div className="text-xs text-gray-500">Available for read &amp; download</div>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-1 shadow-sm">
          <div className="text-xs font-medium text-gray-500 uppercase">AI-Indexed Library</div>
          <div className="text-2xl font-semibold text-gray-900">{docs?.completed ?? 0}</div>
          <div className="text-xs text-gray-500">Semantic vector ready</div>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-1 shadow-sm">
          <div className="text-xs font-medium text-gray-500 uppercase">Graph Concepts</div>
          <div className="text-2xl font-semibold text-gray-900">{knowledge?.entities ?? 0}</div>
          <div className="text-xs text-gray-500">{knowledge?.relationships ?? 0} linked dependencies</div>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-1 shadow-sm">
          <div className="text-xs font-medium text-gray-500 uppercase">Copilot Briefings</div>
          <div className="text-2xl font-semibold text-gray-900">{knowledge?.answers ?? 0}</div>
          <div className="text-xs text-gray-500">Grounded executive Q&amp;A</div>
        </div>
      </section>

      <section className="bg-white rounded-xl border border-gray-200 p-6 space-y-3 shadow-sm">
        <h2 className="text-sm font-semibold text-gray-900">Semantic Knowledge Discovery</h2>
        <form onSubmit={handleSemanticLaunch} className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              type="text"
              value={semanticQuery}
              onChange={(e) => setSemanticQuery(e.target.value)}
              placeholder="Find SOP procedures, equipment manuals, or compliance summaries..."
              aria-label="Semantic discovery query"
              className="w-full rounded-lg border border-gray-300 pl-9 pr-3 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            className="rounded-lg bg-gray-900 px-5 py-2 text-xs font-semibold text-white hover:bg-gray-800"
          >
            Semantic Search
          </button>
          <Link
            to="/knowledge-graph"
            className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 px-4 py-2 text-xs font-semibold text-gray-900 hover:bg-gray-50"
          >
            <Network className="h-3.5 w-3.5" aria-hidden="true" />
            <span>View Graph</span>
          </Link>
        </form>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <section className="lg:col-span-2 bg-white rounded-xl border border-gray-200 p-6 space-y-4 shadow-sm">
          <div className="flex items-center justify-between border-b border-gray-200 pb-3">
            <div>
              <h2 className="text-sm font-semibold text-gray-900">Approved Documentation Library (Read-Only)</h2>
              <p className="text-xs text-gray-500">Inspect details or download source files without modifying records.</p>
            </div>
            <Link to="/documents" className="text-xs font-semibold text-gray-900 hover:underline">
              Full Library &rarr;
            </Link>
          </div>

          {documents.length === 0 ? (
            <div className="rounded-xl border border-gray-200 bg-gray-50 p-6 text-center text-xs text-gray-600">
              No published documents are available yet. Contributors &amp; Knowledge Managers populate this library.
            </div>
          ) : (
            <div tabIndex={0} role="region" aria-label="Published document library" className="portal-table-region rounded-lg border border-gray-200">
              <table className="min-w-full divide-y divide-gray-200 text-xs">
                <thead className="bg-gray-50">
                  <tr>
                    <th scope="col" className="px-4 py-2.5 text-left font-semibold text-gray-600 uppercase">Title</th>
                    <th scope="col" className="px-4 py-2.5 text-left font-semibold text-gray-600 uppercase">Category</th>
                    <th scope="col" className="px-4 py-2.5 text-left font-semibold text-gray-600 uppercase">Status</th>
                    <th scope="col" className="px-4 py-2.5 text-right font-semibold text-gray-600 uppercase">Access</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 bg-white">
                  {documents.map((doc) => (
                    <tr key={doc.id} className="hover:bg-gray-50">
                      <td className="px-4 py-3 font-medium text-gray-900">{doc.document_name}</td>
                      <td className="px-4 py-3 text-gray-600">{doc.document_category.replace(/_/g, ' ')}</td>
                      <td className="px-4 py-3">
                        <span className="px-2 py-0.5 rounded-full border border-gray-300 bg-gray-100 font-semibold text-gray-900">
                          {doc.processing_status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right space-x-2">
                        <Link
                          to={`/documents/${doc.id}`}
                          className="inline-flex items-center gap-1 rounded border border-gray-300 px-2 py-1 font-semibold text-gray-800 hover:bg-gray-100"
                        >
                          <Eye className="h-3 w-3" aria-hidden="true" />
                          <span>View</span>
                        </Link>
                        <button
                          type="button"
                          onClick={() => handleDownload(doc.id, doc.original_filename)}
                          className="inline-flex items-center gap-1 rounded bg-gray-900 px-2 py-1 font-semibold text-white hover:bg-gray-800"
                        >
                          <Download className="h-3 w-3" aria-hidden="true" />
                          <span>Download</span>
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
          <h2 className="text-sm font-semibold text-gray-900 border-b border-gray-200 pb-3">
            Executive Briefing Prompts
          </h2>
          <div className="space-y-2.5">
            {BRIEFING_PROMPTS.map((prompt) => (
              <Link
                key={prompt}
                to={`/ai-copilot?q=${encodeURIComponent(prompt)}`}
                className="block rounded-lg border border-gray-200 bg-gray-50 p-3 text-xs font-medium text-gray-800 hover:bg-gray-100"
              >
                {prompt}
              </Link>
            ))}
          </div>
          <div className="rounded-lg border border-gray-200 bg-gray-50 p-3 text-xs text-gray-600 leading-relaxed">
            Your Viewer account provides safe read-only exploration across manuals, graph topology, and AI Copilot summaries without altering plant records.
          </div>
        </section>
      </div>
    </PortalShell>
  );
};

export default ViewerPortal;

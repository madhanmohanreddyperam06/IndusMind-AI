import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FileUp, MessageSquare, Play, RefreshCw } from 'lucide-react';
import { PortalShell } from '../../components/PortalShell';
import { getPortalBySlug } from '../../config/rolePortals';
import { useAuth } from '../../context/useAuth';
import { apiService, PortalSummaryResponse } from '../../services/api';
import { Document, documentApiService } from '../../services/documentApi';

const FIELD_PROMPTS = [
  'What torque specifications and lockout steps apply before inspecting main pumps?',
  'List preventive maintenance intervals from recent uploaded inspection reports.',
];

const ContributorPortal: React.FC = () => {
  const portal = getPortalBySlug('contributor')!;
  const { user } = useAuth();
  const [summary, setSummary] = useState<PortalSummaryResponse | null>(null);
  const [myDocuments, setMyDocuments] = useState<Document[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [preparingId, setPreparingId] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError('');
    try {
      const [summaryRes, docsRes] = await Promise.all([
        apiService.getPortalSummary(),
        documentApiService.listDocuments(1, 10, { uploaded_by: String(user.id) }),
      ]);
      setSummary(summaryRes);
      setMyDocuments(docsRes.documents);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load contributor workspace');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleQuickUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files ? Array.from(e.target.files) : [];
    if (files.length === 0) return;
    setUploading(true);
    setError('');
    setNotice('');
    try {
      for (const file of files) {
        await documentApiService.uploadDocument(file);
      }
      setNotice(`Uploaded ${files.length} file(s). Click "Prepare AI" below to make them searchable.`);
      e.target.value = '';
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const handlePrepareOwn = async (documentId: string) => {
    setPreparingId(documentId);
    setError('');
    setNotice('');
    try {
      const res = await apiService.prepareDocument(documentId, false);
      setNotice(`Document prepared (${res.vectors ?? 0} chunks indexed for search & Copilot).`);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Preparation failed');
    } finally {
      setPreparingId(null);
    }
  };

  const docs = summary?.documents;

  return (
    <PortalShell portal={portal} headerBadge={`${docs?.my_total ?? 0} My Uploads`}>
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

      <section aria-label="Contributor ingestion metrics" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-1 shadow-sm">
          <div className="text-xs font-medium text-gray-500 uppercase">My Uploaded Files</div>
          <div className="text-2xl font-semibold text-gray-900">{docs?.my_total ?? 0}</div>
          <div className="text-xs text-gray-500">Owned with edit/delete rights</div>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-1 shadow-sm">
          <div className="text-xs font-medium text-gray-500 uppercase">My AI-Ready Files</div>
          <div className="text-2xl font-semibold text-gray-900">{docs?.my_completed ?? 0}</div>
          <div className="text-xs text-gray-500">Searchable in Copilot</div>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-1 shadow-sm">
          <div className="text-xs font-medium text-gray-500 uppercase">Pending Preparation</div>
          <div className="text-2xl font-semibold text-gray-900">{docs?.my_pending ?? 0}</div>
          <div className="text-xs text-gray-500">Ready for Prepare AI run</div>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-1 shadow-sm">
          <div className="text-xs font-medium text-gray-500 uppercase">Shared Plant Library</div>
          <div className="text-2xl font-semibold text-gray-900">{docs?.total ?? 0} Docs</div>
          <div className="text-xs text-gray-500">{docs?.completed ?? 0} processed across teams</div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <section className="lg:col-span-2 bg-white rounded-xl border border-gray-200 p-6 space-y-4 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-gray-200 pb-3">
            <div>
              <h2 className="text-sm font-semibold text-gray-900">My Uploaded Documents &amp; Processing</h2>
              <p className="text-xs text-gray-500">
                Ownership scope (`document.edit_own`, `document.delete_own`, `document.process`) applies to your files.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Link
                to="/documents?scope=mine"
                className="rounded-lg border border-gray-300 px-3 py-1.5 text-xs font-semibold text-gray-900 hover:bg-gray-50"
              >
                Manage All Mine
              </Link>
              <button
                type="button"
                onClick={loadData}
                disabled={loading}
                aria-label="Refresh my uploads"
                className="rounded-lg border border-gray-300 p-1.5 text-gray-700 hover:bg-gray-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
              </button>
            </div>
          </div>

          {myDocuments.length === 0 ? (
            <div className="rounded-xl border border-gray-200 bg-gray-50 p-6 text-center text-xs text-gray-600">
              You haven&apos;t uploaded any field manuals or inspection reports yet. Use Quick Upload to submit one.
            </div>
          ) : (
            <div tabIndex={0} role="region" aria-label="My uploaded documents" className="portal-table-region rounded-lg border border-gray-200">
              <table className="min-w-full divide-y divide-gray-200 text-xs">
                <thead className="bg-gray-50">
                  <tr>
                    <th scope="col" className="px-4 py-2.5 text-left font-semibold text-gray-600 uppercase">File</th>
                    <th scope="col" className="px-4 py-2.5 text-left font-semibold text-gray-600 uppercase">Category</th>
                    <th scope="col" className="px-4 py-2.5 text-left font-semibold text-gray-600 uppercase">Status</th>
                    <th scope="col" className="px-4 py-2.5 text-right font-semibold text-gray-600 uppercase">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 bg-white">
                  {myDocuments.map((doc) => (
                    <tr key={doc.id} className="hover:bg-gray-50">
                      <td className="px-4 py-3 font-medium text-gray-900">
                        <Link to={`/documents/${doc.id}`} className="hover:underline">
                          {doc.document_name}
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-gray-600">{doc.document_category.replace(/_/g, ' ')}</td>
                      <td className="px-4 py-3">
                        <span className="px-2 py-0.5 rounded-full border border-gray-300 bg-gray-100 font-semibold text-gray-900">
                          {doc.processing_status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => handlePrepareOwn(doc.id)}
                          disabled={preparingId === doc.id}
                          className="inline-flex items-center gap-1 rounded-md bg-gray-900 px-2.5 py-1 text-xs font-semibold text-white hover:bg-gray-800 disabled:opacity-50"
                        >
                          <Play className="h-3 w-3" aria-hidden="true" />
                          <span>{preparingId === doc.id ? 'Preparing...' : 'Prepare AI'}</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <div className="space-y-6">
          <section className="bg-white rounded-xl border border-gray-200 p-6 space-y-3 shadow-sm">
            <div className="flex items-center gap-2">
              <FileUp className="h-4 w-4 text-gray-900" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-gray-900">Quick Document Upload</h2>
            </div>
            <p className="text-xs text-gray-500">
              Submit SOPs, OEM manuals, or inspection logs directly to the ingestion pipeline.
            </p>
            <label className="flex flex-col items-center justify-center rounded-xl border border-dashed border-gray-300 bg-gray-50 px-4 py-6 text-center cursor-pointer hover:border-gray-900 transition-colors">
              <span className="text-xs font-semibold text-gray-900">
                {uploading ? 'Uploading...' : 'Select files to upload'}
              </span>
              <span className="mt-1 text-[11px] text-gray-500">PDF, DOCX, XLSX, TXT</span>
              <input type="file" multiple disabled={uploading} onChange={handleQuickUpload} className="sr-only" />
            </label>
          </section>

          <section className="bg-white rounded-xl border border-gray-200 p-6 space-y-3 shadow-sm">
            <div className="flex items-center gap-2">
              <MessageSquare className="h-4 w-4 text-gray-900" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-gray-900">Field Copilot Quick Queries</h2>
            </div>
            <div className="space-y-2">
              {FIELD_PROMPTS.map((prompt) => (
                <Link
                  key={prompt}
                  to={`/ai-copilot?q=${encodeURIComponent(prompt)}`}
                  className="block rounded-lg border border-gray-200 bg-gray-50 p-3 text-xs font-medium text-gray-800 hover:bg-gray-100"
                >
                  {prompt}
                </Link>
              ))}
            </div>
          </section>
        </div>
      </div>
    </PortalShell>
  );
};

export default ContributorPortal;

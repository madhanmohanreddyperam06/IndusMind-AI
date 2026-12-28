import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, ExternalLink, RefreshCw, Search } from 'lucide-react';
import { apiService } from '../services/api';
import { useAuth } from '../context/useAuth';
import { getPrimaryPortalForUser } from '../config/rolePortals';
import { exportRecordsAsCsv, exportRecordsAsJson } from '../utils/exportRecords';
import { PortalBreadcrumbs } from './PortalBreadcrumbs';

interface RecordItem {
  id: string;
  name: string;
  type: string;
  document: string;
  document_id: string;
  page: number | null;
  confidence: number;
  extracted: string;
}

interface WorkspaceRecordsViewProps {
  report: 'maintenance' | 'compliance';
  title: string;
  subtitle: string;
  emptyHint: string;
}

export const WorkspaceRecordsView: React.FC<WorkspaceRecordsViewProps> = ({
  report,
  title,
  subtitle,
  emptyHint,
}) => {
  const { user, roles, hasPermission } = useAuth();
  const primaryPortal = getPrimaryPortalForUser(roles, Boolean(user?.is_superuser));
  const canExport = hasPermission('analytics.export');
  const [query, setQuery] = useState('');
  const [appliedQuery, setAppliedQuery] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [items, setItems] = useState<RecordItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const pageSize = 20;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const fetchRecords = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiService.getRecords(report, {
        q: appliedQuery || undefined,
        page,
      });
      setTotal(res.total);
      setItems(res.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : `Failed to load ${report} records`);
    } finally {
      setLoading(false);
    }
  }, [report, appliedQuery, page]);

  useEffect(() => {
    fetchRecords();
  }, [fetchRecords]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    setAppliedQuery(query.trim());
  };

  return (
    <div className="space-y-6">
      <PortalBreadcrumbs
        items={[
          { label: primaryPortal.shortTitle, to: primaryPortal.portalPath },
          { label: title, to: `/${report}`, current: true },
        ]}
      />
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">{title}</h1>
          <p className="text-sm text-gray-600 mt-1">{subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="px-3 py-1 rounded-full text-xs font-semibold bg-gray-100 text-gray-900 border border-gray-300">
            {total} {total === 1 ? 'record' : 'records'}
          </span>
          {canExport && items.length > 0 && (
            <>
              <button
                type="button"
                onClick={() => exportRecordsAsCsv(`${report}-records.csv`, items)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-gray-300 text-xs font-semibold text-gray-900 hover:bg-gray-50"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Export CSV
              </button>
              <button
                type="button"
                onClick={() => exportRecordsAsJson(`${report}-records.json`, items)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-gray-300 text-xs font-semibold text-gray-900 hover:bg-gray-50"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Export JSON
              </button>
            </>
          )}
          <button
            type="button"
            onClick={fetchRecords}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-300 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            Refresh
          </button>
        </div>
      </div>

      <form onSubmit={handleSearch} className="bg-white rounded-xl border border-gray-200 p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Search ${report} records or source document...`}
            aria-label={`Search ${report} records`}
            className="w-full pl-9 pr-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-gray-900 dark:focus:ring-white"
          />
        </div>
        <div className="flex gap-2">
          <button
            type="submit"
            className="px-4 py-2 bg-gray-900 text-white rounded-lg text-sm font-medium hover:bg-gray-800 transition-colors"
          >
            Search
          </button>
          {appliedQuery && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setAppliedQuery('');
                setPage(1);
              }}
              className="px-3 py-2 border border-gray-300 rounded-lg text-sm text-gray-700 hover:bg-gray-50"
            >
              Clear
            </button>
          )}
        </div>
      </form>

      {error && (
        <div className="bg-gray-100 border border-gray-400 text-gray-900 px-4 py-3 rounded-lg text-sm">
          {error}
        </div>
      )}

      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden shadow-sm">
        {loading ? (
          <div className="p-10 text-center text-sm text-gray-500">Loading {report} intelligence...</div>
        ) : items.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm font-medium text-gray-900">No {report} records found</p>
            <p className="text-xs text-gray-500 max-w-md mx-auto">{emptyHint}</p>
            <Link
              to="/documents"
              className="inline-flex items-center px-4 py-2 rounded-lg bg-gray-900 text-white text-xs font-medium hover:bg-gray-800"
            >
              Go to Documents
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200 text-sm">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-5 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Item</th>
                  <th className="px-5 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Category</th>
                  <th className="px-5 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Source Document</th>
                  <th className="px-5 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Page</th>
                  <th className="px-5 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Confidence</th>
                  <th className="px-5 py-3 text-right text-xs font-semibold text-gray-600 uppercase tracking-wider">Extracted</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 bg-white">
                {items.map((item) => (
                  <tr key={item.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-5 py-3.5 font-medium text-gray-900">{item.name}</td>
                    <td className="px-5 py-3.5">
                      <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-gray-100 text-gray-900 border border-gray-300">
                        {item.type.replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="px-5 py-3.5">
                      <Link
                        to={`/documents/${item.document_id}`}
                        className="inline-flex items-center gap-1 text-gray-900 hover:underline font-medium"
                      >
                        <span>{item.document}</span>
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </Link>
                    </td>
                    <td className="px-5 py-3.5 text-gray-600">{item.page ?? '—'}</td>
                    <td className="px-5 py-3.5">
                      <span
                        className={`px-2 py-0.5 rounded text-xs font-semibold border ${
                          item.confidence >= 0.8
                            ? 'bg-gray-900 text-white border-gray-900'
                            : item.confidence >= 0.6
                            ? 'bg-gray-200 text-gray-900 border-gray-300'
                            : 'bg-gray-100 text-gray-700 border-gray-300'
                        }`}
                      >
                        {Math.round(item.confidence * 100)}%
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right text-xs text-gray-500">
                      {item.extracted ? new Date(item.extracted).toLocaleDateString() : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between text-sm">
          <span className="text-gray-600">
            Page {page} of {totalPages}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="px-3 py-1.5 border border-gray-300 rounded-lg text-xs font-medium disabled:opacity-50 hover:bg-gray-50"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="px-3 py-1.5 border border-gray-300 rounded-lg text-xs font-medium disabled:opacity-50 hover:bg-gray-50"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

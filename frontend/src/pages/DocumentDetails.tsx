import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { API_BASE_URL, apiService } from '../services/api';
import { documentApiService, Document } from '../services/documentApi';
import { useAuth } from '../context/useAuth';
import { getPrimaryPortalForUser } from '../config/rolePortals';
import { PortalBreadcrumbs } from '../components/PortalBreadcrumbs';

interface Entity {
  entity_id: string;
  entity_type: string;
  name: string;
  normalized_name: string;
  confidence_score: number;
  page_number?: number;
  section?: string;
  context?: string;
  created_at: string;
}

interface Relationship {
  relationship_id: string;
  source_entity_id: string;
  target_entity_id: string;
  relationship_type: string;
  confidence_score: number;
  page_number?: number;
  evidence_text?: string;
  created_at: string;
}

interface KnowledgeStatistics {
  document_id: string;
  entity_count: number;
  unique_entity_count: number;
  relationship_count: number;
  entity_types: Record<string, number>;
  relationship_types: Record<string, number>;
  confidence_distribution: {
    entities: { high: number; medium: number; low: number };
    relationships: { high: number; medium: number; low: number };
  };
  duplicate_count: number;
  extraction_time_seconds: number;
}

function DocumentDetails() {
  const { documentId } = useParams<{ documentId: string }>();
  const navigate = useNavigate();
  const { user, roles, hasPermission } = useAuth();
  const primaryPortal = getPrimaryPortalForUser(roles, Boolean(user?.is_superuser));

  const canViewExtraction = hasPermission('extraction.view');
  const canRunExtraction = hasPermission('extraction.run');
  const canEditExtraction = hasPermission('extraction.edit');
  const canProcessAll = hasPermission('document.process.all');
  const canProcessOwn = hasPermission('document.process');
  const canDownload = hasPermission('document.download');

  const [documentMeta, setDocumentMeta] = useState<Document | null>(null);
  const [activeTab, setActiveTab] = useState<'entities' | 'relationships' | 'statistics'>('entities');
  const [entities, setEntities] = useState<Entity[]>([]);
  const [relationships, setRelationships] = useState<Relationship[]>([]);
  const [statistics, setStatistics] = useState<KnowledgeStatistics | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [extracting, setExtracting] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [notice, setNotice] = useState('');

  const isOwner = Boolean(documentMeta && user && String(documentMeta.uploaded_by) === String(user.id));
  const allowPrepare = canProcessAll || (canProcessOwn && isOwner);

  const loadExtractionData = useCallback(async () => {
    if (!documentId) return;
    setLoading(true);
    setError('');
    try {
      const token = localStorage.getItem('token');
      const authHeaders: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};

      const docInfo = await documentApiService.getDocument(documentId).catch(() => null);
      if (docInfo) setDocumentMeta(docInfo);

      if (canViewExtraction) {
        const entitiesResponse = await fetch(`${API_BASE_URL}/knowledge-extraction/entities/${documentId}`, {
          headers: authHeaders,
        });
        if (entitiesResponse.ok) {
          const entitiesData = await entitiesResponse.json();
          setEntities(entitiesData.entities || []);
        }

        const relationshipsResponse = await fetch(`${API_BASE_URL}/knowledge-extraction/relationships/${documentId}`, {
          headers: authHeaders,
        });
        if (relationshipsResponse.ok) {
          const relationshipsData = await relationshipsResponse.json();
          setRelationships(relationshipsData.relationships || []);
        }

        const statsResponse = await fetch(`${API_BASE_URL}/knowledge-extraction/statistics/${documentId}`, {
          headers: authHeaders,
        });
        if (statsResponse.ok) {
          const statsData = await statsResponse.json();
          setStatistics(statsData);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load document details');
    } finally {
      setLoading(false);
    }
  }, [documentId, canViewExtraction]);

  useEffect(() => {
    if (documentId) {
      loadExtractionData();
    }
  }, [documentId, loadExtractionData]);

  const handlePrepareAll = async () => {
    if (!documentId) return;
    setPreparing(true);
    setError('');
    setNotice('');
    try {
      const res = await apiService.prepareDocument(documentId, false);
      const vectorsCount = res.vectors ?? 0;
      const warningsText = res.warnings.length > 0 ? ` (${res.warnings.join('; ')})` : '';
      setNotice(`Full AI pipeline complete (${vectorsCount} chunks indexed).${warningsText}`);
      await loadExtractionData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to prepare document');
    } finally {
      setPreparing(false);
    }
  };

  const handleExtractKnowledge = async () => {
    setExtracting(true);
    setError('');
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_BASE_URL}/knowledge-extraction/process/${documentId}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ force_reextract: false }),
      });
      if (!response.ok) {
        throw new Error('Failed to extract knowledge');
      }
      await loadExtractionData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to extract knowledge');
    } finally {
      setExtracting(false);
    }
  };

  const getEntityTypeColor = (type: string) => {
    const colors: Record<string, string> = {
      EQUIPMENT: 'bg-gray-900 text-white border border-gray-900',
      COMPONENT: 'bg-gray-100 text-gray-900 border border-gray-300',
      FAILURE: 'bg-white text-gray-900 border border-gray-900',
      CAUSE: 'bg-gray-200 text-gray-900 border border-gray-300',
      MAINTENANCE_ACTIVITY: 'bg-gray-100 text-gray-900 border border-gray-300',
      INSPECTION: 'bg-gray-100 text-gray-900 border border-gray-300',
      WORK_ORDER: 'bg-gray-100 text-gray-900 border border-gray-300',
      REGULATION: 'bg-gray-200 text-gray-900 border border-gray-300',
      STANDARD: 'bg-gray-100 text-gray-900 border border-gray-300',
      DOCUMENT_REFERENCE: 'bg-gray-100 text-gray-900 border border-gray-300',
      PERSON: 'bg-gray-100 text-gray-900 border border-gray-300',
      DEPARTMENT: 'bg-gray-100 text-gray-900 border border-gray-300',
      ORGANIZATION: 'bg-gray-100 text-gray-900 border border-gray-300',
      VENDOR: 'bg-gray-100 text-gray-900 border border-gray-300',
      LOCATION: 'bg-gray-100 text-gray-900 border border-gray-300',
      MEASUREMENT: 'bg-gray-100 text-gray-900 border border-gray-300',
      DATE: 'bg-gray-100 text-gray-900 border border-gray-300',
      PROCESS_PARAMETER: 'bg-gray-100 text-gray-900 border border-gray-300',
      RISK: 'bg-gray-200 text-gray-900 border border-gray-400',
      SAFETY: 'bg-gray-100 text-gray-900 border border-gray-300',
      QUALITY: 'bg-gray-100 text-gray-900 border border-gray-300',
    };
    return colors[type] || 'bg-gray-100 text-gray-900 border border-gray-300';
  };

  const getRelationshipTypeColor = (type: string) => {
    const colors: Record<string, string> = {
      HAS_COMPONENT: 'bg-gray-100 text-gray-900 border border-gray-300',
      FAILED_DUE_TO: 'bg-white text-gray-900 border border-gray-900',
      CAUSED_BY: 'bg-gray-200 text-gray-900 border border-gray-300',
      PERFORMED_ON: 'bg-gray-100 text-gray-900 border border-gray-300',
      PERFORMED_BY: 'bg-gray-100 text-gray-900 border border-gray-300',
      INSPECTS: 'bg-gray-100 text-gray-900 border border-gray-300',
      REFERENCES: 'bg-gray-100 text-gray-900 border border-gray-300',
      APPLIES_TO: 'bg-gray-100 text-gray-900 border border-gray-300',
      LOCATED_IN: 'bg-gray-100 text-gray-900 border border-gray-300',
      ASSIGNED_TO: 'bg-gray-100 text-gray-900 border border-gray-300',
      RECORDED_IN: 'bg-gray-100 text-gray-900 border border-gray-300',
    };
    return colors[type] || 'bg-gray-100 text-gray-900 border border-gray-300';
  };

  return (
    <div className="min-h-screen bg-white">
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-3">
          <PortalBreadcrumbs
            items={[
              { label: primaryPortal.shortTitle, to: primaryPortal.portalPath },
              { label: 'Documents', to: '/documents' },
              { label: documentMeta?.document_name || documentId || 'Details', to: `/documents/${documentId}`, current: true },
            ]}
          />
          <div className="flex flex-wrap justify-between items-center gap-4">
            <div>
              <button
                onClick={() => navigate('/documents')}
                className="text-gray-600 hover:text-gray-900 mb-1 text-xs font-medium"
              >
                ← Back to Documents
              </button>
              <h1 className="text-2xl sm:text-3xl font-semibold text-gray-900 tracking-tight">
                {documentMeta?.document_name || 'Document Details'}
              </h1>
              <p className="mt-1 text-xs sm:text-sm text-gray-600">
                {documentMeta
                  ? `${documentMeta.document_category.replace(/_/g, ' ')} · Status: ${documentMeta.processing_status} · ${documentMeta.original_filename}`
                  : `Document ${documentId}`}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              {canDownload && documentMeta && (
                <button
                  type="button"
                  onClick={async () => {
                    const blob = await documentApiService.downloadDocument(documentMeta.id);
                    const url = window.URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = documentMeta.original_filename;
                    document.body.appendChild(a);
                    a.click();
                    window.URL.revokeObjectURL(url);
                    document.body.removeChild(a);
                  }}
                  className="border border-gray-300 text-gray-800 px-3.5 py-2 rounded-lg text-xs font-medium hover:bg-gray-50"
                >
                  Download Source
                </button>
              )}
              {canEditExtraction && (
                <Link
                  to="/knowledge-curation"
                  className="border border-gray-300 text-gray-800 px-3.5 py-2 rounded-lg text-xs font-medium hover:bg-gray-50"
                >
                  Curate Entities
                </Link>
              )}
              {allowPrepare && (
                <button
                  onClick={handlePrepareAll}
                  disabled={preparing || extracting}
                  className="border border-gray-300 text-gray-800 px-4 py-2 rounded-lg text-xs font-semibold hover:bg-gray-50 transition-colors disabled:opacity-50"
                >
                  {preparing ? 'Preparing AI...' : 'Prepare AI'}
                </button>
              )}
              {canRunExtraction && (
                <button
                  onClick={handleExtractKnowledge}
                  disabled={extracting || preparing}
                  className="bg-gray-900 text-white px-5 py-2 rounded-lg text-xs font-semibold hover:bg-gray-800 transition-colors disabled:opacity-50"
                >
                  {extracting ? 'Extracting...' : 'Extract Knowledge'}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {notice && (
        <div className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 pt-4">
          <div className="bg-gray-100 border border-gray-300 text-gray-900 px-4 py-3 rounded-lg text-sm">
            {notice}
          </div>
        </div>
      )}

      {error && (
        <div className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="bg-gray-100 border border-gray-400 text-gray-900 px-4 py-3 rounded-lg text-sm">
            {error}
          </div>
        </div>
      )}

      <div className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="border-b border-gray-200">
          <nav className="-mb-px flex space-x-8">
            <button
              onClick={() => setActiveTab('entities')}
              className={`${
                activeTab === 'entities'
                  ? 'border-gray-900 text-gray-900'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              } whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm`}
            >
              Entities {entities.length > 0 && `(${entities.length})`}
            </button>
            <button
              onClick={() => setActiveTab('relationships')}
              className={`${
                activeTab === 'relationships'
                  ? 'border-gray-900 text-gray-900'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              } whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm`}
            >
              Relationships {relationships.length > 0 && `(${relationships.length})`}
            </button>
            <button
              onClick={() => setActiveTab('statistics')}
              className={`${
                activeTab === 'statistics'
                  ? 'border-gray-900 text-gray-900'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              } whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm`}
            >
              Statistics
            </button>
          </nav>
        </div>
      </div>

      <div className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {!canViewExtraction ? (
          <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-3 shadow-sm">
            <h2 className="text-sm font-semibold text-gray-900">Document Metadata Summary</h2>
            <p className="text-xs text-gray-600">
              Detailed entity &amp; relationship extraction tables belong to the Knowledge Manager and Administrator curation scope (`extraction.view`). You can still read/download this file, query it via AI Copilot, or explore Knowledge Graph summaries if permitted.
            </p>
            {documentMeta && (
              <dl className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs pt-2">
                <div className="rounded-lg bg-gray-50 p-3 border border-gray-200">
                  <dt className="text-gray-500">Category</dt>
                  <dd className="font-semibold text-gray-900 mt-0.5">{documentMeta.document_category.replace(/_/g, ' ')}</dd>
                </div>
                <div className="rounded-lg bg-gray-50 p-3 border border-gray-200">
                  <dt className="text-gray-500">Processing Status</dt>
                  <dd className="font-semibold text-gray-900 mt-0.5">{documentMeta.processing_status}</dd>
                </div>
                <div className="rounded-lg bg-gray-50 p-3 border border-gray-200">
                  <dt className="text-gray-500">Version</dt>
                  <dd className="font-semibold text-gray-900 mt-0.5">v{documentMeta.version}</dd>
                </div>
              </dl>
            )}
          </div>
        ) : loading ? (
          <div className="text-center text-gray-600 py-12">Loading...</div>
        ) : (
          <>
            {activeTab === 'entities' && (
              <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
                {entities.length === 0 ? (
                  <div className="p-8 text-center text-gray-600">
                    No entities found. Click "Extract Knowledge" to extract entities from this document.
                  </div>
                ) : (
                  <table className="min-w-full">
                    <thead className="bg-gray-50 border-b border-gray-200">
                      <tr>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-900 uppercase tracking-wider">Name</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-900 uppercase tracking-wider">Type</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-900 uppercase tracking-wider">Confidence</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-900 uppercase tracking-wider">Page</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-900 uppercase tracking-wider">Context</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200">
                      {entities.map((entity) => (
                        <tr key={entity.entity_id} className="hover:bg-gray-50">
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div className="text-sm font-medium text-gray-900">{entity.name}</div>
                            <div className="text-xs text-gray-500">{entity.normalized_name}</div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <span className={`px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full ${getEntityTypeColor(entity.entity_type)}`}>
                              {entity.entity_type.replace('_', ' ')}
                            </span>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div className="w-full bg-gray-200 rounded-full h-2">
                              <div
                                className="bg-gray-900 dark:bg-white h-2 rounded-full"
                                style={{ width: `${entity.confidence_score * 100}%` }}
                              ></div>
                            </div>
                            <div className="text-xs text-gray-500 mt-1">{(entity.confidence_score * 100).toFixed(0)}%</div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                            {entity.page_number || '-'}
                          </td>
                          <td className="px-6 py-4 text-sm text-gray-600 max-w-md truncate">
                            {entity.context || '-'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}

            {activeTab === 'relationships' && (
              <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
                {relationships.length === 0 ? (
                  <div className="p-8 text-center text-gray-600">
                    No relationships found. Click "Extract Knowledge" to extract relationships from this document.
                  </div>
                ) : (
                  <table className="min-w-full">
                    <thead className="bg-gray-50 border-b border-gray-200">
                      <tr>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-900 uppercase tracking-wider">Source Entity</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-900 uppercase tracking-wider">Relationship</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-900 uppercase tracking-wider">Target Entity</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-900 uppercase tracking-wider">Confidence</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-900 uppercase tracking-wider">Evidence</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200">
                      {relationships.map((rel) => (
                        <tr key={rel.relationship_id} className="hover:bg-gray-50">
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                            {rel.source_entity_id}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <span className={`px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full ${getRelationshipTypeColor(rel.relationship_type)}`}>
                              {rel.relationship_type.replace('_', ' ')}
                            </span>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                            {rel.target_entity_id}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div className="w-full bg-gray-200 rounded-full h-2">
                              <div
                                className="bg-gray-900 dark:bg-white h-2 rounded-full"
                                style={{ width: `${rel.confidence_score * 100}%` }}
                              ></div>
                            </div>
                            <div className="text-xs text-gray-500 mt-1">{(rel.confidence_score * 100).toFixed(0)}%</div>
                          </td>
                          <td className="px-6 py-4 text-sm text-gray-600 max-w-md truncate">
                            {rel.evidence_text || '-'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}

            {activeTab === 'statistics' && (
              <div className="bg-white rounded-lg border border-gray-200 p-6">
                {!statistics ? (
                  <div className="text-center text-gray-600">
                    No statistics available. Extract knowledge to see statistics.
                  </div>
                ) : (
                  <div className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                      <div className="bg-gray-50 rounded-lg p-4">
                        <div className="text-sm text-gray-600">Total Entities</div>
                        <div className="text-2xl font-semibold text-gray-900">{statistics.entity_count}</div>
                      </div>
                      <div className="bg-gray-50 rounded-lg p-4">
                        <div className="text-sm text-gray-600">Unique Entities</div>
                        <div className="text-2xl font-semibold text-gray-900">{statistics.unique_entity_count}</div>
                      </div>
                      <div className="bg-gray-50 rounded-lg p-4">
                        <div className="text-sm text-gray-600">Relationships</div>
                        <div className="text-2xl font-semibold text-gray-900">{statistics.relationship_count}</div>
                      </div>
                      <div className="bg-gray-50 rounded-lg p-4">
                        <div className="text-sm text-gray-600">Duplicates</div>
                        <div className="text-2xl font-semibold text-gray-900">{statistics.duplicate_count}</div>
                      </div>
                    </div>

                    <div>
                      <h3 className="text-lg font-medium text-gray-900 mb-3">Entity Types</h3>
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                        {Object.entries(statistics.entity_types).map(([type, count]) => (
                          <div key={type} className="flex justify-between bg-gray-50 rounded px-3 py-2">
                            <span className="text-sm text-gray-600">{type.replace('_', ' ')}</span>
                            <span className="text-sm font-medium text-gray-900">{count}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div>
                      <h3 className="text-lg font-medium text-gray-900 mb-3">Relationship Types</h3>
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                        {Object.entries(statistics.relationship_types).map(([type, count]) => (
                          <div key={type} className="flex justify-between bg-gray-50 rounded px-3 py-2">
                            <span className="text-sm text-gray-600">{type.replace('_', ' ')}</span>
                            <span className="text-sm font-medium text-gray-900">{count}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div>
                      <h3 className="text-lg font-medium text-gray-900 mb-3">Confidence Distribution</h3>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="bg-gray-50 rounded-lg p-4">
                          <h4 className="text-sm font-medium text-gray-900 mb-2">Entities</h4>
                          <div className="space-y-2">
                            <div className="flex justify-between">
                              <span className="text-sm text-gray-600">High (≥80%)</span>
                              <span className="text-sm font-medium text-gray-900">{statistics.confidence_distribution.entities.high}</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-sm text-gray-600">Medium (50-79%)</span>
                              <span className="text-sm font-medium text-gray-900">{statistics.confidence_distribution.entities.medium}</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-sm text-gray-600">Low (&lt;50%)</span>
                              <span className="text-sm font-medium text-gray-900">{statistics.confidence_distribution.entities.low}</span>
                            </div>
                          </div>
                        </div>
                        <div className="bg-gray-50 rounded-lg p-4">
                          <h4 className="text-sm font-medium text-gray-900 mb-2">Relationships</h4>
                          <div className="space-y-2">
                            <div className="flex justify-between">
                              <span className="text-sm text-gray-600">High (≥80%)</span>
                              <span className="text-sm font-medium text-gray-900">{statistics.confidence_distribution.relationships.high}</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-sm text-gray-600">Medium (50-79%)</span>
                              <span className="text-sm font-medium text-gray-900">{statistics.confidence_distribution.relationships.medium}</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-sm text-gray-600">Low (&lt;50%)</span>
                              <span className="text-sm font-medium text-gray-900">{statistics.confidence_distribution.relationships.low}</span>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="bg-gray-50 rounded-lg p-4">
                      <div className="flex justify-between">
                        <span className="text-sm text-gray-600">Extraction Time</span>
                        <span className="text-sm font-medium text-gray-900">{statistics.extraction_time_seconds.toFixed(2)}s</span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

export default DocumentDetails;

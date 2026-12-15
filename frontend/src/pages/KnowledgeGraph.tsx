import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { GitBranch, RefreshCw, Search } from 'lucide-react';
import { apiService } from '../services/api';
import { useAuth } from '../context/useAuth';

interface GraphNode {
  id: string;
  name: string;
  type: string;
  document: string;
}

interface GraphEdge {
  from: string;
  to: string;
  type: string;
  evidence: string | null;
}

const NODE_COLORS: Record<string, string> = {
  EQUIPMENT: '#4f46e5',
  COMPONENT: '#0891b2',
  FAILURE: '#dc2626',
  CAUSE: '#ea580c',
  MAINTENANCE_ACTIVITY: '#16a34a',
  INSPECTION: '#9333ea',
  STANDARD: '#db2777',
  REGULATION: '#2563eb',
  LOCATION: '#059669',
};

const KnowledgeGraph: React.FC = () => {
  const { hasPermission } = useAuth();
  const canManageGraph = hasPermission('graph.manage');

  const [query, setQuery] = useState('');
  const [appliedQuery, setAppliedQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [nodes, setNodes] = useState<GraphNode[]>([]);
  const [edges, setEdges] = useState<GraphEdge[]>([]);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [syncNotice, setSyncNotice] = useState('');
  const [error, setError] = useState('');

  const loadGraph = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiService.getWorkspaceGraph({
        q: appliedQuery || undefined,
      });
      setNodes(data.nodes);
      setEdges(data.edges);
      setSelectedNodeId((prev) =>
        prev && data.nodes.some((n) => n.id === prev) ? prev : data.nodes[0]?.id || null
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load knowledge graph');
    } finally {
      setLoading(false);
    }
  }, [appliedQuery]);

  useEffect(() => {
    loadGraph();
  }, [loadGraph]);

  const handleSyncNeo4j = async () => {
    setSyncing(true);
    setSyncNotice('');
    setError('');
    try {
      await apiService.syncGraphAll();
      setSyncNotice('Knowledge graph synchronized with Neo4j successfully.');
      await loadGraph();
    } catch (err) {
      setSyncNotice(
        err instanceof Error ? `Neo4j sync skipped/unavailable: ${err.message}` : 'Neo4j sync unavailable'
      );
    } finally {
      setSyncing(false);
    }
  };

  const entityTypes = useMemo(
    () => Array.from(new Set(nodes.map((n) => n.type))).sort(),
    [nodes]
  );

  const visibleNodes = useMemo(() => {
    const filtered = typeFilter ? nodes.filter((n) => n.type === typeFilter) : nodes;
    return filtered.slice(0, 36);
  }, [nodes, typeFilter]);

  const visibleNodeMap = useMemo(() => {
    const map = new Map<string, GraphNode>();
    visibleNodes.forEach((n) => map.set(n.id, n));
    return map;
  }, [visibleNodes]);

  const visibleEdges = useMemo(
    () => edges.filter((e) => visibleNodeMap.has(e.from) && visibleNodeMap.has(e.to)),
    [edges, visibleNodeMap]
  );

  const positionedNodes = useMemo(() => {
    const count = visibleNodes.length;
    const cx = 360;
    const cy = 220;
    const outerRadius = 165;
    const innerRadius = 85;
    return visibleNodes.map((node, index) => {
      const isInner = count > 14 && index % 3 === 0;
      const radius = count === 1 ? 0 : isInner ? innerRadius : outerRadius;
      const angle = (2 * Math.PI * index) / Math.max(count, 1) - Math.PI / 2;
      return {
        ...node,
        x: cx + radius * Math.cos(angle),
        y: cy + radius * Math.sin(angle),
        color: NODE_COLORS[node.type] || '#4b5563',
      };
    });
  }, [visibleNodes]);

  const positionLookup = useMemo(() => {
    const map = new Map<string, { x: number; y: number }>();
    positionedNodes.forEach((n) => map.set(n.id, { x: n.x, y: n.y }));
    return map;
  }, [positionedNodes]);

  const selectedNode = useMemo(
    () => nodes.find((n) => n.id === selectedNodeId) || null,
    [nodes, selectedNodeId]
  );

  const connectedEdges = useMemo(() => {
    if (!selectedNode) return [];
    return edges.filter((e) => e.from === selectedNode.id || e.to === selectedNode.id);
  }, [edges, selectedNode]);

  const nodeNameById = useMemo(() => {
    const map = new Map<string, string>();
    nodes.forEach((n) => map.set(n.id, n.name));
    return map;
  }, [nodes]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Knowledge Graph</h1>
          <p className="text-sm text-gray-600 mt-1">
            Explore connected equipment, components, failure causes, and compliance links across your documents.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {canManageGraph && (
            <button
              type="button"
              onClick={handleSyncNeo4j}
              disabled={syncing}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-300 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
            >
              <GitBranch className="h-3.5 w-3.5" aria-hidden="true" />
              {syncing ? 'Syncing...' : 'Sync Neo4j'}
            </button>
          )}
          <button
            type="button"
            onClick={loadGraph}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-300 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            Refresh
          </button>
        </div>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          setAppliedQuery(query.trim());
        }}
        className="bg-white rounded-xl border border-gray-200 p-4 flex flex-col md:flex-row gap-3"
      >
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter entities by name or document..."
            aria-label="Filter knowledge graph entities"
            className="w-full pl-9 pr-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          aria-label="Filter by entity type"
          className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
        >
          <option value="">All Entity Types ({nodes.length})</option>
          {entityTypes.map((t) => (
            <option key={t} value={t}>
              {t.replace(/_/g, ' ')}
            </option>
          ))}
        </select>
        <button
          type="submit"
          className="px-4 py-2 bg-gray-900 text-white rounded-lg text-sm font-medium hover:bg-gray-800"
        >
          Filter
        </button>
      </form>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
          {error}
        </div>
      )}
      {syncNotice && (
        <div className="bg-indigo-50 border border-indigo-200 text-indigo-700 px-4 py-3 rounded-lg text-sm">
          {syncNotice}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-xl border border-gray-200 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs text-gray-500 mb-3">
            <span>
              Showing {visibleNodes.length} of {nodes.length} nodes &bull; {visibleEdges.length} relationships
            </span>
            <span>Click a node to inspect connections</span>
          </div>

          {loading ? (
            <div className="h-[420px] flex items-center justify-center text-sm text-gray-500">
              Loading graph topology...
            </div>
          ) : positionedNodes.length === 0 ? (
            <div className="h-[420px] flex flex-col items-center justify-center text-center px-6 space-y-2">
              <p className="text-sm font-medium text-gray-900">No graph entities extracted yet</p>
              <p className="text-xs text-gray-500 max-w-md">
                Upload a document in Documents and click Prepare AI or Extract Knowledge to populate connected industrial entities.
              </p>
            </div>
          ) : (
            <svg
              viewBox="0 0 720 440"
              role="img"
              aria-label="Interactive knowledge graph visualization"
              className="w-full h-[420px] rounded-lg bg-gray-50 border border-gray-200"
            >
              {visibleEdges.map((edge, idx) => {
                const src = positionLookup.get(edge.from);
                const dst = positionLookup.get(edge.to);
                if (!src || !dst) return null;
                const isHighlighted =
                  selectedNodeId && (edge.from === selectedNodeId || edge.to === selectedNodeId);
                return (
                  <g key={`${edge.from}-${edge.to}-${idx}`}>
                    <line
                      x1={src.x}
                      y1={src.y}
                      x2={dst.x}
                      y2={dst.y}
                      stroke={isHighlighted ? '#4f46e5' : '#94a3b8'}
                      strokeOpacity={isHighlighted ? 0.9 : 0.35}
                      strokeWidth={isHighlighted ? 2.2 : 1.2}
                    />
                  </g>
                );
              })}

              {positionedNodes.map((node) => {
                const isSelected = node.id === selectedNodeId;
                const shortLabel = node.name.length > 18 ? `${node.name.slice(0, 16)}..` : node.name;
                return (
                  <g
                    key={node.id}
                    onClick={() => setSelectedNodeId(node.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedNodeId(node.id);
                      }
                    }}
                    tabIndex={0}
                    role="button"
                    aria-label={`${node.name} (${node.type})`}
                    className="cursor-pointer focus:outline-none"
                  >
                    <circle
                      cx={node.x}
                      cy={node.y}
                      r={isSelected ? 17 : 12}
                      fill={node.color}
                      stroke={isSelected ? '#111827' : '#ffffff'}
                      strokeWidth={isSelected ? 3 : 2}
                    />
                    <text
                      x={node.x}
                      y={node.y + 24}
                      textAnchor="middle"
                      fontSize="10"
                      fontWeight={isSelected ? '700' : '500'}
                      fill="currentColor"
                      className="text-gray-800 dark:text-gray-200 select-none"
                    >
                      {shortLabel}
                    </text>
                  </g>
                );
              })}
            </svg>
          )}
        </div>

        <aside className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm space-y-4">
          <h2 className="text-sm font-bold text-gray-900 border-b border-gray-200 pb-2">
            Entity Inspector
          </h2>

          {!selectedNode ? (
            <p className="text-xs text-gray-500">Select a node on the canvas to inspect relationships and evidence.</p>
          ) : (
            <div className="space-y-4">
              <div>
                <div className="text-base font-semibold text-gray-900">{selectedNode.name}</div>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700">
                    {selectedNode.type.replace(/_/g, ' ')}
                  </span>
                </div>
                <p className="text-xs text-gray-500 mt-2">
                  Source document: <span className="font-medium text-gray-800">{selectedNode.document}</span>
                </p>
              </div>

              <div className="space-y-2">
                <h3 className="text-xs font-semibold text-gray-600 uppercase">
                  Connections ({connectedEdges.length})
                </h3>
                {connectedEdges.length === 0 ? (
                  <p className="text-xs text-gray-500">No direct relationships recorded for this entity.</p>
                ) : (
                  <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                    {connectedEdges.map((edge, idx) => {
                      const isOutgoing = edge.from === selectedNode.id;
                      const peerId = isOutgoing ? edge.to : edge.from;
                      const peerName = nodeNameById.get(peerId) || peerId;
                      return (
                        <div key={`${edge.from}-${edge.to}-${idx}`} className="p-2.5 rounded-lg bg-gray-50 border border-gray-200 text-xs space-y-1">
                          <div className="font-semibold text-indigo-700">
                            {isOutgoing ? `→ ${edge.type.replace(/_/g, ' ')}` : `← ${edge.type.replace(/_/g, ' ')}`}
                          </div>
                          <button
                            type="button"
                            onClick={() => setSelectedNodeId(peerId)}
                            className="font-medium text-gray-900 hover:text-indigo-600 hover:underline text-left"
                          >
                            {peerName}
                          </button>
                          {edge.evidence && (
                            <p className="text-[11px] text-gray-500 line-clamp-2">{edge.evidence}</p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
};

export default KnowledgeGraph;

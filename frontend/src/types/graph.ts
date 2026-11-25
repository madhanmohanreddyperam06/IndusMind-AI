/** Knowledge Graph Type Definitions */

export interface GraphNode {
  id: string;
  labels: string[];
  properties: Record<string, any>;
}

export interface GraphRelationship {
  id: string;
  type: string;
  source: string;
  target: string;
  properties: Record<string, any>;
}

export interface GraphPath {
  nodes: GraphNode[];
  relationships: GraphRelationship[];
  length: number;
}

export interface Subgraph {
  nodes: GraphNode[];
  relationships: GraphRelationship[];
  center_node: string;
  depth: number;
}

export interface EntityConnections {
  entity_id: string;
  entity_name: string;
  connections: {
    has_component: GraphNode[];
    failed_due_to: GraphNode[];
    caused_by: GraphNode[];
    performed_on: GraphNode[];
    performed_by: GraphNode[];
    inspects: GraphNode[];
    references: GraphNode[];
    applies_to: GraphNode[];
    located_in: GraphNode[];
    assigned_to: GraphNode[];
    recorded_in: GraphNode[];
  };
}

export interface EntityHistory {
  entity_id: string;
  entity_name: string;
  maintenance: GraphNode[];
  failures: GraphNode[];
  inspections: GraphNode[];
  vendors: GraphNode[];
  standards: GraphNode[];
  documents: GraphNode[];
  personnel: GraphNode[];
}

export interface GraphStatistics {
  total_nodes: number;
  total_relationships: number;
  node_types: Record<string, number>;
  relationship_types: Record<string, number>;
  average_degree: number;
  connected_components: number;
}

export interface SyncStatus {
  document_id: string;
  status: 'pending' | 'in_progress' | 'completed' | 'failed';
  nodes_synced: number;
  relationships_synced: number;
  error_message?: string;
  started_at?: string;
  completed_at?: string;
}

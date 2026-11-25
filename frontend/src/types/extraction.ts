/** Knowledge Extraction Type Definitions */

export interface Entity {
  id: number;
  entity_type: string;
  entity_name: string;
  normalized_name: string;
  confidence: number;
  document_id: number;
  page_number?: number;
  context?: string;
  metadata?: Record<string, any>;
  created_at: string;
}

export interface ExtractedEntity {
  id: number;
  entity_type: string;
  entity_name: string;
  normalized_name: string;
  confidence: number;
  document_id: number;
  page_number?: number;
  context?: string;
}

export interface EntityAlias {
  id: number;
  entity_id: number;
  alias: string;
  confidence: number;
  source: string;
}

export interface EntityOccurrence {
  id: number;
  entity_id: number;
  document_id: number;
  page_number?: number;
  position_start?: number;
  position_end?: number;
  context?: string;
  confidence: number;
}

export interface Relationship {
  id: number;
  relationship_type: string;
  source_entity_id: number;
  target_entity_id: number;
  confidence: number;
  document_id: number;
  page_number?: number;
  context?: string;
  metadata?: Record<string, any>;
  created_at: string;
}

export interface ExtractedRelationship {
  id: number;
  relationship_type: string;
  source_entity_id: number;
  target_entity_id: number;
  source_entity_name: string;
  target_entity_name: string;
  confidence: number;
  document_id: number;
  page_number?: number;
  context?: string;
}

export interface RelationshipEvidence {
  id: number;
  relationship_id: number;
  document_id: number;
  page_number?: number;
  context?: string;
  confidence: number;
}

export interface ExtractionResult {
  document_id: number;
  entities: Entity[];
  relationships: Relationship[];
  processing_time_ms: number;
  timestamp: string;
}

export interface ExtractionStatistics {
  total_entities: number;
  total_relationships: number;
  entity_types: Record<string, number>;
  relationship_types: Record<string, number>;
  average_confidence: number;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

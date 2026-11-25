/** RAG Engine Type Definitions */

export interface Citation {
  document_id: string;
  chunk_id: string;
  confidence: number;
  text?: string;
}

export interface ConfidenceScores {
  overall: number;
  evidence: number;
  retrieval: number;
  reasoning: number;
}

export interface GenerationStatistics {
  processing_time_ms: number;
  prompt_tokens: number;
  completion_tokens: number;
  total_tokens: number;
  context_size: number;
  evidence_count: number;
  citation_count: number;
  provider: string;
}

export interface GenerationResponse {
  answer: string;
  summary?: string;
  confidence: ConfidenceScores;
  citations: Citation[];
  statistics: GenerationStatistics;
  supporting_documents?: string[];
  related_entities?: string[];
  related_relationships?: string[];
  follow_up_questions?: string[];
  conversation_id?: string;
}

export interface GenerationRequest {
  question: string;
  context_package: {
    question: string;
    retrieved_chunks: Array<{
      chunk_id: string;
      document_id: string;
      text: string;
      score: number;
      page_number?: number;
      section?: string;
    }>;
    entities?: Array<{
      name: string;
      type: string;
      confidence: number;
    }>;
    relationships?: Array<{
      source: string;
      target: string;
      type: string;
      confidence: number;
    }>;
    graph_context?: {
      graph_density: number;
      node_count: number;
      edge_count: number;
    };
  };
  conversation_id?: string;
  provider?: string;
  temperature?: number;
  max_tokens?: number;
}

export interface Conversation {
  conversation_id: string;
  user_id?: number;
  title?: string;
  status: string;
  metadata?: Record<string, any>;
  created_at: string;
  updated_at: string;
  message_count: number;
}

export interface Message {
  id: number;
  conversation_id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  metadata?: Record<string, any>;
  tokens?: number;
  created_at: string;
}

export interface ProviderInfo {
  name: string;
  type: string;
  available: boolean;
  model?: string;
  capabilities: string[];
}

export interface HealthCheckResponse {
  status: 'healthy' | 'unhealthy';
  providers: Record<string, boolean>;
  database: boolean;
  timestamp: number;
}

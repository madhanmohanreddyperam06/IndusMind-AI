/** Document Type Definitions */

export interface Document {
  id: number;
  filename: string;
  original_filename: string;
  file_path: string;
  file_size: number;
  mime_type: string;
  document_type: string;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  uploaded_at: string;
  processed_at?: string;
  metadata?: Record<string, any>;
  page_count?: number;
  text_length?: number;
}

export interface ProcessedDocument {
  id: number;
  document_id: number;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  processing_started_at?: string;
  processing_completed_at?: string;
  error_message?: string;
  page_count?: number;
  text_length?: number;
  table_count?: number;
  image_count?: number;
  extracted_text?: string;
  metadata?: Record<string, any>;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface DocumentUploadResponse {
  document_id: number;
  filename: string;
  status: string;
  message: string;
}

export interface ProcessingStatus {
  document_id: number;
  status: string;
  progress: number;
  current_step: string;
  error_message?: string;
}

export interface ProcessingEvent {
  id: number;
  document_id: number;
  event_type: string;
  status: string;
  message: string;
  timestamp: string;
  metadata?: Record<string, any>;
}

export interface ProcessingTimeline {
  document_id: number;
  events: ProcessingEvent[];
  total_duration_ms?: number;
}

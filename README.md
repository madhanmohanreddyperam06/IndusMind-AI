# IndusMind AI - Industrial Knowledge Intelligence Platform

![React](https://img.shields.io/badge/React-18-61DAFB?style=flat-square&logo=react)
![Python](https://img.shields.io/badge/Python-3.11-3776AB?style=flat-square&logo=python)
![FastAPI](https://img.shields.io/badge/FastAPI-0.115.0-009688?style=flat-square&logo=fastapi)
![MySQL](https://img.shields.io/badge/MySQL-8.0-4479A1?style=flat-square&logo=mysql)
![License](https://img.shields.io/badge/License-MIT-green?style=flat-square)

An enterprise-grade AI-powered platform for industrial document intelligence, knowledge graph construction, and intelligent engineering assistance.

## Overview

IndusMind AI is designed to ingest industrial documents (PDFs, manuals, maintenance records, inspection reports, SOPs, work orders, P&IDs, scanned documents, spreadsheets, etc.), extract structured knowledge, build a Knowledge Graph, create vector embeddings, and provide AI-powered search and intelligent engineering assistance.

## Tech Stack

### Frontend
- **Framework**: React 18 with TypeScript
- **Build Tool**: Vite
- **Styling**: Tailwind CSS
- **Routing**: React Router v6
- **State Management**: TanStack Query
- **HTTP Client**: Axios
- **Icons**: Lucide React
- **Graph Visualization**: React Flow (future)

### Backend
- **Framework**: FastAPI 0.115.0
- **Server**: Uvicorn 0.32.0
- **Validation**: Pydantic v2.9.0
- **ORM**: SQLAlchemy 2.0
- **Migrations**: Alembic
- **Security**: JWT, bcrypt, cryptography

### Document Processing
- **PDF Parsing**: pdfplumber 0.10.3
- **DOCX Parsing**: python-docx 1.1.0
- **Excel/CSV**: pandas 2.2.3, openpyxl 3.1.2
- **OCR**: PaddleOCR 2.7.0.3 (primary), pytesseract 0.3.10 (fallback) - commented out due to dependency issues
- **Image Processing**: Pillow 10.1.0

### NLP & Knowledge Extraction
- **NLP Framework**: spaCy 3.7.2
- **Language Model**: en-core-web-sm 3.7.1
- **Entity Extraction**: Rule-based, pattern matching, dictionary matching, spaCy NER
- **Relationship Extraction**: Proximity-based, keyword-driven extraction

### Databases
- **MySQL**: Relational data storage
- **Neo4j**: Knowledge graph storage
- **Qdrant**: Vector embeddings and similarity search

### Storage
- **MinIO**: Object storage for documents and files
- **Local Storage**: Current file storage implementation

### Containerization
- **Docker**: Containerization
- **Docker Compose**: Multi-container orchestration

## Project Structure

```
industrial-knowledge-intelligence/
├── frontend/              # React frontend application
│   ├── src/
│   │   ├── components/    # Reusable components
│   │   ├── pages/         # Page components (Dashboard, Documents, etc.)
│   │   ├── pages/admin/   # Admin pages (Users, Roles, Permissions, Audit Logs)
│   │   ├── layouts/       # Layout components
│   │   ├── hooks/         # Custom React hooks
│   │   ├── services/      # API services
│   │   ├── contexts/      # React contexts
│   │   ├── routes/        # Route configurations
│   │   ├── assets/        # Static assets
│   │   ├── styles/        # Global styles
│   │   ├── types/         # TypeScript type definitions
│   │   └── utils/         # Utility functions
│   ├── package.json
│   └── vite.config.ts
├── backend/               # FastAPI backend application
│   ├── app/
│   │   ├── api/           # API endpoints
│   │   │   └── v1/        # API version 1
│   │   │       ├── auth.py
│   │   │       ├── rbac.py
│   │   │       └── documents.py
│   │   ├── config/        # Configuration settings
│   │   ├── core/          # Core functionality (security, logging, deps)
│   │   ├── database/      # Database configuration
│   │   ├── models/        # SQLAlchemy models
│   │   ├── modules/       # Feature modules
│   │   │   ├── auth/      # Authentication module
│   │   │   ├── admin/     # Admin module (RBAC)
│   │   │   ├── document/  # Document management module
│   │   │   ├── document_processing/  # Document Intelligence Pipeline
│   │   │   ├── knowledge_extraction/  # Knowledge Extraction Engine
│   │   │   ├── knowledge_graph/          # Knowledge Graph Layer
│   │   │   ├── embedding_pipeline/       # Semantic Retrieval Layer
│   │   │   ├── hybrid_retrieval/         # Hybrid Retrieval Engine
│   │   │   └── rag_engine/               # RAG Generation Engine
│   │   ├── repositories/  # Data access layer
│   │   ├── middleware/    # Custom middleware
│   │   ├── utils/         # Utility functions
│   │   ├── storage/       # Storage configuration
│   │   ├── logs/          # Application logs
│   │   └── tests/         # Application tests
│   ├── main.py
│   └── requirements.txt
├── docker/                # Docker configuration files
│   ├── backend.Dockerfile
│   └── frontend.Dockerfile
├── docs/                  # Documentation
├── datasets/              # Sample datasets
├── scripts/               # Utility scripts
├── tests/                 # Integration tests
├── docker-compose.yml     # Docker Compose configuration
├── .env.example           # Environment variables template
├── .gitignore             # Git ignore rules
└── README.md              # This file
```

## Getting Started

### Prerequisites

- Docker and Docker Compose
- Node.js 18+ (for local development)
- Python 3.11 (for local development)
- Docker Desktop must be running for containerized services

### Using Docker Compose (Recommended)

1. Clone the repository:
```bash
git clone <repository-url>
cd industrial-knowledge-intelligence
```

2. Create environment file:
```bash
cp .env.example .env
```

3. Start all services:
```bash
docker-compose up -d
```

4. Access the application:
- Frontend: http://localhost:3000
- Backend API: http://localhost:8000
- API Documentation: http://localhost:8000/docs
- Neo4j Browser: http://localhost:7474
- Qdrant Dashboard: http://localhost:6333/dashboard

5. Stop services:
```bash
docker-compose down
```

### Local Development with Docker Services

For local development, you can run the backend and frontend locally while using Docker for the database services:

1. Start Docker Desktop

2. Start only the database services:
```bash
docker-compose up -d mysql neo4j qdrant minio
```

3. Backend Setup:
```bash
cd backend
python -m venv venv
venv\Scripts\activate  # On Windows: venv\Scripts\activate
pip install -r requirements.txt
python main.py
```

4. Frontend Setup:
```bash
cd frontend
npm install
npm run dev
```

5. Access the application:
- Frontend: http://localhost:3000
- Backend API: http://localhost:8000
- API Documentation: http://localhost:8000/docs
- Neo4j Browser: http://localhost:7474 (username: neo4j, password: indusmind123)
- Qdrant Dashboard: http://localhost:6333/dashboard

### Service Configuration

The application requires the following services to be running:

- **MySQL** (port 3306): Primary database for application data
- **Neo4j** (ports 7474, 7687): Knowledge graph storage
  - Username: `neo4j`
  - Password: `indusmind123`
  - HTTP: http://localhost:7474
  - Bolt: bolt://localhost:7687
- **Qdrant** (ports 6333, 6334): Vector database for semantic search
  - HTTP: http://localhost:6333
  - gRPC: http://localhost:6334
- **MinIO** (ports 9000, 9001): Object storage for documents
  - Console: http://localhost:9001
  - Access Key: `minioadmin`
  - Secret Key: `minioadmin`

### Troubleshooting

**Neo4j Connection Failed:**
- Ensure Neo4j container is running: `docker ps`
- Check Neo4j logs: `docker logs indusmind-neo4j`
- Verify Neo4j is accessible: http://localhost:7474
- Note: Neo4j password cannot be "neo4j" (default), use "indusmind123"

**Qdrant Connection Failed:**
- Ensure Qdrant container is running: `docker ps`
- Check Qdrant logs: `docker logs indusmind-qdrant`
- Verify Qdrant is accessible: http://localhost:6333/dashboard

**Docker Desktop Not Running:**
- Start Docker Desktop from Windows Start menu
- Wait for Docker to fully initialize before running docker-compose commands
- Check Docker status: `docker ps`

**Backend Startup Issues:**
- Ensure all database services are running
- Check backend logs for specific error messages
- Verify environment variables in `.env` file
- Ensure Python dependencies are installed: `pip install -r requirements.txt`
- **Important**: Use Python 3.11 for local development (standardized across Docker and local environments)

## Available Endpoints

### Backend API

#### Authentication
- `POST /api/v1/auth/register` - User registration
- `POST /api/v1/auth/login` - User login (JWT token)
- `GET /api/v1/auth/me` - Get current user info

#### RBAC & Admin
- `GET /api/v1/users` - List all users
- `POST /api/v1/users` - Create new user
- `GET /api/v1/users/{id}` - Get user by ID
- `PATCH /api/v1/users/{id}` - Update user
- `DELETE /api/v1/users/{id}` - Delete user
- `GET /api/v1/roles` - List all roles
- `POST /api/v1/roles` - Create new role
- `GET /api/v1/roles/{id}` - Get role by ID
- `PATCH /api/v1/roles/{id}` - Update role
- `DELETE /api/v1/roles/{id}` - Delete role
- `GET /api/v1/permissions` - List all permissions
- `POST /api/v1/permissions` - Create new permission
- `GET /api/v1/audit-logs` - List audit logs
- `GET /api/v1/audit-logs/{id}` - Get audit log by ID

#### Document Management
- `POST /api/v1/documents/upload` - Upload a single document
- `POST /api/v1/documents/upload/multiple` - Upload multiple documents
- `GET /api/v1/documents` - List documents with pagination, filtering, and sorting
- `GET /api/v1/documents/{id}` - Get document by ID
- `GET /api/v1/documents/{id}/download` - Download document file
- `PATCH /api/v1/documents/{id}` - Update document metadata
- `DELETE /api/v1/documents/{id}` - Soft delete document
- `GET /api/v1/documents/search/query` - Search documents by filename

#### Document Processing (Code written, commented out in main.py)
- `POST /api/v1/document-processing/process/{document_id}` - Process a document
- `POST /api/v1/document-processing/process-all` - Process all uploaded documents
- `GET /api/v1/document-processing/status/{document_id}` - Get processing status
- `GET /api/v1/document-processing/result/{document_id}` - Get processed document
- `GET /api/v1/document-processing/statistics/{document_id}` - Get document statistics

#### Knowledge Extraction (Code written, commented out in main.py)
- `POST /api/v1/knowledge-extraction/entities/{document_id}` - Extract entities from document
- `POST /api/v1/knowledge-extraction/relationships/{document_id}` - Extract relationships from document
- `POST /api/v1/knowledge-extraction/process/{document_id}` - Run full extraction pipeline
- `GET /api/v1/knowledge-extraction/entities/{document_id}` - Get extracted entities
- `GET /api/v1/knowledge-extraction/relationships/{document_id}` - Get extracted relationships
- `GET /api/v1/knowledge-extraction/statistics/{document_id}` - Get extraction statistics
- `GET /api/v1/knowledge-extraction/status/{document_id}` - Get extraction status
- `DELETE /api/v1/knowledge-extraction/{document_id}` - Delete extraction data

#### Knowledge Graph (Code written, commented out in main.py)
- `GET /api/v1/graph/health` - Graph health check
- `GET /api/v1/graph/statistics` - Overall graph statistics
- `GET /api/v1/graph/statistics/node/{entity_id}` - Node-specific statistics
- `GET /api/v1/graph/node/{entity_id}` - Get node by entity ID
- `POST /api/v1/graph/search` - Search for nodes by name
- `GET /api/v1/graph/nodes/{entity_type}` - Get nodes by type
- `POST /api/v1/graph/neighbors` - Get neighbors of a node
- `POST /api/v1/graph/path` - Find shortest path between nodes
- `POST /api/v1/graph/subgraph` - Get subgraph around a node
- `GET /api/v1/graph/equipment/{entity_id}/connections` - Get equipment connections
- `GET /api/v1/graph/entity/{entity_id}/maintenance` - Get maintenance history
- `GET /api/v1/graph/entity/{entity_id}/failures` - Get failures
- `GET /api/v1/graph/entity/{entity_id}/inspections` - Get inspections
- `GET /api/v1/graph/entity/{entity_id}/vendors` - Get vendors
- `GET /api/v1/graph/entity/{entity_id}/standards` - Get standards
- `GET /api/v1/graph/entity/{entity_id}/documents` - Get connected documents
- `GET /api/v1/graph/entity/{entity_id}/personnel` - Get connected personnel
- `POST /api/v1/graph/sync/document/{document_id}` - Synchronize document to graph
- `POST /api/v1/graph/sync/all` - Synchronize all documents to graph
- `POST /api/v1/graph/rebuild` - Rebuild entire graph
- `GET /api/v1/graph/sync/status/{document_id}` - Get synchronization status
- `POST /api/v1/graph/initialize` - Initialize graph indexes and constraints
- `DELETE /api/v1/graph/clear` - Clear all graph data

#### Embeddings (Code written, commented out in main.py)
- `GET /api/v1/embeddings/health` - Embedding pipeline health check
- `POST /api/v1/embeddings/chunk` - Chunk document into semantic chunks
- `POST /api/v1/embeddings/generate` - Generate embedding for text
- `POST /api/v1/embeddings/generate/batch` - Generate embeddings for multiple texts
- `GET /api/v1/embeddings/model/info` - Get embedding model information
- `POST /api/v1/embeddings/collections` - Create Qdrant collection
- `GET /api/v1/embeddings/collections` - List all Qdrant collections
- `DELETE /api/v1/embeddings/collections/{collection_name}` - Delete Qdrant collection
- `POST /api/v1/embeddings/index/document/{document_id}` - Index document into Qdrant
- `POST /api/v1/embeddings/index/all` - Index all documents into Qdrant
- `POST /api/v1/embeddings/reindex/{document_id}` - Re-index document with new strategy
- `DELETE /api/v1/embeddings/document/{document_id}` - Delete document vectors
- `GET /api/v1/embeddings/sync/status/{document_id}` - Get synchronization status
- `GET /api/v1/embeddings/sync/status/all` - Get all synchronization statuses
- `POST /api/v1/embeddings/search` - Semantic search with metadata filtering
- `POST /api/v1/embeddings/recommend` - Recommend similar chunks
- `GET /api/v1/embeddings/statistics` - Get embedding pipeline statistics
- `DELETE /api/v1/embeddings/clear` - Clear all vectors from collection
- `POST /api/v1/embeddings/cache/clear` - Clear embedding cache

#### Hybrid Retrieval (Code written, commented out in main.py)
- `POST /api/v1/retrieval/query` - Execute hybrid retrieval query from multiple sources
- `POST /api/v1/retrieval/context` - Generate structured context package for RAG
- `POST /api/v1/retrieval/analyze` - Analyze query for intent and entities
- `POST /api/v1/retrieval/expand` - Expand query with industrial terminology
- `GET /api/v1/retrieval/health` - Health check for all retrieval components
- `GET /api/v1/retrieval/statistics` - Get retrieval statistics
- `GET /api/v1/retrieval/config` - Get default configuration
- `POST /api/v1/retrieval/test` - Test retrieval with specified sources
- `POST /api/v1/retrieval/debug` - Debug retrieval with detailed intermediate results

#### RAG Engine (Code written, commented out in main.py)
- `POST /api/v1/rag/generate` - Generate AI answer using RAG
- `POST /api/v1/rag/generate/stream` - Generate AI answer with streaming
- `POST /api/v1/rag/summarize` - Summarize text
- `POST /api/v1/rag/structured` - Generate structured output
- `POST /api/v1/rag/conversation/start` - Start a new conversation
- `POST /api/v1/rag/conversation/message` - Add message to conversation
- `GET /api/v1/rag/conversation/{id}` - Get conversation details
- `DELETE /api/v1/rag/conversation/{id}` - Delete conversation
- `GET /api/v1/rag/providers` - Get available LLM providers
- `GET /api/v1/rag/config` - Get RAG engine configuration
- `GET /api/v1/rag/health` - Health check for RAG engine
- `POST /api/v1/rag/debug` - Debug generation with detailed information

#### System
- `GET /` - Root endpoint with service information
- `GET /health` - Health check endpoint
- `GET /docs` - Swagger API documentation
- `GET /redoc` - ReDoc API documentation

### Frontend Pages

- **Landing** - Platform overview and feature showcase
- **Sign In / Sign Up** - Authentication pages
- **Dashboard** - Role-based dashboard with KPI widgets (Super Administrator, Administrator, Knowledge Manager, Analyst, Contributor, Viewer)
- **Documents** - Document management and processing
- **Document Details** - Knowledge extraction viewer with Entities, Relationships, and Statistics tabs
- **Knowledge Graph** - Interactive knowledge graph visualization (placeholder - needs implementation)
- **AI Copilot** - AI-powered engineering assistant (placeholder - needs implementation)
- **Maintenance** - Maintenance records and schedules (placeholder - needs implementation)
- **Compliance** - Compliance monitoring and reporting (placeholder - needs implementation)
- **Settings** - Application settings and configuration (placeholder - needs implementation)
- **Profile** - User profile management
- **Admin** - Admin management pages:
  - Users - User management
  - Roles - Role management
  - Permissions - Permission management
  - Audit Logs - Audit log viewer

## Implementation Status & Audit Summary

Below is the verified status of the IndusMind AI codebase after full repository audit (Updated: October 4, 2026):

|| Domain | Feature / Module | Status | Description & Details |
||---|---|---|---|
|| **Backend Core** | Auth & User Management | ✅ **Completed** | Full JWT Auth, user registration (`/auth/register`), login (`/auth/login`), profile (`/auth/me`), password hashing (bcrypt), security middleware. Active on port 8000. |
|| **Backend Core** | RBAC & Admin Module | ✅ **Completed** | Role-based access control, user management, role management, permission management, audit logging. Admin UI fully implemented. |
|| **Backend Module** | Document Management | ✅ **Completed & Active** | Complete models, schemas, repositories, storage handler, REST API (`/documents`). Active in `main.py`. |
|| **Backend Module** | Document Processing | ✅ **Code Written** | Parsers for PDF (`pdfplumber`), DOCX (`python-docx`), Excel/CSV (`pandas`, `openpyxl`), Image (`Pillow`), layout analysis, table/image extraction, normalizer. *(Commented out in `main.py` - requires activation)* |
|| **Backend Module** | Knowledge Extraction Engine | ✅ **Code Written** | 21 entity extractors, 11 relationship extractors, spaCy NLP rules, parallel entity & relationship orchestrators, confidence scoring & deduplication. *(Commented out in `main.py` - requires activation)* |
|| **Backend Module** | Knowledge Graph Layer | ✅ **Code Written** | Production Neo4j integration, MySQL-to-Neo4j graph builder, incremental/full graph sync, shortest path, subgraph traversals & entity query engine. *(Commented out in `main.py` - requires activation)* |
|| **Backend Module** | Semantic Retrieval / Embeddings | ✅ **Code Written** | Semantic chunker, BAAI/bge-small-en-v1.5 embedding generator (SentenceTransformers), Qdrant vector database sync, HNSW vector search with metadata filters. *(Commented out in `main.py` - requires activation)* |
|| **Backend Module** | Hybrid Retrieval Engine | ✅ **Code Written** | Query analyzer & expander, multi-source parallel retriever (Vector + Graph + BM25 Keyword + Metadata), evidence merger, deduplicator, ranking engine. *(Commented out in `main.py` - requires activation)* |
|| **Backend Module** | RAG Generation Engine | ✅ **Code Written** | LLM provider abstraction (Google Gemini with streaming, OpenAI, Ollama, Mock), prompt builder, citation manager, hallucination guard, confidence estimator, multi-turn conversation tracking. *(Commented out in `main.py` - requires activation)* |
|| **Frontend UI** | Landing & Auth Screens | ✅ **Completed** | Full landing page (`Landing.tsx`), Sign In (`SignIn.tsx`), Sign Up (`SignUp.tsx`), User Profile (`Profile.tsx`). |
|| **Frontend UI** | Document Management | ✅ **Completed** | Complete document workspace (`Documents.tsx`) with filtering, pagination, upload modal, process document trigger, document statistics modal, download, and delete. |
|| **Frontend UI** | Document Details & Extraction | ✅ **Completed** | Tabbed document viewer (`DocumentDetails.tsx`) displaying overview, extracted entities with type filtering & confidence badges, extracted relationships, and statistics. |
|| **Frontend UI** | Dashboard Page | ✅ **Completed** | Role-based dashboard (`Dashboard.tsx`) with KPI widgets for Super Administrator, Administrator, Knowledge Manager, Analyst, Contributor, and Viewer roles. |
|| **Frontend UI** | Admin Management Pages | ✅ **Completed** | Full admin UI for Users (`Users.tsx`), Roles (`Roles.tsx`), Permissions (`Permissions.tsx`), and Audit Logs (`AuditLogs.tsx`). |
|| **Frontend UI** | Knowledge Graph Visualization | ⏳ **Pending / Placeholder** | `KnowledgeGraph.tsx` contains placeholder heading. *Requires UI integration with graph library (React Flow / Cytoscape) connected to `/graph/*` APIs.* |
|| **Frontend UI** | AI Copilot Chat Interface | ⏳ **Pending / Placeholder** | `AICopilot.tsx` contains placeholder heading. *Requires multi-turn chat UI with streaming RAG responses, citation popovers, and confidence badges.* |
|| **Frontend UI** | Maintenance & Compliance Pages | ⏳ **Pending / Placeholder** | `Maintenance.tsx`, `Compliance.tsx`, `Settings.tsx` contain placeholder headings. *Requires domain views and system settings UI.* |
|| **Infrastructure** | Docker Orchestration | ✅ **Completed** | Full `docker-compose.yml` configured for MySQL (3306), Neo4j (7474/7687), Qdrant (6333), MinIO (9000/9001), Backend (8000), Frontend (3000). |

---

## Detailed Completed Features vs. Pending Work

### 1. Completed Implementation ✅

#### Backend Architecture & Core Modules (Active)
- **Authentication & Security**: JWT bearer token generation, password hashing with bcrypt, current user endpoint, CORS and request logging middleware.
- **RBAC & Admin Module**: Role-based access control system with user management, role management, permission management, and comprehensive audit logging.
- **Document Management**: Complete database models (`Document`, `DocumentMetadata`, `DocumentTag`), schemas, storage manager (local filesystem + MinIO fallback), CRUD API endpoints. **ACTIVE in main.py**.

#### Backend Architecture & Intelligence Modules (Codebase Complete, Commented Out)
- **Document Intelligence Pipeline**: Multi-format parsers (PDF, DOCX, XLSX, CSV, images), layout parser, table/image extraction, document normalizer, async processing queue.
- **Knowledge Extraction Engine**:
  - **21 Entity Extractors**: Equipment, Component, Failure, Cause, Maintenance, Inspection, Work Order, Regulation, Standard, Document Reference, Person, Department, Organization, Vendor, Location, Measurement, Date, Process Parameter, Risk, Safety, Quality.
  - **11 Relationship Extractors**: HAS_COMPONENT, FAILED_DUE_TO, CAUSED_BY, PERFORMED_ON, PERFORMED_BY, INSPECTS, REFERENCES, APPLIES_TO, LOCATED_IN, ASSIGNED_TO, RECORDED_IN.
  - Rule-based, pattern-matching, dictionary matching, spaCy NLP integration, parallel orchestrators.
- **Knowledge Graph Layer**: Neo4j driver with connection pooling, MySQL entity/relationship graph builder, full & incremental graph sync, graph query engine (subgraphs, shortest paths, entity connections).
- **Semantic Retrieval**: Qdrant vector database integration, document chunking algorithms (paragraph, section, sliding window, hierarchical), BAAI/bge-small embedding generator, HNSW indexing.
- **Hybrid Retrieval Engine**: Query analyzer (intent & entity detection), industrial terminology query expander, parallel multi-source retriever (Vector, Graph, BM25 Keyword, Metadata), multi-factor ranking & context package builder.
- **RAG Generation Engine**: Pluggable LLM provider factory (Google Gemini with streaming, OpenAI, Ollama, Mock), prompt builder, industrial context formatter, citation manager, hallucination guard, multi-turn conversation tracking.

#### Frontend Application (Completed Pages)
- **Landing Page (`Landing.tsx`)**: Feature showcase, workflow explanation, platform capabilities overview.
- **Auth UI (`SignIn.tsx`, `SignUp.tsx`)**: Responsive authentication forms connected to auth API.
- **User Profile (`Profile.tsx`)**: User profile management interface.
- **Document Management (`Documents.tsx`)**: Interactive document list with status badges, pagination, search, upload modal, document processing trigger modal, statistics modal, file download, and deletion.
- **Document Details (`DocumentDetails.tsx`)**: Detailed view with tabbed interface for:
  - Document Overview & Metadata
  - Extracted Entities (filterable by 21 entity types with confidence score indicators)
  - Extracted Relationships (showing source, target, relationship type, and evidence)
  - Document Processing Statistics (page count, word count, tables, images, reading time)
- **Dashboard (`Dashboard.tsx`)**: Role-based dashboard with role-specific KPI widgets:
  - **Super Administrator**: System health, total users, total documents, audit events, knowledge statistics, security events
  - **Administrator**: System overview, document statistics, user accounts
  - **Knowledge Manager**: Pending extraction, extracted entities, relationships, average extraction confidence
  - **Analyst**: Search activity, AI Copilot insights, exported analytics
  - **Contributor**: My uploads, processing status, quick actions
  - **Viewer**: Available knowledge base, AI Copilot search availability
- **Admin Pages**:
  - **Users (`Users.tsx`)**: User management with list, create, edit, delete functionality
  - **Roles (`Roles.tsx`)**: Role management with list, create, edit, delete functionality
  - **Permissions (`Permissions.tsx`)**: Permission management with list, create, edit, delete functionality
  - **Audit Logs (`AuditLogs.tsx`)**: Audit log viewer with filtering and search

---

### 2. Pending Work ⏳

#### A. Backend Module Activation (Environment Dependencies)
- **Current State**: Backend modules (Document Processing, Knowledge Extraction, Knowledge Graph, Embeddings, Hybrid Retrieval, RAG Engine) are currently commented out in `backend/main.py`.
- **Reason**: These modules are intentionally inactive pending activation workflow.
- **Action Required to Complete**:
  1. Install Python 3.11 or 3.12 virtual environment (or use Docker container environment):
     ```bash
     cd backend
     python -m venv venv
     venv\Scripts\activate
     pip install -r requirements.txt
     python -m spacy download en_core_web_sm
     ```
  2. Uncomment router imports in `backend/main.py` (lines 10-15 and 49-54) and Neo4j/Qdrant startup initializers (lines 67-80).

#### B. Frontend UI Pages (Placeholder Views to be Implemented)
- **Knowledge Graph Visualization (`KnowledgeGraph.tsx`)**:
  - *Current*: Placeholder title text.
  - *Action Required*: Build interactive graph visualization UI using `reactflow` or `@visx/network` / `cytoscape` connected to `/api/v1/graph/*` endpoints. Enable searching entities, exploring node neighbor nodes, shortest paths, and filtering node types.
- **AI Copilot (`AICopilot.tsx`)**:
  - *Current*: Placeholder title text.
  - *Action Required*: Build AI chat interface with streaming RAG responses (`/api/v1/rag/generate/stream`), conversation history sidebar, citation popover drawer linking back to document details, confidence score indicator, and prompt templates.
- **Maintenance View (`Maintenance.tsx`)**:
  - *Current*: Placeholder text.
  - *Action Required*: Equipment maintenance record timeline, equipment health cards, and failure root cause analysis views.
- **Compliance View (`Compliance.tsx`)**:
  - *Current*: Placeholder text.
  - *Action Required*: Regulatory compliance matrix and standard requirement verification view.
- **Settings View (`Settings.tsx`)**:
  - *Current*: Placeholder text.
  - *Action Required*: System settings interface for LLM provider configuration (Gemini API Key, model parameters), vector store parameters, and graph sync controls.

#### C. Advanced Infrastructure & Pipeline Enhancements
- **MinIO Production Integration**: Transition from local file storage to full MinIO object storage bucket streaming in production.
- **Real-Time WebSockets / Server-Sent Events**: Push document processing progress updates directly to frontend document list in real-time.
- **P&ID & CAD Parsing**: Specialized OCR and visual element detection for engineering schematics and piping & instrumentation diagrams.

---

## Future Roadmap

### Phase 1: Document Processing ✅ COMPLETED (Backend Codebase)
- Document upload and ingestion
- OCR for scanned documents (PaddleOCR + Tesseract fallback) - commented out due to dependency issues
- PDF parsing and text extraction (pdfplumber)
- DOCX parsing (python-docx)
- Excel/CSV parsing (pandas, openpyxl)
- Image parsing (Pillow)
- Document classification and tagging, layout analysis, table/image extraction, document normalizer
- Async processing queue and worker

### Phase 2: Knowledge Extraction ✅ COMPLETED (Backend Codebase & Document Details UI)
- 21 Entity extractors and 11 Relationship extractors implemented
- Rule-based, pattern matching, dictionary matching, spaCy NLP
- EntityExtractionOrchestrator and RelationshipExtractionOrchestrator with parallel execution
- Normalization, deduplication, confidence scoring
- Frontend integration: Document Details page with Entities, Relationships, and Statistics tabs

### Phase 3: Knowledge Graph ✅ COMPLETED (Backend Codebase) / ⏳ PENDING (Frontend UI)
- Production-ready Neo4j driver, node/relationship graph builder, incremental/full sync
- Graph query engine (shortest path, subgraphs, equipment connections, maintenance history)
- ⏳ *Pending Frontend*: Interactive React Flow graph viewer page (`KnowledgeGraph.tsx`)

### Phase 4: Semantic Retrieval ✅ COMPLETED (Backend Codebase)
- Qdrant integration with connection pooling & health checks
- Document chunking (paragraph, section, sliding window, hierarchical)
- BAAI/bge-small-en-v1.5 embedding generator, HNSW vector indexing, metadata filtering search

### Phase 5: Hybrid Retrieval Engine ✅ COMPLETED (Backend Codebase)
- Query analyzer (intent & entity detection), industrial terminology query expander
- Multi-source retriever (Vector, Graph, BM25 Keyword, Metadata)
- Evidence merger, deduplicator, ranking engine, context builder for RAG

### Phase 6: RAG Generation Engine ✅ COMPLETED (Backend Codebase) / ⏳ PENDING (Frontend Copilot UI)
- LLM provider abstraction (Google Gemini streaming, OpenAI, Ollama, Mock)
- Prompt builder, context formatter, citation manager, hallucination guard, confidence estimator
- Multi-turn conversation tracking & streaming SSE endpoints
- ⏳ *Pending Frontend*: Interactive AI Copilot chat page (`AICopilot.tsx`)

### Phase 7: Advanced Features & Full UI Integration 🚧 IN PROGRESS
- [ ] Backend router activation upon Python 3.11/3.12 environment package installation
- [ ] Implement Interactive Knowledge Graph visualizer UI (`KnowledgeGraph.tsx`)
- [ ] Implement AI Copilot multi-turn chat UI (`AICopilot.tsx`)
- [ ] Implement Maintenance & Compliance domain views (`Maintenance.tsx`, `Compliance.tsx`)
- [ ] Implement System Settings UI (`Settings.tsx`)
- [ ] WebSocket real-time document processing notifications
- [ ] Multi-modal P&ID diagram parsing

## Development Guidelines

### Code Quality
- Follow PEP 8 for Python code
- Use ESLint and Prettier for TypeScript/React code
- Write meaningful commit messages
- Add comments for complex logic
- Keep functions small and focused

### Testing
- Write unit tests for business logic
- Write integration tests for API endpoints
- Test database migrations
- Test Docker builds

### Security
- Never commit sensitive data
- Use environment variables for configuration
- Implement proper authentication and authorization
- Validate all user inputs
- Use HTTPS in production

## Architecture

The application follows Clean Architecture principles with:

### Backend Architecture
- **Modular design**: Each feature is a separate module
- **Repository pattern**: Data access abstraction
- **Strategy pattern**: Pluggable parsers and OCR engines
- **Factory pattern**: Dynamic parser selection
- **Dependency injection**: FastAPI's dependency system
- **SOLID principles**: Single responsibility, open/closed, Liskov substitution, interface segregation, dependency inversion

### Frontend Architecture
- **Component-based architecture**: Reusable React components
- **Type safety**: TypeScript for type checking
- **State management**: TanStack Query for server state
- **Routing**: React Router for navigation
- **Styling**: Tailwind CSS for utility-first styling

## Document Intelligence Pipeline

The document processing module transforms uploaded documents into structured, normalized Document Objects ready for:

- Entity Extraction Engine
- Relationship Extraction Engine
- Knowledge Graph Builder
- Embedding Pipeline
- RAG Pipeline
- AI Agents

### Supported File Types
- PDF (.pdf)
- Word Documents (.docx, .doc)
- Text Files (.txt)
- CSV Files (.csv)
- Excel Files (.xlsx, .xls)
- Images (.png, .jpg, .jpeg, .tiff, .bmp)

### Processing Stages
1. File Type Detection
2. Parser Selection
3. Document Parsing
4. OCR (only when needed)
5. Layout Analysis
6. Table Extraction
7. Image Extraction
8. Metadata Enrichment
9. Document Normalization
10. Persist Results

## License

MIT License

## Contact

For questions or support, please contact the development team.

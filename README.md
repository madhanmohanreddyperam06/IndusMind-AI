# IndusMind AI

[![React](docs/badges/react.svg)](https://react.dev/)
[![TypeScript](docs/badges/typescript.svg)](https://www.typescriptlang.org/)
[![Tailwind CSS](docs/badges/tailwind-css.svg)](https://tailwindcss.com/)
[![Vite](docs/badges/vite.svg)](https://vite.dev/)
[![Python](docs/badges/python.svg)](https://www.python.org/)
[![FastAPI](docs/badges/fastapi.svg)](https://fastapi.tiangolo.com/)
[![SQLAlchemy](docs/badges/sqlalchemy.svg)](https://www.sqlalchemy.org/)
[![Supabase](docs/badges/supabase.svg)](https://supabase.com/)
[![PostgreSQL](docs/badges/postgresql.svg)](https://www.postgresql.org/)
[![Neo4j](docs/badges/neo4j.svg)](https://neo4j.com/)
[![Qdrant](docs/badges/qdrant.svg)](https://qdrant.tech/)
[![MinIO](docs/badges/minio.svg)](https://min.io/)
[![spaCy](docs/badges/spacy.svg)](https://spacy.io/)
[![Embeddings](docs/badges/embeddings.svg)](https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2)
[![LLM](docs/badges/llm.svg)](#1-platform-overview)
[![Render](docs/badges/render.svg)](render.yaml)
[![License](docs/badges/license.svg)](#12-license)

IndusMind AI turns engineering documents into a shared library with semantic search, a relationship graph and a streaming assistant. Administrators control access, configure AI defaults and monitor service health. The web app includes light and dark themes.

## 1. Platform Overview

**IndusMind AI** unifies document ingestion, domain-specific NLP knowledge extraction, polyglot persistence (relational + graph + vector), and multi-source hybrid RAG into a single clean-architecture platform governed by fine-grained Role-Based Access Control (RBAC).

| Capability Domain | Core Functionality | Backing Engine | Runtime State |
|---|---|---|---|
| **Identity & Governance** | JWT authentication, bcrypt hashing, 6 production roles, 42 granular permissions, audit trail | FastAPI + MySQL + SQLAlchemy | **Active** |
| **Document Management** | Single/batch upload, SHA-256 deduplication, metadata tagging, soft delete, download | Local Storage / MinIO + MySQL | **Active** |
| **Document Intelligence** | Multi-format parsing, layout analysis, table/image extraction, canonical normalization | `pdfplumber`, `python-docx`, `pandas`, `Pillow` | **Active** |
| **Knowledge Extraction** | 21 industrial entity extractors, 11 relationship extractors, parallel orchestration | spaCy + Regex + Dictionaries | **Active** |
| **Knowledge Graph** | SQL-to-Neo4j builder, incremental/full sync, shortest path & equipment subgraphs | Neo4j 5.14 (`bolt://`) | **Active** |
| **Semantic Embeddings** | 4 chunking strategies, 384-dim `sentence-transformers/all-MiniLM-L6-v2` (Render) vectors, HNSW indexing | SentenceTransformers + Qdrant | **Active** |
| **Hybrid Retrieval** | Query intent analysis, domain acronym expansion, 4-source parallel search & RRF/weighted ranker | Vector + Graph + BM25 + Metadata | **Active** |
| **RAG Generation Engine** | Multi-provider LLM factory, SSE streaming, citation manager, hallucination guard | Gemini / OpenAI / Ollama / Mock | **Active** |

---

## 2. System Architecture

The diagram illustrates local Compose. Render serves the frontend and API together and uses PostgreSQL, disk-backed Qdrant and external Neo4j.

### High-Level Architecture Flow

```mermaid
flowchart TB
    subgraph Client["Client Layer (Port 3000)"]
        UI["React 18 + TypeScript SPA"]
        Query["TanStack Query + Axios"]
        AuthCtx["RBAC AuthContext & ProtectedRoute"]
    end

    subgraph Gateway["API & Security Gateway (FastAPI Port 8000)"]
        CORS["CORS & Request Logging Middleware"]
        JWT["JWT Bearer Auth & Permission Guard"]
        Audit["Authorization Audit Logger"]
    end

    subgraph ActiveMod["Active Backend Modules"]
        AuthMod["Auth & RBAC Module"]
        DocMod["Document Management"]
        ProcMod["Document Processing Pipeline"]
    end

    subgraph Intelligence["Intelligence Modules"]
        ExtractMod["Knowledge Extraction (21 Entities, 11 Rels)"]
        GraphMod["Knowledge Graph Builder & Query Engine"]
        EmbedMod["Chunker & Embedding Pipeline"]
        HybridMod["Hybrid Retrieval Orchestrator"]
        RAGMod["RAG Engine & Hallucination Guard"]
    end

    subgraph DataLayer["Polyglot Storage & AI Providers"]
        MySQL[("MySQL 8.0 - Relational & Audit")]
        Neo4j[("Neo4j 5.14 - Knowledge Graph")]
        Qdrant[("Qdrant - 384d Vector HNSW")]
        Storage[("Local Storage / MinIO S3")]
        LLM["LLM Factory (Gemini / OpenAI / Ollama / Mock)"]
    end

    UI --> Query --> CORS --> JWT
    AuthCtx --> UI
    JWT --> Audit
    JWT --> ActiveMod
    JWT --> Intelligence

    DocMod --> Storage
    DocMod --> MySQL
    ProcMod --> MySQL
    ProcMod --> Storage

    ExtractMod --> MySQL
    GraphMod --> MySQL
    GraphMod --> Neo4j
    EmbedMod --> MySQL
    EmbedMod --> Qdrant
    HybridMod --> Qdrant
    HybridMod --> Neo4j
    HybridMod --> MySQL
    RAGMod --> HybridMod
    RAGMod --> LLM
    RAGMod --> MySQL
```

### Infrastructure & Service Topology

| Service | Container Name | Image / Runtime | Host Ports | Protocol | Primary Role | UI / Health Endpoint |
|---|---|---|---|---|---|---|
| **Frontend SPA** | `indusmind-frontend` | `node:22-alpine` (Vite 5) | `3000` (dev proxy `/api` -> `8000`) | HTTP | Role-aware dashboard, document viewer, admin console | `http://localhost:3000` |
| **Backend API** | `indusmind-backend` | `python:3.12-slim` (Uvicorn) | `8000` | HTTP / SSE | Clean-architecture REST API, RBAC, AI orchestration | `http://localhost:8000/docs` |
| **MySQL** | `indusmind-mysql` | `mysql:8.0` | `3306` | TCP (`pymysql`) | Users, RBAC, documents, extracted entities, RAG logs | `mysqladmin ping` |
| **Neo4j** | `indusmind-neo4j` | `neo4j:5.14` | `7474`, `7687` | HTTP / Bolt | Industrial knowledge graph nodes & relationships | `http://localhost:7474` |
| **Qdrant** | `indusmind-qdrant` | `qdrant/qdrant:v1.16.3` | `6333`, `6334` | HTTP / gRPC | 384-dim Cosine HNSW vector collections (`industrial_documents`) | `http://localhost:6333/dashboard` |
| **MinIO** | `indusmind-minio` | `minio/minio:latest` | `9000`, `9001` | S3 API / HTTP | Object storage service (local disk currently active) | `http://localhost:9001` |

<details>
<summary><b>Interactive View: Core Relational Entity-Relationship Diagram (MySQL Schema)</b></summary>

```mermaid
erDiagram
    USERS ||--o{ USER_ROLES : assigned
    ROLES ||--o{ USER_ROLES : granted_to
    ROLES ||--o{ ROLE_PERMISSIONS : has
    PERMISSIONS ||--o{ ROLE_PERMISSIONS : mapped_to
    USERS ||--o{ AUTHORIZATION_AUDIT_LOGS : triggers
    USERS ||--o{ CONVERSATIONS : owns

    DOCUMENTS ||--o| PROCESSED_DOCUMENTS : parsed_into
    PROCESSED_DOCUMENTS ||--o{ DOCUMENT_SECTIONS : contains
    PROCESSED_DOCUMENTS ||--o{ DOCUMENT_PARAGRAPHS : contains
    PROCESSED_DOCUMENTS ||--o{ DOCUMENT_TABLES : contains
    PROCESSED_DOCUMENTS ||--o{ DOCUMENT_IMAGES : contains
    PROCESSED_DOCUMENTS ||--o| DOCUMENT_METADATA : described_by

    DOCUMENTS ||--o{ ENTITIES : source_of
    ENTITIES ||--o{ ENTITY_ALIASES : has
    ENTITIES ||--o{ ENTITY_OCCURRENCES : appears_in
    ENTITIES ||--o{ RELATIONSHIPS : connects
    RELATIONSHIPS ||--o{ RELATIONSHIP_EVIDENCE : backed_by

    CONVERSATIONS ||--o{ CONVERSATION_MESSAGES : records
    CONVERSATIONS ||--o{ GENERATION_LOGS : audits
    CONVERSATIONS ||--o{ PROMPT_LOGS : traces
```

</details>

---

## 3. Technology Stack

| Component | Implementation |
| --- | --- |
| Web | React, TypeScript, Vite, Tailwind, React Router, TanStack Query |
| API | FastAPI, Uvicorn, Pydantic, SQLAlchemy, bcrypt, signed JWTs |
| Documents | pdfplumber, python-docx, antiword, pandas, openpyxl, Pillow, Tesseract |
| AI | Domain rules, optional spaCy, SentenceTransformers, PyTorch, HTTP streaming through httpx |
| Storage | PostgreSQL, MySQL or SQLite, local files or MinIO, Qdrant and optional Neo4j |

See [Python dependencies](backend/requirements.txt) and the [web lockfile](frontend/package-lock.json) for versions.

## 4. Intelligence Pipelines and Visualizations

### End-to-End Document-to-Answer Pipeline

```mermaid
flowchart LR
    A["1. Document Upload - SHA-256 Dedup"] --> B["2. Parser Factory - PDF/DOCX/XLSX/CSV/TXT/IMG"]
    B --> C["3. Layout & Normalization - CanonicalDocument"]
    C --> D["4. Knowledge Extraction - 21 Entities + 11 Rels"]
    D --> E1[("Neo4j Graph - Incremental & Full Sync")]
    D --> E2[("Qdrant Vector DB - 384d BGE-Small HNSW")]
    E1 --> F["5. Hybrid Retrieval - Vector, Graph, BM25, Metadata"]
    E2 --> F
    F --> G["6. RAG Engine - Citations & Hallucination Guard"]
```

### Document Processing Lifecycle (`ProcessingStage`)

```mermaid
stateDiagram-v2
    [*] --> UPLOADED
    UPLOADED --> QUEUED: Enqueue task
    QUEUED --> PARSING: Select parser via ParserFactory
    PARSING --> OCR: Scanned or image input detected
    PARSING --> LAYOUT_ANALYSIS: Digital text extracted
    OCR --> LAYOUT_ANALYSIS: Text recognized
    LAYOUT_ANALYSIS --> NORMALIZATION: Extract sections, tables, images
    NORMALIZATION --> COMPLETED: Persist CanonicalDocument
    PARSING --> FAILED: Parser error
    OCR --> FAILED: OCR error
    NORMALIZATION --> FAILED: Persistence error
    COMPLETED --> [*]
    FAILED --> [*]
```

### AI Copilot Hybrid RAG Query Sequence

```mermaid
sequenceDiagram
    actor User as Engineer / Analyst
    participant API as FastAPI RAG Router
    participant Ret as Hybrid Retrieval Orchestrator
    participant Stores as Qdrant + Neo4j + MySQL
    participant LLM as ProviderFactory (Gemini/OpenAI/Ollama)
    participant Guard as Hallucination Guard & Citations

    User->>API: POST /api/v1/rag/generate (or /stream)
    API->>Ret: QueryAnalyzer & QueryExpander (industrial acronyms)
    Ret->>Stores: Parallel search (Vector + Graph + BM25 + Metadata)
    Stores-->>Ret: Candidate chunks, nodes, edges, metadata
    Ret->>Ret: EvidenceMerger -> Deduplicator -> RankingEngine
    Ret-->>API: Structured ContextPackage (max 8,000 retrieval tokens)
    API->>LLM: PromptBuilder (System + Context + History)
    LLM-->>API: Generated response stream
    API->>Guard: Verify source coverage (>= 0.5) & format citations [doc_id:chunk_id]
    Guard-->>User: Cited answer + Confidence Score + Supporting Entities
```

### Hybrid Retrieval Ranking Weights Distribution

The `RankingEngine` combines seven weighted signals (`DEFAULT_RANKING_WEIGHTS` in `backend/app/modules/hybrid_retrieval/constants.py`) summing to `1.00`:

```mermaid
xychart-beta
    title "Hybrid Retrieval Ranking Weights (%)"
    x-axis ["Vector Sim", "Graph Prox", "Keyword BM25", "Metadata", "Entity Overlap", "Rel Overlap", "Freshness"]
    y-axis "Weight (%)" 0 --> 40
    bar [35, 20, 15, 10, 10, 5, 5]
```

| Ranking Factor | Config Key | Weight | Retrieval Source | Role in Final Score |
|---|---|---|---|---|
| **Vector Similarity** | `vector_similarity` | `0.35` (35%) | Qdrant HNSW | Semantic closeness between query and chunk embeddings |
| **Graph Proximity** | `graph_proximity` | `0.20` (20%) | Neo4j (`depth <= 2`) | Structural hops between queried equipment/failures and connected nodes |
| **Keyword Relevance** | `keyword_relevance` | `0.15` (15%) | BM25 Retriever | Exact tag, asset ID (e.g., `P-101`), and standard (`ISO 9001`) lexical matches |
| **Metadata Relevance** | `metadata_relevance` | `0.10` (10%) | MySQL Metadata | Document category, section hierarchy, and type alignment |
| **Entity Overlap** | `entity_overlap` | `0.10` (10%) | Extraction DB | Shared normalized industrial entities between query and evidence |
| **Relationship Overlap** | `relationship_overlap` | `0.05` (5%) | Extraction DB | Matching causal or maintenance relationships (`FAILED_DUE_TO`, `PERFORMED_ON`) |
| **Document Freshness** | `document_freshness` | `0.05` (5%) | Document Timestamps | Recency preference for updated SOPs, work orders, and inspections |

---

## 5. Domain Classifications and Taxonomies

### 5.1 Document Classification & Supported File Formats

#### Document Categories (`DocumentCategory`)

| Domain Group | Enum Value | Typical Industrial Content |
|---|---|---|
| **Manuals & Procedures** | `OEM_MANUAL`, `MAINTENANCE_MANUAL`, `SOP` | Equipment vendor manuals, overhaul procedures, standard operating procedures |
| **Maintenance & Field Ops** | `WORK_ORDER`, `INSPECTION_REPORT`, `INCIDENT_REPORT` | Corrective/preventive work orders, NDT/safety inspections, failure incident logs |
| **Engineering Schematics** | `PID_DRAWING`, `ENGINEERING_DRAWING` | Piping & instrumentation diagrams, equipment schematics, plant layouts |
| **Governance & Quality** | `COMPLIANCE_DOCUMENT`, `QUALITY_DOCUMENT`, `AUDIT_REPORT` | Regulatory filings, QA/QC acceptance criteria, compliance audit reports |
| **Data & General** | `EXCEL_DATA`, `OTHER`, `UNKNOWN` | Asset registers, sensor spreadsheets, uncategorized uploads |

#### Supported File Types & Parser Routing (`ParserFactory`)

| File Format | Extensions | Primary Parser / Library | Extracted Artifacts | Limits & Notes |
|---|---|---|---|---|
| **PDF** | `.pdf` | `PDFParser` (`pdfplumber 0.10.3`) | Text, page layout, tables, embedded images, metadata | `PyMuPDF` disabled for Python compatibility |
| **Word** | `.docx`, `.doc` | `DOCXParser` (`python-docx 1.1.0`) | Headings, paragraphs, tables, embedded media | Preserves section hierarchy |
| **Spreadsheet** | `.xlsx`, `.xls` | `ExcelParser` (`pandas 2.2.3` + `openpyxl 3.1.2`) | Multi-sheet tabular data, structured rows | Converts sheets into structured table objects |
| **CSV** | `.csv` | `CSVParser` (`pandas 2.2.3`) | Delimited tabular datasets | Normalizes headers and typed cells |
| **Plain Text** | `.txt` | `TXTParser` (built-in) | Raw and normalized text blocks | Fast path without layout overhead |
| **Raster Image** | `.png`, `.jpg`, `.jpeg`, `.tiff`, `.bmp` | `ImageParser` (`Pillow 10.1.0`) | Image metadata; OCR via Tesseract | Upload limit: `100 MB`; Processing limit: `500 MB` / `2,000` pages |

---

### 5.2 Knowledge Extraction Taxonomy (21 Entities & 11+3 Relationships)

#### Entity Domain Summary (`EntityType` — 21 Extractors)

| Domain Category | Count | Entity Types (`EntityType`) | Primary Extraction Signals |
|---|---|---|---|
| **Assets & Components** | 2 | `equipment`, `component` | Equipment tags (`P-101`, `V-204`, `PU-101`), equipment dictionaries (`pump`, `valve`, `boiler`, `reactor`) |
| **Failures & Root Causes** | 2 | `failure`, `cause` | Failure mode dictionaries (`cavitation`, `bearing failure`, `corrosion`, `leakage`, `overheating`) |
| **Maintenance & Operations** | 3 | `maintenance_activity`, `inspection`, `work_order` | Work order regex (`WO-1234`, `WORK-ORDER-1234`), activity & NDT inspection terms |
| **Documents & Compliance** | 3 | `document_reference`, `regulation`, `standard` | Standard/reg regex (`ISO 9001`, `API 650`, `ASME B31.3`, `OISD-118`, `OSHA 1910`, `PESO`) |
| **People & Organizations** | 4 | `person`, `department`, `organization`, `vendor` | spaCy NER (`en_core_web_sm`) + organizational/vendor pattern matching |
| **Locations** | 1 | `location` | Facility, plant, unit, and zone patterns + spaCy NER |
| **Telemetry & Temporal** | 3 | `measurement`, `date`, `process_parameter` | Unit regex (`psi`, `bar`, `MPa`, `°C`, `LPM`, `kW`, `ppm`), ISO/US date regex |
| **Risk, Safety & Quality** | 3 | `risk`, `safety`, `quality` | Hazard & PPE dictionaries (`confined space`, `PPE`, `non-conformance`, `high risk`) |

<details>
<summary><b>Interactive View: Full 21 Entity Types, Neo4j Labels & Normalization Rules</b></summary>

| # | `EntityType` Enum | `GraphEntityType` Label | Example Pattern / Dictionary | Extraction Method(s) |
|---|---|---|---|---|
| 1 | `equipment` | `Equipment` | `\b[A-Z]{1,2}-\d{3,4}\b` (`P-101`, `V-204`, `Pump P-101`) | `pattern_matching`, `dictionary_matching` |
| 2 | `component` | `Component` | Bearings, seals, impellers, gaskets, shafts | `dictionary_matching`, `rule_based` |
| 3 | `failure` | `Failure` | `cavitation`, `seal damage`, `overload`, `fatigue` | `dictionary_matching`, `rule_based` |
| 4 | `cause` | `Cause` | Root-cause indicators (`due to`, `caused by`, `because of`) | `rule_based`, `pattern_matching` |
| 5 | `maintenance_activity` | `MaintenanceActivity` | `calibration`, `lubrication`, `overhaul`, `shutdown` | `dictionary_matching`, `rule_based` |
| 6 | `inspection` | `Inspection` | `non-destructive testing`, `pressure test`, `leak test` | `dictionary_matching`, `rule_based` |
| 7 | `work_order` | `WorkOrder` | `\bWO-\d{4,6}\b`, `\bWORK-ORDER-\d{4,6}\b` | `pattern_matching` |
| 8 | `document_reference` | `DocumentReference` | Document codes, SOP/manual cross-references | `pattern_matching`, `rule_based` |
| 9 | `regulation` | `Regulation` | `OISD-\d+`, `PESO`, `Factory Act`, `OSHA \d+` | `pattern_matching` |
| 10 | `standard` | `Standard` | `ISO \d{4,5}`, `API \d+[A-Z]*`, `ASME \w+`, `ASTM \w+` | `pattern_matching` |
| 11 | `person` | `Person` | Engineer, inspector, technician names | `spacy_ner`, `rule_based` |
| 12 | `department` | `Department` | Operations, Maintenance, HSE, QA/QC | `dictionary_matching`, `rule_based` |
| 13 | `organization` | `Organization` | Corporate entities and plant operators | `spacy_ner`, `rule_based` |
| 14 | `vendor` | `Vendor` | OEM suppliers and equipment manufacturers | `dictionary_matching`, `spacy_ner` |
| 15 | `location` | `Location` | Units, bays, buildings, plant areas | `spacy_ner`, `pattern_matching` |
| 16 | `measurement` | `Measurement` | `150 psi`, `4.5 bar`, `240 °C`, `80 LPM`, `45 kW`, `100 ppm` | `pattern_matching` |
| 17 | `date` | `Date` | `YYYY-MM-DD`, `MM/DD/YYYY`, `Month DD, YYYY` | `pattern_matching` |
| 18 | `process_parameter` | `ProcessParameter` | Operating pressure, flow rate, temperature, RPM | `dictionary_matching`, `rule_based` |
| 19 | `risk` | `Risk` | `critical risk`, `environmental risk`, `operational risk` | `dictionary_matching` |
| 20 | `safety` | `Safety` | `PPE`, `confined space`, `explosion hazard`, `corrosive` | `dictionary_matching` |
| 21 | `quality` | `Quality` | `non-conformance`, `acceptance criteria`, `rework` | `dictionary_matching` |

*(Plus `Document` as a structural graph node label in `GraphEntityType` for document-to-entity provenance).*

</details>

#### Relationship Taxonomy (`RelationshipType` & `GraphRelationshipType`)

| # | Extraction Enum | Neo4j Edge Label | Semantic Link | Source / Scope |
|---|---|---|---|---|
| 1 | `has_component` | `HAS_COMPONENT` | `Equipment -> Component` | Proximity + compositional rules |
| 2 | `failed_due_to` | `FAILED_DUE_TO` | `Equipment/Component -> Failure/Cause` | Failure causality rules |
| 3 | `caused_by` | `CAUSED_BY` | `Failure -> Cause` | Root cause indicators |
| 4 | `performed_on` | `PERFORMED_ON` | `MaintenanceActivity -> Equipment/Component` | Action-target extraction |
| 5 | `performed_by` | `PERFORMED_BY` | `MaintenanceActivity/Inspection -> Person/Vendor` | Agent attribution |
| 6 | `inspects` | `INSPECTS` | `Inspection -> Equipment/Location` | Inspection target mapping |
| 7 | `references` | `REFERENCES` | `Document/WorkOrder -> DocumentReference/Standard` | Citation & cross-reference |
| 8 | `applies_to` | `APPLIES_TO` | `Standard/Regulation/SOP -> Equipment/Process` | Compliance applicability |
| 9 | `located_in` | `LOCATED_IN` | `Equipment/Asset -> Location` | Spatial hierarchy |
| 10 | `assigned_to` | `ASSIGNED_TO` | `WorkOrder -> Person/Department/Vendor` | Ownership & dispatch |
| 11 | `recorded_in` | `RECORDED_IN` | `Failure/Inspection -> WorkOrder/Document` | Operational logging |
| — | *(Graph-only)* | `MENTIONS`, `DESCRIBES`, `RELATED_TO` | `Document <-> Entity` / cross-entity links | Added by `GraphBuilder` |

#### Confidence Levels & Extraction Methods

| Classification | Enum Value | Range / Scope | Operational Behavior |
|---|---|---|---|
| **Confidence: High** | `ConfidenceLevel.HIGH` | `0.80 – 1.00` | High-trust automated graph/RAG inclusion |
| **Confidence: Medium** | `ConfidenceLevel.MEDIUM` | `0.50 – 0.79` | Included with default score (`0.70` baseline) |
| **Confidence: Low** | `ConfidenceLevel.LOW` | `0.00 – 0.49` | Candidate match; flagged for Knowledge Manager review |
| **Extraction Methods** | `ExtractionMethod` | `rule_based`, `spacy_ner`, `dictionary_matching`, `pattern_matching`, `hybrid` | Run via `EntityExtractionOrchestrator` (`max_workers=4`, deduplication threshold `0.85`) |

---

### 5.3 Semantic Chunking, Hybrid Retrieval & LLM Classifications

| Subsystem | Classification Dimension | Available Enum / Configuration Values | Default / Key Parameters |
|---|---|---|---|
| **Embedding Pipeline** | `ChunkingStrategy` | `hierarchical`, `paragraph`, `section`, `sliding_window` | Default: `hierarchical`; `500` tokens (`100–1000`), `50` overlap; preserves sentences & sections |
| **Vector Store** | `DistanceMetric` | `Cosine`, `Euclid`, `Dot`, `Manhattan` | `Cosine`, `384` dims (`sentence-transformers/all-MiniLM-L6-v2` (Render)), HNSW `m=16`, `ef_construct=100`, collection `industrial_documents` |
| **Query Analysis** | `QuestionType` (9) | `maintenance`, `failure_analysis`, `inspection`, `compliance`, `equipment_info`, `document_lookup`, `relationship_exploration`, `root_cause_analysis`, `general` | Guides source selection & prompt framing |
| **Query Intent** | `IntentType` (7) | `information`, `troubleshooting`, `procedure`, `status`, `history`, `comparison`, `analysis` | Detected by `QueryAnalyzer` (`5s` timeout) |
| **Query Expansion** | `ExpansionStrategy` (5) | `synonyms`, `acronyms`, `aliases`, `related`, `hierarchical` | Max `10` expansion terms, min confidence `0.7` |
| **Ranking & Dedup** | `RankingMethod` / `DeduplicationMethod` | Rank: `weighted_score`, `rrf`, `ltr`, `hybrid` · Dedup: `exact_match`, `similarity_threshold`, `semantic`, `hybrid` | Chunk dedup `0.90`, Entity/Rel dedup `0.95`, max `50` evidence items |
| **LLM Providers** | `ProviderFactory` | `gemini` (`gemini-3.1-flash-lite`), `openai` (`gpt-4.1-mini`), `ollama` (`llama2`), `mock` (`mock-model-v1`) | Context `4,000` tokens, Response `2,000` tokens, `temperature=0.7`, `top_p=0.9`, Hallucination threshold `0.7` |

---

## 6. Security and RBAC Authorization

IndusMind AI enforces database-backed Role-Based Access Control across **6 primary production roles** and **42 permissions** spanning **13 modules**, backed by resource-ownership checks (`document.edit_own` / `document.delete_own`) and immutable `authorization_audit_logs`.

### Permission Distribution by Role

```mermaid
xychart-beta
    title "Assigned Permissions per Production Role (Total Catalog: 42)"
    x-axis ["Super Admin", "Admin", "Knowledge Mgr", "Contributor", "Analyst", "Viewer"]
    y-axis "Permissions Count" 0 --> 45
    bar [42, 32, 23, 15, 14, 11]
```

### Role Classification Matrix

| Role Name | Permissions | Coverage | Target Persona | Key Capabilities & Boundaries |
|---|---|---|---|---|
| **Super Administrator** | `42 / 42` | `100%` | Platform Owner / Security Lead | Full unrestricted control (`*`), role/permission management, system settings, graph admin |
| **Administrator** | `32 / 42` | `76%` | Operations Admin | User lifecycle (`create`, `update`, `disable`, `delete`), role assignment, bulk doc processing, audit logs |
| **Knowledge Manager** | `23 / 42` | `55%` | Lead Reliability / KM Engineer | Document processing, extraction validation (`edit`, `approve`), knowledge graph editing & sync |
| **Contributor** | `15 / 42` | `36%` | Field / Plant Engineer | Upload & process documents, edit/delete **own** uploads, semantic/hybrid search, AI Copilot |
| **Analyst** | `14 / 42` | `33%` | Reliability / Compliance Analyst | Read & download documents, explore knowledge graph, hybrid search, AI Copilot, export analytics |
| **Viewer** | `11 / 42` | `26%` | Stakeholder / Plant Manager | Read-only document access, graph view, semantic/global search, AI Copilot chat & history |

### Role-to-Module Access Matrix

| Functional Area | Super Admin | Admin | Knowledge Mgr | Contributor | Analyst | Viewer |
|---|---|---|---|---|---|---|
| **Documents (`view` / `upload` / `edit` / `delete`)** | Full | Full | View, Upload, Edit, Process | View, Upload, Process, Own Edit/Delete | View, Download | View, Download |
| **Knowledge Extraction** | Full | View, Run | Full (`view`, `run`, `edit`, `approve`) | — | — | — |
| **Knowledge Graph** | Full (`admin`) | View, Sync | View, Edit, Sync | — | View | View |
| **Search (`semantic` / `hybrid` / `global`)** | All 3 | All 3 | All 3 | All 3 | All 3 | Semantic, Global |
| **AI Copilot & Analytics** | Full | Full | AI + Analytics View | AI only | Full | AI only |
| **Users, Roles, Permissions & Audit Logs** | Full | Users, Role Assign, Audit | — | — | — | — |
| **System Health & Settings** | Full | Health, Settings View | — | — | — | — |

<details>
<summary><b>Interactive View: Complete 42-Permission Catalog Across 13 Modules</b></summary>

| Module | Count | Exact Permission Keys (`PERMISSIONS_CATALOG`) |
|---|---|---|
| `profile` | 3 | `profile.view`, `profile.update`, `profile.change_password` |
| `document` | 9 | `document.view`, `document.upload`, `document.edit`, `document.edit_own`, `document.delete`, `document.delete_own`, `document.download`, `document.process`, `document.process.all` |
| `extraction` | 4 | `extraction.view`, `extraction.run`, `extraction.edit`, `extraction.approve` |
| `graph` | 4 | `graph.view`, `graph.edit`, `graph.sync`, `graph.admin` |
| `search` | 3 | `search.semantic`, `search.hybrid`, `search.global` |
| `ai` | 3 | `ai.chat`, `ai.history`, `ai.feedback` |
| `analytics` | 2 | `analytics.view`, `analytics.export` |
| `user` | 5 | `user.view`, `user.create`, `user.update`, `user.disable`, `user.delete` |
| `role` | 3 | `role.view`, `role.assign`, `role.manage` |
| `permission` | 2 | `permission.view`, `permission.manage` |
| `audit` | 1 | `audit.view` |
| `system` | 1 | `system.health` |
| `settings` | 2 | `settings.view`, `settings.update` |

</details>

---

## 7. Workspace workflows

- Upload documents and follow processing, extraction, indexing and graph synchronization from the library. Each step depends on permissions and configured services.
- Search by meaning or combine text, vector, metadata and graph evidence. Open the original document to verify a match.
- Ask the Copilot questions, follow streamed responses and reopen your own conversations. Live answers require a configured provider.
- Explore extracted relationships in the graph. Maintenance and compliance views group evidence from uploaded sources. Analytics summarizes activity in the workspace.
- Manage profile details and passwords, roles, accounts and workspace preferences. Use system health to check dependencies.

## 8. API Reference

Interactive Swagger UI is served at `http://localhost:8000/docs` and ReDoc at `http://localhost:8000/redoc`. Use the generated OpenAPI schema for the current request and response fields. The workspace API under `/api/v1/workspace` exposes registration status, preparation, analytics, records, graph data, health and preferences.

<details>
<summary><b> Active Endpoints — System, Authentication & RBAC</b></summary>

| Domain | Method | Endpoint | Permission / Auth | Purpose |
|---|---|---|---|---|
| **System** | `GET` | `/` | Public | Web app when configured, otherwise service info |
| **System** | `GET` | `/health` | Public | Application health check |
| **Auth** | `POST` | `/api/v1/auth/register` | If enabled | Register user (assigns default `Contributor` role) |
| **Auth** | `POST` | `/api/v1/auth/login` | Public | OAuth2 password login returning JWT bearer token |
| **Auth** | `GET` | `/api/v1/auth/me` | Bearer JWT | Current user profile, roles, and permissions |
| **Auth** | `PATCH` | `/api/v1/auth/me` | `profile.update` | Update your display name |
| **Auth** | `POST` | `/api/v1/auth/me/password` | `profile.change_password` | Change your password and revoke existing tokens |
| **RBAC** | `POST` | `/api/v1/users` | `user.create` | Add a user |
| **RBAC** | `GET` | `/api/v1/users` | `user.view` | List users with search, role, and active filters |
| **RBAC** | `GET` | `/api/v1/users/{user_id}` | `user.view` | Get user details with resolved roles & permissions |
| **RBAC** | `POST` | `/api/v1/users/{user_id}/roles` | `role.assign` | Replace role assignments for a user |
| **RBAC** | `DELETE` | `/api/v1/users/{user_id}/roles/{role_id}` | `role.assign` | Remove a specific role from a user |
| **RBAC** | `PATCH` | `/api/v1/users/{user_id}/status` | `user.disable` | Enable or disable a user account |
| **RBAC** | `GET` | `/api/v1/users/{user_id}/permissions` | `user.view` | Get resolved permission keys for a user |
| **RBAC** | `GET` | `/api/v1/roles` | `role.view` | List all roles with permissions and user counts |
| **RBAC** | `GET` | `/api/v1/roles/{role_id}` | `role.view` | Get role details |
| **RBAC** | `PUT` | `/api/v1/roles/{role_id}/permissions` | `permission.manage` | Update permissions assigned to a role |
| **RBAC** | `GET` | `/api/v1/permissions` | `permission.view` | List system permission catalog (optional module filter) |
| **RBAC** | `GET` | `/api/v1/audit-logs` | `audit.view` | Query authorization audit logs |

</details>

<details>
<summary><b> Active Endpoints — Document Management & Processing</b></summary>

| Domain | Method | Endpoint | Permission / Ownership | Purpose |
|---|---|---|---|---|
| **Documents** | `POST` | `/api/v1/documents/upload` | `document.upload` | Upload single document with tags/category |
| **Documents** | `POST` | `/api/v1/documents/upload/multiple` | `document.upload` | Batch upload multiple documents |
| **Documents** | `GET` | `/api/v1/documents` | `document.view` | Paginated list with category, status, and owner filters |
| **Documents** | `GET` | `/api/v1/documents/{document_id}` | `document.view` | Fetch document metadata |
| **Documents** | `GET` | `/api/v1/documents/{document_id}/download` | `document.download` | Download stored source file |
| **Documents** | `PATCH` | `/api/v1/documents/{document_id}` | `document.edit` / `_own` | Update metadata with ownership check |
| **Documents** | `DELETE` | `/api/v1/documents/{document_id}` | `document.delete` / `_own` | Soft delete document with ownership check |
| **Documents** | `GET` | `/api/v1/documents/search/query` | `document.view` | Search documents by filename |
| **Processing** | `POST` | `/api/v1/document-processing/process/{document_id}` | `document.process` | Trigger parsing, layout analysis & normalization |
| **Processing** | `POST` | `/api/v1/document-processing/process-all` | `document.process.all` | Queue all unprocessed uploaded documents |
| **Processing** | `GET` | `/api/v1/document-processing/status/{document_id}` | `document.view` | Retrieve current processing stage |
| **Processing** | `GET` | `/api/v1/document-processing/result/{document_id}` | `document.view` | Fetch normalized canonical document output |
| **Processing** | `GET` | `/api/v1/document-processing/statistics/{document_id}` | `document.view` | Get page, word, paragraph, table & image counts |

</details>

<details>
<summary><b> Active Endpoints — Knowledge Extraction & Knowledge Graph</b></summary>

| Domain | Method | Endpoint | Purpose |
|---|---|---|---|
| **Extraction** | `POST` | `/api/v1/knowledge-extraction/entities/{document_id}` | Extract entities from processed document |
| **Extraction** | `POST` | `/api/v1/knowledge-extraction/relationships/{document_id}` | Extract relationships between entities |
| **Extraction** | `POST` | `/api/v1/knowledge-extraction/process/{document_id}` | Run full entity + relationship extraction pipeline |
| **Extraction** | `GET` | `/api/v1/knowledge-extraction/entities/{document_id}` | List extracted entities |
| **Extraction** | `GET` | `/api/v1/knowledge-extraction/relationships/{document_id}` | List extracted relationships |
| **Extraction** | `GET` | `/api/v1/knowledge-extraction/statistics/{document_id}` | Extraction counts and confidence distribution |
| **Extraction** | `GET` | `/api/v1/knowledge-extraction/status/{document_id}` | Extraction job status |
| **Extraction** | `DELETE` | `/api/v1/knowledge-extraction/{document_id}` | Delete extracted knowledge for a document |
| **Graph** | `GET` | `/api/v1/graph/health` | Neo4j driver connectivity check |
| **Graph** | `GET` | `/api/v1/graph/statistics` | Global node/relationship counts |
| **Graph** | `GET` | `/api/v1/graph/statistics/node/{entity_id}` | Degree and neighborhood stats for a node |
| **Graph** | `GET` | `/api/v1/graph/node/{entity_id}` | Fetch node by entity ID |
| **Graph** | `POST` | `/api/v1/graph/search` | Search graph nodes by name/type |
| **Graph** | `GET` | `/api/v1/graph/nodes/{entity_type}` | List nodes filtered by `GraphEntityType` |
| **Graph** | `POST` | `/api/v1/graph/neighbors` | Traverse neighboring nodes |
| **Graph** | `POST` | `/api/v1/graph/path` | Compute shortest path between two entities |
| **Graph** | `POST` | `/api/v1/graph/subgraph` | Extract ego subgraph around an entity |
| **Graph** | `GET` | `/api/v1/graph/equipment/{entity_id}/connections` | Multi-hop equipment topology (`max_depth=3`) |
| **Graph** | `GET` | `/api/v1/graph/entity/{entity_id}/maintenance` | Connected maintenance history |
| **Graph** | `GET` | `/api/v1/graph/entity/{entity_id}/failures` | Connected failure modes |
| **Graph** | `GET` | `/api/v1/graph/entity/{entity_id}/inspections` | Connected inspection records |
| **Graph** | `GET` | `/api/v1/graph/entity/{entity_id}/vendors` | Associated vendors/suppliers |
| **Graph** | `GET` | `/api/v1/graph/entity/{entity_id}/standards` | Applicable engineering standards |
| **Graph** | `GET` | `/api/v1/graph/entity/{entity_id}/documents` | Linked source documents |
| **Graph** | `GET` | `/api/v1/graph/entity/{entity_id}/personnel` | Associated engineers/inspectors |
| **Graph** | `POST` | `/api/v1/graph/sync/document/{document_id}` | Sync single document from MySQL to Neo4j |
| **Graph** | `POST` | `/api/v1/graph/sync/all` | Sync all documents to Neo4j |
| **Graph** | `POST` | `/api/v1/graph/rebuild` | Rebuild entire Neo4j graph |
| **Graph** | `GET` | `/api/v1/graph/sync/status/{document_id}` | Document graph sync status |
| **Graph** | `POST` | `/api/v1/graph/initialize` | Create Neo4j constraints & indexes |
| **Graph** | `DELETE` | `/api/v1/graph/clear` | Clear all graph nodes and relationships |

</details>

<details>
<summary><b> Active Endpoints — Embeddings, Hybrid Retrieval & RAG Engine</b></summary>

| Domain | Method | Endpoint | Purpose |
|---|---|---|---|
| **Embeddings** | `GET` | `/api/v1/embeddings/health` | Qdrant & embedding model health |
| **Embeddings** | `POST` | `/api/v1/embeddings/chunk` | Chunk document using chosen `ChunkingStrategy` |
| **Embeddings** | `POST` | `/api/v1/embeddings/generate` | Generate embedding vector for single text |
| **Embeddings** | `POST` | `/api/v1/embeddings/generate/batch` | Batch embed text inputs |
| **Embeddings** | `GET` | `/api/v1/embeddings/model/info` | Model dimensions and device info |
| **Embeddings** | `POST` | `/api/v1/embeddings/collections` | Create/recreate Qdrant collection |
| **Embeddings** | `GET` | `/api/v1/embeddings/collections` | List Qdrant collections |
| **Embeddings** | `DELETE` | `/api/v1/embeddings/collections/{collection_name}` | Delete Qdrant collection |
| **Embeddings** | `POST` | `/api/v1/embeddings/index/document/{document_id}` | Chunk, embed, and upsert document into Qdrant |
| **Embeddings** | `POST` | `/api/v1/embeddings/index/all` | Bulk index all documents |
| **Embeddings** | `POST` | `/api/v1/embeddings/reindex/{document_id}` | Re-index document with updated chunk strategy |
| **Embeddings** | `DELETE` | `/api/v1/embeddings/document/{document_id}` | Remove document vectors |
| **Embeddings** | `GET` | `/api/v1/embeddings/sync/status/{document_id}` | Check document vector sync state |
| **Embeddings** | `GET` | `/api/v1/embeddings/sync/status/all` | Check vector sync state across documents |
| **Embeddings** | `POST` | `/api/v1/embeddings/search` | Semantic search with metadata filters |
| **Embeddings** | `POST` | `/api/v1/embeddings/recommend` | Recommend similar chunks |
| **Embeddings** | `GET` | `/api/v1/embeddings/statistics` | Vector collection & cache metrics |
| **Embeddings** | `DELETE` | `/api/v1/embeddings/clear` | Clear collection vectors |
| **Embeddings** | `POST` | `/api/v1/embeddings/cache/clear` | Clear in-memory embedding cache |
| **Retrieval** | `POST` | `/api/v1/retrieval/query` | Execute parallel 4-source hybrid search |
| **Retrieval** | `POST` | `/api/v1/retrieval/context` | Build ranked `ContextPackage` for RAG |
| **Retrieval** | `POST` | `/api/v1/retrieval/analyze` | Classify question type, intent & entities |
| **Retrieval** | `POST` | `/api/v1/retrieval/expand` | Expand query with industrial terminology |
| **Retrieval** | `GET` | `/api/v1/retrieval/health` | Health check across all 4 retrievers |
| **Retrieval** | `GET` | `/api/v1/retrieval/statistics` | Retrieval latency & hit stats |
| **Retrieval** | `GET` | `/api/v1/retrieval/config` | Return default retrieval & weight config |
| **Retrieval** | `POST` | `/api/v1/retrieval/test` | Test specific evidence sources individually |
| **Retrieval** | `POST` | `/api/v1/retrieval/debug` | Return intermediate retrieval diagnostics |
| **RAG Engine** | `POST` | `/api/v1/rag/generate` | Generate cited answer with confidence score |
| **RAG Engine** | `POST` | `/api/v1/rag/generate/stream` | Server-Sent Events (SSE) streaming answer |
| **RAG Engine** | `POST` | `/api/v1/rag/summarize` | Summarize technical text |
| **RAG Engine** | `POST` | `/api/v1/rag/structured` | Generate schema-constrained JSON output |
| **RAG Engine** | `GET` | `/api/v1/rag/conversations` | List your conversations |
| **RAG Engine** | `GET` | `/api/v1/rag/conversation/{conversation_id}/messages` | Fetch your messages |
| **RAG Engine** | `POST` | `/api/v1/rag/conversation/start` | Initialize multi-turn conversation |
| **RAG Engine** | `POST` | `/api/v1/rag/conversation/message` | Append turn message to conversation |
| **RAG Engine** | `GET` | `/api/v1/rag/conversation/{conversation_id}` | Fetch conversation history |
| **RAG Engine** | `DELETE` | `/api/v1/rag/conversation/{conversation_id}` | Delete conversation |
| **RAG Engine** | `GET` | `/api/v1/rag/providers` | List configured LLM providers & availability |
| **RAG Engine** | `GET` | `/api/v1/rag/config` | Inspect active LLM provider & token settings |
| **RAG Engine** | `GET` | `/api/v1/rag/health` | Check RAG engine and active provider health |
| **RAG Engine** | `POST` | `/api/v1/rag/debug` | Full prompt, context, and guard trace |

</details>

---

## 9. Getting Started and Operations

Follow [DEPLOYMENT.md](DEPLOYMENT.md) for environment variables, local development, Docker Compose, paid Render resources, first login, backups and acceptance checks. Keep secrets out of Git. The root [.env.example](.env.example) is a template.

## 10. Project Structure and Database Schema

<details>
<summary><b>Interactive View: Verified Repository Directory Structure</b></summary>

```text
AI-powered Industrial Knowledge Intelligence Platform/
├── .env.example                        # Environment configuration template
├── render.yaml                         # Render Blueprint
├── DEPLOYMENT.md                       # Setup and verification
├── docker-compose.yml                  # 6-service orchestration (MySQL, Neo4j, Qdrant, MinIO, API, Web)
├── verify_python311_env.py             # Python 3.11 dependency verification script
├── README.md                           # Platform documentation
├── docker/
│   ├── backend.Dockerfile              # Python 3.12-slim FastAPI image
│   └── frontend.Dockerfile             # Node 22-alpine Vite image
├── backend/
│   ├── main.py                         # FastAPI application factory & router mounting
│   ├── alembic.ini                     # Alembic migration config
│   ├── requirements.txt                # Backend dependency ranges
│   ├── reset_db.py                     # Database reset helper
│   ├── docs/                           # RBAC migration plans & execution docs
│   ├── migrations/versions/            # 001 (RBAC), 002 (Doc Processing), 003 (RBAC migration)
│   ├── scripts/validate_rbac_migration.py
│   └── app/
│       ├── api/v1/                     # auth.py, rbac.py, health.py, root.py
│       ├── config/                     # settings.py, database.py, neo4j.py, qdrant.py
│       ├── core/                       # deps.py, logging.py, permissions.py, security.py
│       ├── database/                   # base.py, session.py
│       ├── middleware/                 # cors.py, logging.py
│       ├── models/                     # user.py, rbac.py
│       ├── repositories/               # user.py
│       ├── schemas/                    # auth.py, rbac.py
│       ├── seeds/                      # rbac_seed.py
│       ├── services/                   # auth.py, authorization.py
│       ├── tests/                      # test_document.py, test_rbac.py
│       └── modules/
│           ├── document/               # CRUD routes, storage, validators, SHA-256 dedup
│           ├── document_processing/    # 6 parsers, OCR hook, layout analyzer, normalizer, queue
│           ├── knowledge_extraction/   # 21 entity extractors, 11 rel extractors, orchestrators, tests
│           ├── knowledge_graph/        # Neo4j builder, sync, graph_queries, tests
│           ├── embedding_pipeline/     # 4 chunkers, BGE embeddings, Qdrant repo, sync, tests
│           ├── hybrid_retrieval/       # Query analyzer/expander, 4 retrievers, ranker, tests
│           └── rag_engine/             # LLM providers, prompt builder, citation & guard, tests
└── frontend/
    ├── package.json                    # React 18, TypeScript, Vite, Tailwind, TanStack Query
    ├── vite.config.ts                  # Dev server on port 3000 with /api proxy to 8000
    ├── tailwind.config.js
    └── src/
        ├── App.tsx                     # Permission-guarded route definitions
        ├── context/AuthContext.tsx     # JWT session & permission/role helpers
        ├── components/ProtectedRoute.tsx
        ├── layouts/Layout.tsx          # Role-filtered navigation shell
        ├── services/                   # api.ts, documentApi.ts
        ├── types/                      # documents.ts, extraction.ts, graph.ts, rag.ts
        └── pages/
            ├── Landing.tsx, SignIn.tsx, SignUp.tsx, Forbidden.tsx
            ├── Dashboard.tsx, Documents.tsx, DocumentDetails.tsx, Profile.tsx
            ├── KnowledgeGraph.tsx, AICopilot.tsx, Maintenance.tsx, Compliance.tsx, Settings.tsx
            └── admin/                  # Users.tsx, Roles.tsx, Permissions.tsx, AuditLogs.tsx
```

</details>

<details>
<summary><b>Interactive View: MySQL Database Tables & Alembic Migrations (22 Tables)</b></summary>

| Domain | SQLAlchemy Tables (`__tablename__`) | Migration / Module |
|---|---|---|
| **Auth & RBAC** | `users`, `roles`, `permissions`, `user_roles`, `role_permissions`, `authorization_audit_logs` | `001_create_rbac_tables.py` / `003_migrate_legacy_rbac_to_target_schema.py` |
| **Document Core** | `documents` | `app/modules/document/models.py` |
| **Document Processing** | `processed_documents`, `document_sections`, `document_paragraphs`, `document_tables`, `document_images`, `document_metadata` | `002_create_document_processing_tables.py` |
| **Knowledge Extraction** | `entities`, `entity_aliases`, `entity_occurrences`, `relationships`, `relationship_evidence` | `app/modules/knowledge_extraction/models.py` |
| **RAG & Conversations** | `conversations`, `conversation_messages`, `generation_logs`, `prompt_logs` | `app/modules/rag_engine/models.py` |

</details>

---

## 11. Verification

[CI](.github/workflows/verify.yml) runs frontend lint and production build, the isolated backend tests and a Render image build. [Local verification](DEPLOYMENT.md#verification) also covers the optional real-model test. Validate remote dependencies against your accounts before admitting users.

## 12. License

Distributed under the **MIT License**. See repository licensing terms for details.

---

## Contact Information

### Madhan Mohan Reddy

- **Email**: <madhanmohanreddyperam06@gmail.com>
- **Mobile**: +91 9110395993

---
<div align="center">
© 2026 IndusMind AI. All rights reserved.
</div>

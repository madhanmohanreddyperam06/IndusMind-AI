# IndusMind AI backend

FastAPI serves the document, extraction, graph, embedding, retrieval, Copilot and RBAC APIs. Refer to [the setup and deployment guide](../DEPLOYMENT.md) for the database, models, credentials and production image. Dependency ranges are in [requirements.txt](requirements.txt).

## Project Structure

```
backend/
├── app/
│   ├── api/                      # API endpoints
│   │   └── v1/                   # API version 1
│   │       ├── auth.py           # Authentication endpoints
│   │       └── documents.py      # Document management endpoints
│   ├── config/                   # Configuration settings
│   │   └── database.py           # Database configuration
│   ├── core/                     # Core functionality
│   │   ├── deps.py               # Dependency injection
│   │   ├── logging.py            # Logging configuration
│   │   └── security.py           # Security utilities
│   ├── database/                 # Database configuration
│   ├── models/                   # SQLAlchemy models
│   │   ├── user.py               # User model
│   │   └── document.py           # Document model
│   ├── modules/                  # Feature modules
│   │   ├── auth/                 # Authentication module
│   │   ├── document/             # Document management module
│   │   │   ├── processors/       # Document processors
│   │   │   ├── storage.py        # Storage abstraction
│   │   │   ├── service.py        # Business logic
│   │   │   └── routes.py         # API routes
│   │   └── document_processing/  # Document Intelligence Pipeline
│   │       ├── processors/       # File parsers (PDF, DOCX, TXT, CSV, Excel, Image)
│   │       ├── ocr/              # OCR engine (Tesseract)
│   │       ├── layout/           # Layout analyzer
│   │       ├── extractors/       # Text, table, image, metadata extractors
│   │       ├── normalizer/       # Document normalizer
│   │       ├── queue/            # Async processing queue and worker
│   │       ├── models.py         # Database models
│   │       ├── schemas.py        # Pydantic schemas
│   │       ├── service.py        # Business logic
│   │       ├── repository.py     # Data access layer
│   │       └── routes.py         # API routes
│   ├── repositories/             # Data access layer
│   │   └── user.py               # User repository
│   ├── middleware/               # Custom middleware
│   │   └── logging.py            # Request logging middleware
│   ├── utils/                    # Utility functions
│   ├── storage/                  # Storage configuration
│   ├── logs/                     # Application logs
│   └── tests/                    # Application tests
├── main.py                       # Application entry point
├── requirements.txt              # Python dependencies
└── README.md                     # This file
```

## Setup

Use a fresh virtual environment and the repository root environment file. Follow [local development](../DEPLOYMENT.md#local-development). Start the API in this directory with `python -m uvicorn main:app --host 127.0.0.1 --port 8000`.

## API Documentation

- Swagger UI: `http://localhost:8000/docs`
- ReDoc: `http://localhost:8000/redoc`

## Available Endpoints

### Authentication
- `POST /api/v1/auth/register` - User registration
- `POST /api/v1/auth/login` - User login (returns JWT token)
- `GET /api/v1/auth/me` - Get current user info

### Document Management
- `POST /api/v1/documents/upload` - Upload a single document
- `POST /api/v1/documents/upload/multiple` - Upload multiple documents
- `GET /api/v1/documents/` - List all documents with pagination
- `GET /api/v1/documents/{document_id}` - Get document details
- `PATCH /api/v1/documents/{document_id}` - Update document metadata
- `DELETE /api/v1/documents/{document_id}` - Delete document (soft delete)
- `GET /api/v1/documents/{document_id}/download` - Download document file
- `GET /api/v1/documents/search/query` - Search documents

### Document Processing
- `POST /api/v1/document-processing/process/{document_id}` - Process a document
- `POST /api/v1/document-processing/process-all` - Process all uploaded documents
- `GET /api/v1/document-processing/status/{document_id}` - Get processing status
- `GET /api/v1/document-processing/result/{document_id}` - Get processed document
- `GET /api/v1/document-processing/statistics/{document_id}` - Get document statistics

### System
- `GET /` - Root endpoint
- `GET /health` - Health check endpoint

## Development

To run in development mode with auto-reload:
```bash
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

## Database initialization

Startup creates tables, seeds permissions and initializes the first administrator if configured. Back up existing installations before changing schema. Legacy MySQL migrations require a compatible source database. See [storage and updates](../DEPLOYMENT.md#storage-and-updates).

## Architecture

The backend follows Clean Architecture principles with:
- **Modular design**: Each feature is a separate module
- **Repository pattern**: Data access abstraction
- **Strategy pattern**: Pluggable parsers and OCR engines
- **Factory pattern**: Dynamic parser selection
- **Dependency injection**: FastAPI's dependency system
- **SOLID principles**: Single responsibility, open/closed, Liskov substitution, interface segregation, dependency inversion

## Document Intelligence Pipeline

The document processing module transforms uploaded documents into structured, normalized Document Objects ready for:

- Entity Extraction Engine
- Relationship Extraction Engine
- Knowledge Graph Builder
- Embedding Pipeline
- RAG Pipeline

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

## Database Schema

### Core Tables
- `users` - User accounts and authentication
- `documents` - Uploaded document metadata

### Document Processing Tables
- `processed_documents` - Processed document records
- `document_sections` - Document sections and headings
- `document_paragraphs` - Extracted paragraphs
- `document_tables` - Extracted tables
- `document_images` - Extracted images
- `document_metadata` - Document metadata

## License

MIT License

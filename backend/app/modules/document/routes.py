"""Document API routes with RBAC permission and resource ownership protection."""
from fastapi import APIRouter, Form, Depends, HTTPException, status, UploadFile, File, Query, Request
from fastapi.responses import FileResponse, Response
from urllib.parse import quote
from app.modules.document.storage import MinIOStorageProvider
from sqlalchemy.orm import Session
from typing import Optional, List
from app.config.database import get_db
from app.api.dependencies import get_current_active_user, require_permission
from app.services.authorization import AuthorizationService
from app.models.user import User
from app.modules.document.constants import MAX_FILE_SIZE_BYTES
from app.modules.document.enums import DocumentCategory
from app.modules.document.service import DocumentService
from app.modules.document.schemas import (
    DocumentResponse,
    DocumentListResponse,
    DocumentUpdate,
    DocumentSearchFilters,
    UploadResponse,
    DocumentDeleteResponse,
)
from app.modules.document.enums import ProcessingStatus
from app.modules.document.exceptions import (
    DocumentException,
    FileValidationException,
    DuplicateFileException,
    DocumentNotFoundException,
    StorageException,
)
from app.core.logging import setup_logging

logger = setup_logging()
router = APIRouter()


def get_document_service(db: Session = Depends(get_db)) -> DocumentService:
    """Dependency to get document service."""
    return DocumentService(db)


@router.post("/upload", response_model=UploadResponse, status_code=status.HTTP_201_CREATED)
async def upload_document(
    request: Request,
    file: UploadFile = File(...),
    document_name: Optional[str] = Form(None, max_length=255),
    description: Optional[str] = Form(None, max_length=5000),
    tags: Optional[str] = Form(None),
    category: Optional[DocumentCategory] = Form(None),
    current_user: User = Depends(require_permission("document.upload")),
    service: DocumentService = Depends(get_document_service),
):
    """Upload a single document."""
    try:
        content = await file.read(MAX_FILE_SIZE_BYTES + 1)

        tag_list = None
        if tags:
            tag_list = [tag.strip() for tag in tags.split(",")]

        document = await service.upload_document(
            filename=file.filename or "unknown",
            content=content,
            mime_type=file.content_type or "application/octet-stream",
            document_name=document_name,
            description=description,
            tags=tag_list,
            category=category,
            uploaded_by=str(current_user.id),
        )

        logger.info(f"Document uploaded successfully: {document.id} by user {current_user.email}")
        return UploadResponse(document=document, message="Document uploaded successfully")

    except DuplicateFileException as e:
        logger.warning(f"Duplicate file upload attempt: {str(e)}")
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(e))
    except FileValidationException as e:
        logger.warning(f"File validation failed: {str(e)}")
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))
    except StorageException as e:
        logger.error(f"Storage error: {str(e)}")
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=str(e))
    except Exception as e:
        logger.error(f"Unexpected error during upload: {str(e)}")
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Failed to upload document")


@router.post("/upload/multiple", response_model=List[UploadResponse])
async def upload_multiple_documents(
    request: Request,
    files: List[UploadFile] = File(...),
    current_user: User = Depends(require_permission("document.upload")),
    service: DocumentService = Depends(get_document_service),
):
    """Upload multiple documents."""
    try:
        file_data = []
        remaining = MAX_FILE_SIZE_BYTES
        for file in files:
            content = await file.read(remaining + 1)
            remaining -= len(content)
            if remaining < 0:
                raise FileValidationException("Upload batch exceeds 100 MB")
            file_data.append((file.filename or "unknown", content, file.content_type or "application/octet-stream"))

        documents = await service.upload_multiple_documents(
            file_data,
            uploaded_by=str(current_user.id),
        )
        logger.info(f"Multiple documents uploaded by {current_user.email}: {len(documents)} files")
        return [UploadResponse(document=doc, message="Document uploaded successfully") for doc in documents]

    except DuplicateFileException as e:
        raise HTTPException(409, str(e))
    except FileValidationException as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))
    except StorageException as e:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Failed to upload documents")


@router.get("", response_model=DocumentListResponse)
def list_documents(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    filename: Optional[str] = Query(None),
    category: Optional[str] = Query(None),
    processing_status: Optional[ProcessingStatus] = Query(None, alias="status"),
    uploaded_by: Optional[str] = Query(None),
    sort_by: str = Query("uploaded_at"),
    sort_order: str = Query("desc", pattern="^(asc|desc)$"),
    current_user: User = Depends(require_permission("document.view")),
    service: DocumentService = Depends(get_document_service),
):
    """List documents with pagination, filtering, and sorting."""
    try:
        filters = DocumentSearchFilters(
            filename=filename,
            category=category,
            status=processing_status,
            uploaded_by=uploaded_by,
        )
        return service.list_documents(page, page_size, filters, sort_by, sort_order)
    except Exception as e:
        logger.error(f"Error listing documents: {str(e)}")
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Failed to list documents")


@router.get("/{document_id}", response_model=DocumentResponse)
def get_document(
    document_id: str,
    current_user: User = Depends(require_permission("document.view")),
    service: DocumentService = Depends(get_document_service),
):
    """Get document by ID."""
    try:
        return service.get_document(document_id)
    except DocumentNotFoundException as e:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Failed to get document")


@router.get("/{document_id}/download")
async def download_document(
    document_id: str,
    current_user: User = Depends(require_permission("document.download")),
    service: DocumentService = Depends(get_document_service),
):
    """Download document file."""
    try:
        if isinstance(service.storage, MinIOStorageProvider):
            data, filename, mime_type = await service.download_document(document_id)
            return Response(content=data, media_type=mime_type, headers={
                "Content-Disposition": "attachment; filename*=UTF-8''" + quote(filename)})
        file_path, filename, mime_type = await service.get_download_file(document_id)
        return FileResponse(path=file_path, filename=filename, media_type=mime_type)
    except DocumentNotFoundException as e:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Failed to download document")


@router.patch("/{document_id}", response_model=DocumentResponse)
def update_document(
    document_id: str,
    update_data: DocumentUpdate,
    request: Request,
    current_user: User = Depends(get_current_active_user),
    service: DocumentService = Depends(get_document_service),
    db: Session = Depends(get_db),
):
    """Update document metadata with resource ownership policy enforcement."""
    try:
        doc = service.get_document(document_id)
        AuthorizationService.authorize_resource(
            db=db,
            user=current_user,
            permission="document.edit",
            resource=doc,
            owner_id_field="uploaded_by",
            request=request,
            resource_type="document",
            resource_id=document_id,
        )
        return service.update_document(document_id, update_data)
    except DocumentNotFoundException as e:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(e))
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error updating document: {str(e)}")
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Failed to update document")


@router.delete("/{document_id}", response_model=DocumentDeleteResponse)
def delete_document(
    document_id: str,
    request: Request,
    current_user: User = Depends(get_current_active_user),
    service: DocumentService = Depends(get_document_service),
    db: Session = Depends(get_db),
):
    """Soft delete a document with resource ownership policy enforcement."""
    try:
        doc = service.get_document(document_id)
        AuthorizationService.authorize_resource(
            db=db,
            user=current_user,
            permission="document.delete",
            resource=doc,
            owner_id_field="uploaded_by",
            request=request,
            resource_type="document",
            resource_id=document_id,
        )
        message = service.delete_document(document_id)
        logger.info(f"Document deleted: {document_id}")
        return DocumentDeleteResponse(message=message, document_id=document_id)
    except DocumentNotFoundException as e:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(e))
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error deleting document: {str(e)}")
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Failed to delete document")


@router.get("/search/query")
def search_documents(
    query: str = Query(..., min_length=1),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    current_user: User = Depends(require_permission("document.view")),
    service: DocumentService = Depends(get_document_service),
):
    """Search documents by filename."""
    try:
        return service.search_documents(query, page, page_size)
    except Exception as e:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Failed to search documents")

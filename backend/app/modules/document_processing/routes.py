"""REST API routes for document processing."""
from fastapi import APIRouter, Depends, HTTPException, status, Request
from sqlalchemy.orm import Session
from app.config.database import get_db
from app.api.dependencies import get_current_active_user, require_permission
from app.services.authorization import AuthorizationService
from app.models.user import User
from app.modules.document_processing.service import DocumentProcessingService
from app.modules.document_processing.schemas import (
    ProcessDocumentRequest,
    ProcessAllRequest,
    ProcessingStatusResponse,
    DocumentStatisticsResponse,
    ProcessedDocumentResponse
)
from app.modules.document_processing.exceptions import DocumentProcessingException
from app.modules.document.repository import DocumentRepository
from app.core.logging import setup_logging

logger = setup_logging()
router = APIRouter()


def get_document_processing_service(db: Session = Depends(get_db)) -> DocumentProcessingService:
    """Dependency to get document processing service."""
    return DocumentProcessingService(db)


def get_document_repository(db: Session = Depends(get_db)) -> DocumentRepository:
    """Dependency to get document repository for authorization checks."""
    return DocumentRepository(db)


@router.post("/process/{document_id}", response_model=ProcessingStatusResponse)
async def process_document(
    document_id: str,
    request: ProcessDocumentRequest,
    request_obj: Request,
    current_user: User = Depends(require_permission("document.process")),
    db: Session = Depends(get_db),
    service: DocumentProcessingService = Depends(get_document_processing_service),
    doc_repo: DocumentRepository = Depends(get_document_repository),
):
    """Process a document.

    Args:
        document_id: Document ID
        request: Process request with force_reprocess flag
        request_obj: FastAPI request object for audit logging
        current_user: Authenticated user with document.process permission
        db: Database session
        service: Document processing service
        doc_repo: Document repository for authorization checks

    Returns:
        Processing status response
    """
    try:
        # Verify user has access to the specific document
        doc = doc_repo.get_by_id(document_id)
        if not doc:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Document {document_id} not found"
            )
        AuthorizationService.authorize_resource(
            db=db,
            user=current_user,
            permission="document.view",
            resource=doc,
            owner_id_field="uploaded_by",
            request=request_obj,
            resource_type="document",
            resource_id=document_id,
        )
        return await service.process_document(document_id, request.force_reprocess)
    except DocumentProcessingException as e:
        logger.error(f"Processing failed for document {document_id}: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(e)
        )
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Unexpected error processing document {document_id}: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to process document"
        )


@router.post("/process-all")
async def process_all(
    request: ProcessAllRequest,
    current_user: User = Depends(require_permission("document.process.all")),
    service: DocumentProcessingService = Depends(get_document_processing_service)
):
    """Process all uploaded documents.

    Args:
        request: Process request with force_reprocess flag
        current_user: Authenticated user with document.process.all permission
        service: Document processing service

    Returns:
        Processing results
    """
    try:
        return await service.process_all(request.force_reprocess)
    except Exception as e:
        logger.error(f"Unexpected error processing all documents: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to process documents"
        )


@router.get("/status/{document_id}", response_model=ProcessingStatusResponse)
def get_processing_status(
    document_id: str,
    request_obj: Request,
    current_user: User = Depends(require_permission("document.view")),
    db: Session = Depends(get_db),
    service: DocumentProcessingService = Depends(get_document_processing_service),
    doc_repo: DocumentRepository = Depends(get_document_repository),
):
    """Get processing status for a document.

    Args:
        document_id: Document ID
        request_obj: FastAPI request object for audit logging
        current_user: Authenticated user with document.view permission
        db: Database session
        service: Document processing service
        doc_repo: Document repository for authorization checks

    Returns:
        Processing status response
    """
    try:
        # Verify user has access to the specific document
        doc = doc_repo.get_by_id(document_id)
        if not doc:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Document {document_id} not found"
            )
        AuthorizationService.authorize_resource(
            db=db,
            user=current_user,
            permission="document.view",
            resource=doc,
            owner_id_field="uploaded_by",
            request=request_obj,
            resource_type="document",
            resource_id=document_id,
        )
        return service.get_processing_status(document_id)
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error getting processing status for {document_id}: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to get processing status"
        )


@router.get("/result/{document_id}", response_model=ProcessedDocumentResponse)
def get_processed_document(
    document_id: str,
    request_obj: Request,
    current_user: User = Depends(require_permission("document.view")),
    db: Session = Depends(get_db),
    service: DocumentProcessingService = Depends(get_document_processing_service),
    doc_repo: DocumentRepository = Depends(get_document_repository),
):
    """Get processed document result.

    Args:
        document_id: Document ID
        request_obj: FastAPI request object for audit logging
        current_user: Authenticated user with document.view permission
        db: Database session
        service: Document processing service
        doc_repo: Document repository for authorization checks

    Returns:
        Processed document response
    """
    try:
        # Verify user has access to the specific document
        doc = doc_repo.get_by_id(document_id)
        if not doc:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Document {document_id} not found"
            )
        AuthorizationService.authorize_resource(
            db=db,
            user=current_user,
            permission="document.view",
            resource=doc,
            owner_id_field="uploaded_by",
            request=request_obj,
            resource_type="document",
            resource_id=document_id,
        )
        result = service.get_processed_document(document_id)
        if not result:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Processed document not found for {document_id}"
            )
        return result
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error getting processed document {document_id}: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to get processed document"
        )


@router.get("/statistics/{document_id}", response_model=DocumentStatisticsResponse)
def get_document_statistics(
    document_id: str,
    request_obj: Request,
    current_user: User = Depends(require_permission("document.view")),
    db: Session = Depends(get_db),
    service: DocumentProcessingService = Depends(get_document_processing_service),
    doc_repo: DocumentRepository = Depends(get_document_repository),
):
    """Get document statistics.

    Args:
        document_id: Document ID
        request_obj: FastAPI request object for audit logging
        current_user: Authenticated user with document.view permission
        db: Database session
        service: Document processing service
        doc_repo: Document repository for authorization checks

    Returns:
        Document statistics response
    """
    try:
        # Verify user has access to the specific document
        doc = doc_repo.get_by_id(document_id)
        if not doc:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Document {document_id} not found"
            )
        AuthorizationService.authorize_resource(
            db=db,
            user=current_user,
            permission="document.view",
            resource=doc,
            owner_id_field="uploaded_by",
            request=request_obj,
            resource_type="document",
            resource_id=document_id,
        )
        result = service.get_document_statistics(document_id)
        if not result:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Statistics not found for {document_id}"
            )
        return result
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error getting statistics for {document_id}: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to get document statistics"
        )

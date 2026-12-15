"""Repository for processed documents."""
from typing import Optional, List, Tuple
from sqlalchemy.orm import Session
from app.modules.document.models import Document
from app.modules.document_processing.models import (
    ProcessedDocument,
    DocumentSection,
    DocumentParagraph,
    DocumentTable,
    DocumentImage,
    DocumentMetadata
)
from app.modules.document_processing.schemas import (
    ProcessedDocumentCreate,
    ProcessedDocumentUpdate,
    DocumentSectionCreate,
    DocumentParagraphCreate,
    DocumentTableCreate,
    DocumentImageCreate,
    DocumentMetadataCreate,
    DocumentMetadataUpdate
)
from app.modules.document_processing.enums import ProcessingStage


class ProcessedDocumentRepository:
    """Repository for processed document operations."""
    
    def __init__(self, db: Session):
        """Initialize repository.
        
        Args:
            db: Database session
        """
        self.db = db
    
    def create(self, data: ProcessedDocumentCreate) -> ProcessedDocument:
        """Create processed document.
        
        Args:
            data: Processed document creation data
            
        Returns:
            Created processed document
        """
        db_document = ProcessedDocument(
            document_id=data.document_id,
            title=data.title,
            language=data.language,
            page_count=data.page_count,
            file_type=data.file_type,
            raw_text=data.raw_text,
            normalized_text=data.normalized_text,
            processing_stage=data.processing_stage
        )
        
        self.db.add(db_document)
        self.db.commit()
        self.db.refresh(db_document)
        
        return db_document
    
    def get_by_document_id(self, document_id: str) -> Optional[ProcessedDocument]:
        """Get processed document by original document ID.
        
        Args:
            document_id: Original document ID
            
        Returns:
            Processed document or None
        """
        return self.db.query(ProcessedDocument).filter(
            ProcessedDocument.document_id == document_id
        ).first()
    
    def get_processed_document_by_document_id(self, document_id: str) -> Optional[ProcessedDocument]:
        return self.get_by_document_id(document_id)

    def get_all_processed_documents(self) -> List[ProcessedDocument]:
        return self.db.query(ProcessedDocument).join(Document).filter(
            Document.is_deleted.is_(False), ProcessedDocument.processing_stage == ProcessingStage.COMPLETED
        ).all()

    def get_by_id(self, id: str) -> Optional[ProcessedDocument]:
        return self.db.query(ProcessedDocument).filter(
            ProcessedDocument.id == id
        ).first()

    def update(self, id: str, data: ProcessedDocumentUpdate) -> Optional[ProcessedDocument]:
        db_document = self.get_by_id(id)
        if not db_document:
            return None

        update_data = data.model_dump(exclude_unset=True)
        for field, value in update_data.items():
            setattr(db_document, field, value)

        self.db.commit()
        self.db.refresh(db_document)

        return db_document
    
    def update_processing_stage(
        self,
        document_id: str,
        stage: ProcessingStage,
        error_message: Optional[str] = None
    ) -> Optional[ProcessedDocument]:
        """Update processing stage.
        
        Args:
            document_id: Document ID
            stage: New processing stage
            error_message: Error message if failed
            
        Returns:
            Updated processed document or None
        """
        db_document = self.get_by_document_id(document_id)
        if not db_document:
            return None
        
        db_document.processing_stage = stage
        
        if error_message:
            db_document.error_message = error_message
            db_document.error_stage = stage
        
        self.db.commit()
        self.db.refresh(db_document)
        
        return db_document
    
    def delete(self, id: str) -> bool:
        """Delete processed document.
        
        Args:
            id: Processed document ID
            
        Returns:
            True if deleted
        """
        db_document = self.get_by_id(id)
        if not db_document:
            return False
        
        self.db.delete(db_document)
        self.db.commit()
        
        return True
    
    def list_all(
        self,
        skip: int = 0,
        limit: int = 100,
        stage: Optional[ProcessingStage] = None
    ) -> Tuple[List[ProcessedDocument], int]:
        """List processed documents with pagination.
        
        Args:
            skip: Number of records to skip
            limit: Number of records to return
            stage: Filter by processing stage
            
        Returns:
            Tuple of (documents, total count)
        """
        query = self.db.query(ProcessedDocument)
        
        if stage:
            query = query.filter(ProcessedDocument.processing_stage == stage)
        
        total = query.count()
        documents = query.offset(skip).limit(limit).all()
        
        return documents, total
    
    def create_section(self, data: DocumentSectionCreate) -> DocumentSection:
        """Create document section.
        
        Args:
            data: Section creation data
            
        Returns:
            Created section
        """
        db_section = DocumentSection(**data.model_dump())
        self.db.add(db_section)
        self.db.flush()
        self.db.refresh(db_section)
        return db_section
    
    def get_sections_by_document(self, processed_document_id: str) -> List[DocumentSection]:
        """Get sections by processed document ID.
        
        Args:
            processed_document_id: Processed document ID
            
        Returns:
            List of sections
        """
        return self.db.query(DocumentSection).filter(
            DocumentSection.processed_document_id == processed_document_id
        ).order_by(DocumentSection.order_index).all()
    
    def create_paragraph(self, data: DocumentParagraphCreate) -> DocumentParagraph:
        """Create document paragraph.
        
        Args:
            data: Paragraph creation data
            
        Returns:
            Created paragraph
        """
        db_paragraph = DocumentParagraph(**data.model_dump())
        self.db.add(db_paragraph)
        self.db.flush()
        self.db.refresh(db_paragraph)
        return db_paragraph
    
    def get_paragraphs_by_document(self, processed_document_id: str) -> List[DocumentParagraph]:
        """Get paragraphs by processed document ID.
        
        Args:
            processed_document_id: Processed document ID
            
        Returns:
            List of paragraphs
        """
        return self.db.query(DocumentParagraph).filter(
            DocumentParagraph.processed_document_id == processed_document_id
        ).order_by(DocumentParagraph.order_index).all()
    
    def create_table(self, data: DocumentTableCreate) -> DocumentTable:
        """Create document table.
        
        Args:
            data: Table creation data
            
        Returns:
            Created table
        """
        db_table = DocumentTable(**data.model_dump())
        self.db.add(db_table)
        self.db.flush()
        self.db.refresh(db_table)
        return db_table
    
    def get_tables_by_document(self, processed_document_id: str) -> List[DocumentTable]:
        """Get tables by processed document ID.
        
        Args:
            processed_document_id: Processed document ID
            
        Returns:
            List of tables
        """
        return self.db.query(DocumentTable).filter(
            DocumentTable.processed_document_id == processed_document_id
        ).order_by(DocumentTable.order_index).all()
    
    def create_image(self, data: DocumentImageCreate) -> DocumentImage:
        """Create document image.
        
        Args:
            data: Image creation data
            
        Returns:
            Created image
        """
        db_image = DocumentImage(**data.model_dump())
        self.db.add(db_image)
        self.db.flush()
        self.db.refresh(db_image)
        return db_image
    
    def get_images_by_document(self, processed_document_id: str) -> List[DocumentImage]:
        """Get images by processed document ID.
        
        Args:
            processed_document_id: Processed document ID
            
        Returns:
            List of images
        """
        return self.db.query(DocumentImage).filter(
            DocumentImage.processed_document_id == processed_document_id
        ).order_by(DocumentImage.order_index).all()
    
    def create_metadata(self, data: DocumentMetadataCreate) -> DocumentMetadata:
        """Create document metadata.
        
        Args:
            data: Metadata creation data
            
        Returns:
            Created metadata
        """
        db_metadata = DocumentMetadata(**data.model_dump())
        self.db.add(db_metadata)
        self.db.flush()
        self.db.refresh(db_metadata)
        return db_metadata
    
    def get_metadata_by_document(self, processed_document_id: str) -> Optional[DocumentMetadata]:
        """Get metadata by processed document ID.
        
        Args:
            processed_document_id: Processed document ID
            
        Returns:
            Document metadata or None
        """
        return self.db.query(DocumentMetadata).filter(
            DocumentMetadata.processed_document_id == processed_document_id
        ).first()
    
    def update_metadata(
        self,
        processed_document_id: str,
        data: DocumentMetadataUpdate
    ) -> Optional[DocumentMetadata]:
        """Update document metadata.
        
        Args:
            processed_document_id: Processed document ID
            data: Update data
            
        Returns:
            Updated metadata or None
        """
        db_metadata = self.get_metadata_by_document(processed_document_id)
        if not db_metadata:
            return None
        
        update_data = data.model_dump(exclude_unset=True)
        for field, value in update_data.items():
            setattr(db_metadata, field, value)

        self.db.flush()
        self.db.refresh(db_metadata)

        return db_metadata

    def save_canonical_document(self, canonical_document, document_id: str) -> ProcessedDocument:
        existing = self.get_by_document_id(document_id)

        if existing:
            processed_doc = existing
        else:
            create_data = ProcessedDocumentCreate(
                document_id=document_id,
                title=canonical_document.title,
                language=canonical_document.language,
                page_count=canonical_document.page_count,
                raw_text=canonical_document.raw_text,
                normalized_text=canonical_document.normalized_text,
                processing_stage=ProcessingStage.COMPLETED
            )
            processed_doc = self.create(create_data)

        processed_doc.title = canonical_document.title
        processed_doc.language = canonical_document.language
        processed_doc.page_count = canonical_document.page_count
        processed_doc.raw_text = canonical_document.raw_text
        processed_doc.normalized_text = canonical_document.normalized_text

        if canonical_document.statistics:
            processed_doc.word_count = canonical_document.statistics.words
            processed_doc.character_count = canonical_document.statistics.characters
            processed_doc.paragraph_count = canonical_document.statistics.paragraphs
            processed_doc.table_count = canonical_document.statistics.tables
            processed_doc.image_count = canonical_document.statistics.images
            processed_doc.section_count = canonical_document.statistics.sections

        if canonical_document.processing_information:
            info = canonical_document.processing_information
            processed_doc.parser_used = info.parser_used
            processed_doc.ocr_used = info.ocr_used
            processed_doc.ocr_provider = info.ocr_provider
            if info.processing_started_at:
                processed_doc.processing_started_at = info.processing_started_at
            if info.processing_completed_at:
                processed_doc.processing_completed_at = info.processing_completed_at
            if info.processing_duration_seconds is not None:
                processed_doc.processing_duration_seconds = info.processing_duration_seconds

        self.db.flush()
        self.db.refresh(processed_doc)

        if existing:
            self.db.query(DocumentParagraph).filter(
                DocumentParagraph.processed_document_id == processed_doc.id
            ).delete()
            self.db.query(DocumentSection).filter(
                DocumentSection.processed_document_id == processed_doc.id
            ).delete()
            self.db.query(DocumentTable).filter(
                DocumentTable.processed_document_id == processed_doc.id
            ).delete()
            self.db.query(DocumentImage).filter(
                DocumentImage.processed_document_id == processed_doc.id
            ).delete()

        for section in canonical_document.sections:
            self.create_section(DocumentSectionCreate(
                processed_document_id=processed_doc.id,
                title=section.title,
                level=section.level,
                page_number=section.page_number,
                content=section.content,
                order_index=section.order_index
            ))

        for para in canonical_document.paragraphs:
            position = para.position
            self.create_paragraph(DocumentParagraphCreate(
                processed_document_id=processed_doc.id,
                text=para.text,
                page_number=para.page,
                bbox_x0=position.x0 if position else None,
                bbox_y0=position.y0 if position else None,
                bbox_x1=position.x1 if position else None,
                bbox_y1=position.y1 if position else None,
                font_size=para.font_size,
                font_name=para.font_name,
                is_heading=para.is_heading,
                heading_level=para.heading_level,
                order_index=para.order_index
            ))

        for table in canonical_document.tables:
            position = table.position
            self.create_table(DocumentTableCreate(
                processed_document_id=processed_doc.id,
                page_number=table.page,
                row_count=len(table.rows) if table.rows else 0,
                column_count=len(table.headers) if table.headers else (len(table.rows[0]) if table.rows else 0),
                headers=table.headers,
                rows=table.rows,
                raw_html=table.raw_html,
                csv_representation=table.csv_representation,
                bbox_x0=position.x0 if position else None,
                bbox_y0=position.y0 if position else None,
                bbox_x1=position.x1 if position else None,
                bbox_y1=position.y1 if position else None,
                order_index=table.order_index
            ))

        for image in canonical_document.images:
            position = image.position
            self.create_image(DocumentImageCreate(
                processed_document_id=processed_doc.id,
                page_number=image.page,
                caption=image.caption,
                image_path=image.path,
                width=image.width,
                height=image.height,
                format=image.format,
                bbox_x0=position.x0 if position else None,
                bbox_y0=position.y0 if position else None,
                bbox_x1=position.x1 if position else None,
                bbox_y1=position.y1 if position else None,
                order_index=image.order_index
            ))

        meta = canonical_document.metadata
        keywords_str = ','.join(meta.keywords) if meta and meta.keywords else None
        meta_fields = dict(
            author=meta.author if meta else None,
            creation_date=meta.creation_date if meta else None,
            modification_date=meta.modification_date if meta else None,
            document_version=meta.document_version if meta else None,
            subject=meta.subject if meta else None,
            keywords=keywords_str,
            additional_metadata=meta.additional_metadata if meta else None,
        )
        existing_metadata = self.get_metadata_by_document(processed_doc.id)
        if existing_metadata:
            self.update_metadata(processed_doc.id, DocumentMetadataUpdate(**meta_fields))
        else:
            self.create_metadata(DocumentMetadataCreate(processed_document_id=processed_doc.id, **meta_fields))

        self.db.commit()
        return processed_doc


DocumentProcessingRepository = ProcessedDocumentRepository

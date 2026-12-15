"""Database models for document processing module."""
import uuid
from datetime import datetime, timezone
from sqlalchemy import Column, String, Integer, Float, JSON, DateTime, ForeignKey, Text, Boolean
from sqlalchemy.orm import relationship
from sqlalchemy.dialects.mysql import LONGTEXT
from app.config.database import Base
from app.modules.document_processing.enums import ProcessingStage, DocumentLanguage, FileType


DOCUMENT_TEXT = Text().with_variant(LONGTEXT(), "mysql")


class ProcessedDocument(Base):
    """Processed document model."""
    __tablename__ = "processed_documents"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    document_id = Column(String(36), ForeignKey("documents.id"), nullable=False, unique=True)
    
    title = Column(String(500), nullable=True)
    language = Column(String(50), default=DocumentLanguage.UNKNOWN)
    page_count = Column(Integer, nullable=True)
    file_type = Column(String(20), nullable=True)
    
    word_count = Column(Integer, nullable=True)
    character_count = Column(Integer, nullable=True)
    paragraph_count = Column(Integer, nullable=True)
    table_count = Column(Integer, nullable=True)
    image_count = Column(Integer, nullable=True)
    section_count = Column(Integer, nullable=True)
    
    raw_text = Column(DOCUMENT_TEXT, nullable=True)
    normalized_text = Column(DOCUMENT_TEXT, nullable=True)
    
    processing_stage = Column(String(50), default=ProcessingStage.UPLOADED)
    processing_started_at = Column(DateTime, nullable=True)
    processing_completed_at = Column(DateTime, nullable=True)
    processing_duration_seconds = Column(Float, nullable=True)
    parser_used = Column(String(100), nullable=True)
    ocr_used = Column(Boolean, default=False)
    ocr_provider = Column(String(50), nullable=True)
    
    error_message = Column(Text, nullable=True)
    error_stage = Column(String(50), nullable=True)
    
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    updated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))
    
    sections = relationship("DocumentSection", back_populates="document", cascade="all, delete-orphan")
    paragraphs = relationship("DocumentParagraph", back_populates="document", cascade="all, delete-orphan")
    tables = relationship("DocumentTable", back_populates="document", cascade="all, delete-orphan")
    images = relationship("DocumentImage", back_populates="document", cascade="all, delete-orphan")
    doc_metadata = relationship("DocumentMetadata", back_populates="document", uselist=False, cascade="all, delete-orphan")
    
    @property
    def text_content(self):
        return self.normalized_text or self.raw_text or ""

    @property
    def document_type(self):
        return self.file_type

    def to_dict(self):
        pages = {}
        for para in sorted(self.paragraphs or [], key=lambda p: p.order_index or 0):
            if para.page_number is not None:
                pages.setdefault(para.page_number, []).append(para.text)
        return {
            "id": self.id,
            "document_id": self.document_id,
            "title": self.title,
            "language": self.language,
            "page_count": self.page_count,
            "file_type": self.file_type,
            "document_type": getattr(self.file_type, "value", self.file_type),
            "text_content": self.normalized_text or self.raw_text or "",
            "raw_text": self.raw_text,
            "normalized_text": self.normalized_text,
            "pages": [
                {"page_number": p, "text": "\n".join(pages[p])} for p in sorted(pages)
            ],
            "word_count": self.word_count,
            "character_count": self.character_count,
            "paragraph_count": self.paragraph_count,
            "table_count": self.table_count,
            "image_count": self.image_count,
            "section_count": self.section_count,
            "processing_stage": self.processing_stage,
            "processing_started_at": self.processing_started_at.isoformat() if self.processing_started_at else None,
            "processing_completed_at": self.processing_completed_at.isoformat() if self.processing_completed_at else None,
            "processing_duration_seconds": self.processing_duration_seconds,
            "parser_used": self.parser_used,
            "ocr_used": self.ocr_used,
            "ocr_provider": self.ocr_provider,
            "error_message": self.error_message,
            "error_stage": self.error_stage,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }

    def __repr__(self):
        return f"<ProcessedDocument(id={self.id}, document_id={self.document_id}, title={self.title})>"


class DocumentSection(Base):
    """Document section model."""
    __tablename__ = "document_sections"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    processed_document_id = Column(String(36), ForeignKey("processed_documents.id"), nullable=False)
    
    title = Column(String(500), nullable=True)
    level = Column(Integer, nullable=True)
    page_number = Column(Integer, nullable=True)
    content = Column(DOCUMENT_TEXT, nullable=True)
    order_index = Column(Integer, nullable=True)
    
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    
    document = relationship("ProcessedDocument", back_populates="sections")
    
    def __repr__(self):
        return f"<DocumentSection(id={self.id}, title={self.title}, level={self.level})>"


class DocumentParagraph(Base):
    """Document paragraph model."""
    __tablename__ = "document_paragraphs"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    processed_document_id = Column(String(36), ForeignKey("processed_documents.id"), nullable=False)
    section_id = Column(String(36), ForeignKey("document_sections.id"), nullable=True)
    
    text = Column(DOCUMENT_TEXT, nullable=False)
    page_number = Column(Integer, nullable=True)
    
    bbox_x0 = Column(Float, nullable=True)
    bbox_y0 = Column(Float, nullable=True)
    bbox_x1 = Column(Float, nullable=True)
    bbox_y1 = Column(Float, nullable=True)
    
    font_size = Column(Float, nullable=True)
    font_name = Column(String(100), nullable=True)
    is_heading = Column(Boolean, default=False)
    heading_level = Column(Integer, nullable=True)
    
    order_index = Column(Integer, nullable=True)
    
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    
    document = relationship("ProcessedDocument", back_populates="paragraphs")
    
    def __repr__(self):
        return f"<DocumentParagraph(id={self.id}, page={self.page_number})>"


class DocumentTable(Base):
    """Document table model."""
    __tablename__ = "document_tables"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    processed_document_id = Column(String(36), ForeignKey("processed_documents.id"), nullable=False)
    
    page_number = Column(Integer, nullable=True)
    row_count = Column(Integer, nullable=True)
    column_count = Column(Integer, nullable=True)
    
    headers = Column(JSON, nullable=True)
    rows = Column(JSON, nullable=True)
    raw_html = Column(DOCUMENT_TEXT, nullable=True)
    csv_representation = Column(DOCUMENT_TEXT, nullable=True)
    
    bbox_x0 = Column(Float, nullable=True)
    bbox_y0 = Column(Float, nullable=True)
    bbox_x1 = Column(Float, nullable=True)
    bbox_y1 = Column(Float, nullable=True)
    
    order_index = Column(Integer, nullable=True)
    
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    
    document = relationship("ProcessedDocument", back_populates="tables")
    
    def __repr__(self):
        return f"<DocumentTable(id={self.id}, page={self.page_number}, rows={self.row_count})>"


class DocumentImage(Base):
    """Document image model."""
    __tablename__ = "document_images"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    processed_document_id = Column(String(36), ForeignKey("processed_documents.id"), nullable=False)
    
    page_number = Column(Integer, nullable=True)
    caption = Column(Text, nullable=True)
    image_path = Column(String(500), nullable=True)
    
    width = Column(Integer, nullable=True)
    height = Column(Integer, nullable=True)
    format = Column(String(10), nullable=True)
    
    bbox_x0 = Column(Float, nullable=True)
    bbox_y0 = Column(Float, nullable=True)
    bbox_x1 = Column(Float, nullable=True)
    bbox_y1 = Column(Float, nullable=True)
    
    order_index = Column(Integer, nullable=True)
    
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    
    document = relationship("ProcessedDocument", back_populates="images")
    
    def __repr__(self):
        return f"<DocumentImage(id={self.id}, page={self.page_number})>"


class DocumentMetadata(Base):
    """Document metadata model."""
    __tablename__ = "document_metadata"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    processed_document_id = Column(String(36), ForeignKey("processed_documents.id"), nullable=False, unique=True)
    
    author = Column(String(500), nullable=True)
    
    creation_date = Column(DateTime, nullable=True)
    modification_date = Column(DateTime, nullable=True)
    
    document_version = Column(String(100), nullable=True)
    subject = Column(String(500), nullable=True)
    keywords = Column(Text, nullable=True)
    
    additional_metadata = Column(JSON, nullable=True)
    
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    updated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))
    
    document = relationship("ProcessedDocument", back_populates="doc_metadata")
    
    def __repr__(self):
        return f"<DocumentMetadata(id={self.id}, author={self.author})>"

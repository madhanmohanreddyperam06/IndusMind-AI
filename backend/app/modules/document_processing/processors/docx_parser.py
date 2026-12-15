"""DOCX parser using python-docx."""
from docx import Document
from typing import List, Optional
import uuid
from app.modules.document_processing.processors.base_parser import BaseParser
from app.modules.document_processing.schemas import (
    CanonicalDocument,
    ParagraphSchema,
    SectionSchema,
    TableSchema,
    DocumentMetadataSchema,
    ProcessingInformation,
    DocumentStatistics
)
from app.modules.document_processing.enums import DocumentLanguage
from app.modules.document_processing.exceptions import ParserException


class DOCXParser(BaseParser):
    """DOCX parser using python-docx."""
    
    def validate_file(self) -> bool:
        """Validate DOCX file."""
        if self.get_file_extension() != '.docx':
            raise ParserException(f"Invalid file type for DOCX parser: {self.get_file_extension()}")
        
        try:
            Document(str(self.file_path))
            return True
        except Exception as e:
            raise ParserException(f"Invalid DOCX file: {str(e)}")
    
    def parse(self) -> CanonicalDocument:
        """Parse DOCX document and return canonical document object.
        
        Returns:
            CanonicalDocument: Structured document object
            
        Raises:
            ParserException: If parsing fails
        """
        try:
            doc = Document(str(self.file_path))
            
            metadata = self._extract_metadata(doc)
            
            paragraphs, sections = self._extract_text_content(doc)
            
            tables = self._extract_tables(doc)
            
            statistics = self._calculate_statistics(paragraphs, tables, sections)
            
            document = CanonicalDocument(
                id=str(uuid.uuid4()),
                document_id=self.document_id,
                title=metadata.title or self.extract_title_from_filename(),
                language=metadata.language,
                page_count=metadata.page_count,
                sections=sections,
                paragraphs=paragraphs,
                tables=tables,
                images=[],
                metadata=metadata,
                statistics=statistics,
                raw_text=self._extract_raw_text(doc),
                normalized_text=self._normalize_text(paragraphs, sections=sections, tables=tables),
                processing_information=ProcessingInformation(
                    parser_used=self.__class__.__name__,
                    ocr_used=False
                )
            )
            
            return document
            
        except Exception as e:
            raise ParserException(f"Failed to parse DOCX: {str(e)}")
    
    def _extract_metadata(self, doc: Document) -> DocumentMetadataSchema:
        """Extract DOCX metadata.
        
        Args:
            doc: python-docx Document object
            
        Returns:
            DocumentMetadataSchema: Document metadata
        """
        core_props = doc.core_properties
        
        return DocumentMetadataSchema(
            title=core_props.title,
            author=core_props.author,
            creation_date=core_props.created,
            modification_date=core_props.modified,
            language=DocumentLanguage.UNKNOWN,
            page_count=None,
            subject=core_props.subject,
            keywords=core_props.keywords.split(',') if core_props.keywords else []
        )
    
    def _extract_text_content(self, doc: Document) -> tuple[List[ParagraphSchema], List[SectionSchema]]:
        """Extract text content with heading detection.
        
        Args:
            doc: python-docx Document object
            
        Returns:
            Tuple of (paragraphs, sections)
        """
        paragraphs = []
        sections = []
        paragraph_index = 0
        
        for para in doc.paragraphs:
            text = para.text.strip()
            if not text:
                continue
            
            if para.style and para.style.name.startswith('Heading'):
                heading_level = self._get_heading_level_from_style(para.style.name)
                sections.append(SectionSchema(
                    title=text,
                    level=heading_level,
                    order_index=len(sections)
                ))
            else:
                paragraphs.append(ParagraphSchema(
                    paragraph_id=str(uuid.uuid4()),
                    text=text,
                    order_index=paragraph_index
                ))
                paragraph_index += 1
        
        return paragraphs, sections
    
    def _extract_tables(self, doc: Document) -> List[TableSchema]:
        """Extract tables from DOCX.
        
        Args:
            doc: python-docx Document object
            
        Returns:
            List of TableSchema objects
        """
        tables = []
        
        for table_idx, table in enumerate(doc.tables):
            if not table.rows or len(table.rows) < 2:
                continue
            
            headers = [cell.text.strip() for cell in table.rows[0].cells]
            
            rows = []
            for row in table.rows[1:]:
                rows.append([cell.text.strip() for cell in row.cells])
            
            csv_lines = [','.join(headers)]
            csv_lines.extend([','.join(row) for row in rows])
            csv_representation = '\n'.join(csv_lines)
            
            tables.append(TableSchema(
                table_id=str(uuid.uuid4()),
                headers=headers,
                rows=rows,
                csv_representation=csv_representation,
                row_count=len(rows),
                column_count=len(headers),
                order_index=len(tables)
            ))
        
        return tables
    
    def _extract_raw_text(self, doc: Document) -> str:
        """Extract raw text from DOCX.
        
        Args:
            doc: python-docx Document object
            
        Returns:
            Raw text content
        """
        parts = [para.text for para in doc.paragraphs if para.text and para.text.strip()]
        for table in doc.tables:
            for row in table.rows:
                row_text = " | ".join(cell.text.strip() for cell in row.cells if cell.text and cell.text.strip())
                if row_text:
                    parts.append(row_text)
        return "\n".join(parts)
    
    def _normalize_text(
        self,
        paragraphs: List[ParagraphSchema],
        sections: Optional[List[SectionSchema]] = None,
        tables: Optional[List[TableSchema]] = None
    ) -> str:
        """Normalize text from paragraphs, headings, and tables.
        
        Args:
            paragraphs: List of paragraph schemas
            sections: Optional list of section schemas
            tables: Optional list of table schemas
            
        Returns:
            Normalized text
        """
        blocks: List[str] = []
        if sections:
            blocks.extend(s.title for s in sections if s.title and s.title.strip())
        blocks.extend(p.text for p in paragraphs if p.text and p.text.strip())
        if tables:
            for table in tables:
                if table.csv_representation and table.csv_representation.strip():
                    blocks.append(table.csv_representation.strip())
        return '\n\n'.join(blocks)
    
    def _calculate_statistics(
        self,
        paragraphs: List[ParagraphSchema],
        tables: List[TableSchema],
        sections: List[SectionSchema]
    ) -> DocumentStatistics:
        """Calculate document statistics.
        
        Returns:
            DocumentStatistics object
        """
        text_chunks = [p.text for p in paragraphs if p.text]
        text_chunks.extend(s.title for s in sections if s.title)
        for table in tables:
            if table.csv_representation:
                text_chunks.append(table.csv_representation)
        word_count = sum(len(chunk.split()) for chunk in text_chunks)
        character_count = sum(len(chunk) for chunk in text_chunks)
        
        return DocumentStatistics(
            pages=1,
            words=word_count,
            characters=character_count,
            paragraphs=len(paragraphs),
            tables=len(tables),
            images=0,
            sections=len(sections)
        )
    
    def _get_heading_level_from_style(self, style_name: str) -> int:
        """Extract heading level from style name.
        
        Args:
            style_name: Style name (e.g., 'Heading 1')
            
        Returns:
            Heading level (1-6)
        """
        try:
            return int(style_name.split()[-1])
        except (ValueError, IndexError):
            return 1

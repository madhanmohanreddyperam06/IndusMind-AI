"""Create document processing tables for processed documents, sections, paragraphs, tables, images, and metadata.

Revision ID: 002_document_processing
Revises: 001_rbac_tables
Create Date: 2026-10-04

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '002_document_processing'
down_revision: Union[str, None] = '001_rbac_tables'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Create processed_documents table
    op.create_table(
        'processed_documents',
        sa.Column('id', sa.String(36), nullable=False),
        sa.Column('document_id', sa.String(36), nullable=False),
        sa.Column('title', sa.String(500), nullable=True),
        sa.Column('language', sa.String(50), nullable=True),
        sa.Column('page_count', sa.Integer(), nullable=True),
        sa.Column('file_type', sa.String(20), nullable=True),
        sa.Column('word_count', sa.Integer(), nullable=True),
        sa.Column('character_count', sa.Integer(), nullable=True),
        sa.Column('paragraph_count', sa.Integer(), nullable=True),
        sa.Column('table_count', sa.Integer(), nullable=True),
        sa.Column('image_count', sa.Integer(), nullable=True),
        sa.Column('section_count', sa.Integer(), nullable=True),
        sa.Column('raw_text', sa.Text(), nullable=True),
        sa.Column('normalized_text', sa.Text(), nullable=True),
        sa.Column('processing_stage', sa.String(50), nullable=True),
        sa.Column('processing_started_at', sa.DateTime(), nullable=True),
        sa.Column('processing_completed_at', sa.DateTime(), nullable=True),
        sa.Column('processing_duration_seconds', sa.Float(), nullable=True),
        sa.Column('parser_used', sa.String(100), nullable=True),
        sa.Column('ocr_used', sa.Boolean(), nullable=True),
        sa.Column('ocr_provider', sa.String(50), nullable=True),
        sa.Column('error_message', sa.Text(), nullable=True),
        sa.Column('error_stage', sa.String(50), nullable=True),
        sa.Column('created_at', sa.DateTime(), nullable=True),
        sa.Column('updated_at', sa.DateTime(), nullable=True),
        sa.ForeignKeyConstraint(['document_id'], ['documents.id'], ),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('document_id')
    )
    op.create_index(op.f('ix_processed_documents_document_id'), 'processed_documents', ['document_id'], unique=True)
    
    # Create document_sections table
    op.create_table(
        'document_sections',
        sa.Column('id', sa.String(36), nullable=False),
        sa.Column('processed_document_id', sa.String(36), nullable=False),
        sa.Column('title', sa.String(500), nullable=True),
        sa.Column('level', sa.Integer(), nullable=True),
        sa.Column('page_number', sa.Integer(), nullable=True),
        sa.Column('content', sa.Text(), nullable=True),
        sa.Column('order_index', sa.Integer(), nullable=True),
        sa.Column('created_at', sa.DateTime(), nullable=True),
        sa.ForeignKeyConstraint(['processed_document_id'], ['processed_documents.id'], ),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_document_sections_processed_document_id'), 'document_sections', ['processed_document_id'], unique=False)
    
    # Create document_paragraphs table
    op.create_table(
        'document_paragraphs',
        sa.Column('id', sa.String(36), nullable=False),
        sa.Column('processed_document_id', sa.String(36), nullable=False),
        sa.Column('section_id', sa.String(36), nullable=True),
        sa.Column('text', sa.Text(), nullable=False),
        sa.Column('page_number', sa.Integer(), nullable=True),
        sa.Column('bbox_x0', sa.Float(), nullable=True),
        sa.Column('bbox_y0', sa.Float(), nullable=True),
        sa.Column('bbox_x1', sa.Float(), nullable=True),
        sa.Column('bbox_y1', sa.Float(), nullable=True),
        sa.Column('font_size', sa.Float(), nullable=True),
        sa.Column('font_name', sa.String(100), nullable=True),
        sa.Column('is_heading', sa.Boolean(), nullable=True),
        sa.Column('heading_level', sa.Integer(), nullable=True),
        sa.Column('order_index', sa.Integer(), nullable=True),
        sa.Column('created_at', sa.DateTime(), nullable=True),
        sa.ForeignKeyConstraint(['processed_document_id'], ['processed_documents.id'], ),
        sa.ForeignKeyConstraint(['section_id'], ['document_sections.id'], ),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_document_paragraphs_processed_document_id'), 'document_paragraphs', ['processed_document_id'], unique=False)
    op.create_index(op.f('ix_document_paragraphs_section_id'), 'document_paragraphs', ['section_id'], unique=False)
    
    # Create document_tables table
    op.create_table(
        'document_tables',
        sa.Column('id', sa.String(36), nullable=False),
        sa.Column('processed_document_id', sa.String(36), nullable=False),
        sa.Column('page_number', sa.Integer(), nullable=True),
        sa.Column('row_count', sa.Integer(), nullable=True),
        sa.Column('column_count', sa.Integer(), nullable=True),
        sa.Column('headers', sa.JSON(), nullable=True),
        sa.Column('rows', sa.JSON(), nullable=True),
        sa.Column('raw_html', sa.Text(), nullable=True),
        sa.Column('csv_representation', sa.Text(), nullable=True),
        sa.Column('bbox_x0', sa.Float(), nullable=True),
        sa.Column('bbox_y0', sa.Float(), nullable=True),
        sa.Column('bbox_x1', sa.Float(), nullable=True),
        sa.Column('bbox_y1', sa.Float(), nullable=True),
        sa.Column('order_index', sa.Integer(), nullable=True),
        sa.Column('created_at', sa.DateTime(), nullable=True),
        sa.ForeignKeyConstraint(['processed_document_id'], ['processed_documents.id'], ),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_document_tables_processed_document_id'), 'document_tables', ['processed_document_id'], unique=False)
    
    # Create document_images table
    op.create_table(
        'document_images',
        sa.Column('id', sa.String(36), nullable=False),
        sa.Column('processed_document_id', sa.String(36), nullable=False),
        sa.Column('page_number', sa.Integer(), nullable=True),
        sa.Column('caption', sa.Text(), nullable=True),
        sa.Column('image_path', sa.String(500), nullable=True),
        sa.Column('width', sa.Integer(), nullable=True),
        sa.Column('height', sa.Integer(), nullable=True),
        sa.Column('format', sa.String(10), nullable=True),
        sa.Column('bbox_x0', sa.Float(), nullable=True),
        sa.Column('bbox_y0', sa.Float(), nullable=True),
        sa.Column('bbox_x1', sa.Float(), nullable=True),
        sa.Column('bbox_y1', sa.Float(), nullable=True),
        sa.Column('order_index', sa.Integer(), nullable=True),
        sa.Column('created_at', sa.DateTime(), nullable=True),
        sa.ForeignKeyConstraint(['processed_document_id'], ['processed_documents.id'], ),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_document_images_processed_document_id'), 'document_images', ['processed_document_id'], unique=False)
    
    # Create document_metadata table
    op.create_table(
        'document_metadata',
        sa.Column('id', sa.String(36), nullable=False),
        sa.Column('processed_document_id', sa.String(36), nullable=False),
        sa.Column('author', sa.String(500), nullable=True),
        sa.Column('creation_date', sa.DateTime(), nullable=True),
        sa.Column('modification_date', sa.DateTime(), nullable=True),
        sa.Column('document_version', sa.String(100), nullable=True),
        sa.Column('subject', sa.String(500), nullable=True),
        sa.Column('keywords', sa.Text(), nullable=True),
        sa.Column('additional_metadata', sa.JSON(), nullable=True),
        sa.Column('created_at', sa.DateTime(), nullable=True),
        sa.Column('updated_at', sa.DateTime(), nullable=True),
        sa.ForeignKeyConstraint(['processed_document_id'], ['processed_documents.id'], ),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('processed_document_id')
    )
    op.create_index(op.f('ix_document_metadata_processed_document_id'), 'document_metadata', ['processed_document_id'], unique=True)


def downgrade() -> None:
    op.drop_index(op.f('ix_document_metadata_processed_document_id'), table_name='document_metadata')
    op.drop_table('document_metadata')
    
    op.drop_index(op.f('ix_document_images_processed_document_id'), table_name='document_images')
    op.drop_table('document_images')
    
    op.drop_index(op.f('ix_document_tables_processed_document_id'), table_name='document_tables')
    op.drop_table('document_tables')
    
    op.drop_index(op.f('ix_document_paragraphs_section_id'), table_name='document_paragraphs')
    op.drop_index(op.f('ix_document_paragraphs_processed_document_id'), table_name='document_paragraphs')
    op.drop_table('document_paragraphs')
    
    op.drop_index(op.f('ix_document_sections_processed_document_id'), table_name='document_sections')
    op.drop_table('document_sections')
    
    op.drop_index(op.f('ix_processed_documents_document_id'), table_name='processed_documents')
    op.drop_table('processed_documents')

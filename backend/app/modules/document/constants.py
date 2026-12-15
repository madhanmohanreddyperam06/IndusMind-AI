"""Document module constants."""
import os

MAX_FILE_SIZE_MB = 100
MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024

ALLOWED_EXTENSIONS = {
    'pdf', 'docx', 'doc', 'txt', 'csv', 'xlsx', 'xls',
    'png', 'jpeg', 'jpg', 'tiff', 'bmp'
}

ALLOWED_MIME_TYPES = {
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'text/plain',
    'text/csv',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'image/png',
    'image/jpeg',
    'image/jpg',
    'image/tiff',
    'image/bmp',
}

from app.config.settings import settings
STORAGE_BASE_DIR = settings.storage_dir
DOCUMENTS_STORAGE_DIR = os.path.join(STORAGE_BASE_DIR, 'documents')

DEFAULT_PAGE_SIZE = 20
MAX_PAGE_SIZE = 100

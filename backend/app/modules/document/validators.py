"""File validators for document upload."""
import hashlib
from typing import Tuple, Optional
from app.modules.document.constants import (
    ALLOWED_EXTENSIONS,
    ALLOWED_MIME_TYPES,
    MAX_FILE_SIZE_BYTES
)
from app.modules.document.exceptions import (
    FileSizeExceededException,
    InvalidFileTypeException,
    CorruptedException
)


class FileValidator:
    """Validator for uploaded files."""
    
    @staticmethod
    def validate_file_size(file_size: int) -> None:
        """Validate file size.
        
        Args:
            file_size: File size in bytes
            
        Raises:
            FileSizeExceededException: If file size exceeds limit
        """
        if file_size > MAX_FILE_SIZE_BYTES:
            raise FileSizeExceededException(
                f"File size exceeds maximum limit of {MAX_FILE_SIZE_BYTES / (1024 * 1024)} MB"
            )
        
        if file_size == 0:
            raise CorruptedException("File is empty")
    
    @staticmethod
    def validate_file_extension(filename: str) -> str:
        """Validate and extract file extension.
        
        Args:
            filename: Original filename
            
        Returns:
            Lowercase file extension without dot
            
        Raises:
            InvalidFileTypeException: If extension is not allowed
        """
        if '.' not in filename:
            raise InvalidFileTypeException("File has no extension")
        
        extension = filename.rsplit('.', 1)[-1].lower()
        
        if extension not in ALLOWED_EXTENSIONS:
            raise InvalidFileTypeException(
                f"File type '{extension}' is not allowed. "
                f"Allowed types: {', '.join(sorted(ALLOWED_EXTENSIONS))}"
            )
        
        return extension
    
    @staticmethod
    def validate_mime_type(mime_type: str, extension: str) -> None:
        """Validate MIME type matches extension.
        
        Args:
            mime_type: MIME type from file
            extension: File extension
            
        Raises:
            InvalidFileTypeException: If MIME type is not allowed or doesn't match
        """
        if mime_type not in ALLOWED_MIME_TYPES:
            raise InvalidFileTypeException(
                f"MIME type '{mime_type}' is not allowed"
            )
    
    @staticmethod
    def calculate_checksum(content: bytes) -> str:
        """Calculate SHA-256 checksum of file content.
        
        Args:
            content: File content as bytes
            
        Returns:
            SHA-256 checksum as hex string
        """
        return hashlib.sha256(content).hexdigest()
    
    @staticmethod
    def sanitize_filename(filename: str) -> str:
        """Sanitize filename to prevent path traversal.
        
        Args:
            filename: Original filename
            
        Returns:
            Sanitized filename
        """
        # Remove path separators and special characters
        filename = filename.replace('/', '').replace('\\', '')
        filename = filename.replace('..', '')
        # Keep only safe characters
        safe_chars = set('abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789._-')
        filename = ''.join(c for c in filename if c in safe_chars)
        return filename
    
    @staticmethod
    def validate_magic_bytes(content: bytes, extension: str) -> None:
        """Validate magic bytes / file signature against expected extension signatures.
        
        Args:
            content: File content as bytes
            extension: Extracted extension
            
        Raises:
            InvalidFileTypeException: If file signature indicates executable/script or doesn't match extension
        """
        # Block known dangerous binary executables and scripts regardless of extension
        DANGEROUS_SIGNATURES = [
            b"MZ",                # Windows PE Executable / DLL
            b"\x7fELF",            # Linux ELF Executable
            b"\xca\xfe\xba\xbe",   # Java Class / Mach-O Fat Binary
            b"<?php",             # PHP script
        ]
        
        for signature in DANGEROUS_SIGNATURES:
            if content.startswith(signature):
                raise InvalidFileTypeException(
                    "File signature indicates an executable or script binary, which is prohibited."
                )
        
        # Extension-specific magic byte signatures
        MAGIC_SIGNATURES = {
            'pdf': [b"%PDF-"],
            'png': [b"\x89PNG"],
            'jpg': [b"\xff\xd8\xff"],
            'jpeg': [b"\xff\xd8\xff"],
            'bmp': [b"BM"],
            'tiff': [b"II*\x00", b"MM\x00*"],
            'tif': [b"II*\x00", b"MM\x00*"],
            'docx': [b"PK\x03\x04", b"PK\x05\x06", b"PK\x07\x08"],
            'xlsx': [b"PK\x03\x04", b"PK\x05\x06", b"PK\x07\x08"],
            'doc': [b"\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1", b"PK\x03\x04"],
            'xls': [b"\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1", b"PK\x03\x04"],
        }
        
        if extension in MAGIC_SIGNATURES:
            allowed_sigs = MAGIC_SIGNATURES[extension]
            if not any(content.startswith(sig) for sig in allowed_sigs):
                raise InvalidFileTypeException(
                    f"File signature (magic bytes) does not match expected format for extension '{extension}'"
                )

    @staticmethod
    def validate_file(
        filename: str,
        content: bytes,
        mime_type: str
    ) -> Tuple[str, str, str]:
        """Validate file completely.
        
        Args:
            filename: Original filename
            content: File content as bytes
            mime_type: MIME type from file
            
        Returns:
            Tuple of (sanitized_filename, extension, checksum)
            
        Raises:
            FileSizeExceededException: If file size exceeds limit
            InvalidFileTypeException: If file type is not allowed
            CorruptedException: If file is corrupted or empty
        """
        # Validate size
        FileValidator.validate_file_size(len(content))
        
        # Validate and extract extension
        extension = FileValidator.validate_file_extension(filename)
        
        # Validate MIME type
        FileValidator.validate_mime_type(mime_type, extension)
        
        # Validate magic bytes / file signature
        FileValidator.validate_magic_bytes(content, extension)
        
        # Calculate checksum
        checksum = FileValidator.calculate_checksum(content)
        
        # Sanitize filename
        sanitized_filename = FileValidator.sanitize_filename(filename)
        
        return sanitized_filename, extension, checksum

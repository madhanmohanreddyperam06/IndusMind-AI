"""Storage abstraction for document management."""
from abc import ABC, abstractmethod
from pathlib import Path
from typing import Optional
from contextlib import asynccontextmanager
from io import BytesIO
from tempfile import TemporaryDirectory
from starlette.concurrency import run_in_threadpool
from app.config.settings import settings
from app.modules.document.exceptions import StorageException


class StorageProvider(ABC):
    """Abstract base class for storage providers."""
    
    @abstractmethod
    async def save(self, file_path: str, content: bytes) -> str:
        """Save file content to storage and return the storage path."""
        pass
    
    @abstractmethod
    async def delete(self, storage_path: str) -> bool:
        """Delete file from storage."""
        pass
    
    @abstractmethod
    async def download(self, storage_path: str) -> bytes:
        """Download file content from storage."""
        pass
    
    @abstractmethod
    async def exists(self, storage_path: str) -> bool:
        """Check if file exists in storage."""
        pass
    
    @abstractmethod
    def get_path(self, storage_path: str) -> str:
        """Get full file path from storage path."""
        pass


class LocalStorageProvider(StorageProvider):
    """Local file system storage provider."""
    
    def __init__(self, base_dir: str):
        """Initialize local storage provider.
        
        Args:
            base_dir: Base directory for storage
        """
        self.base_dir = Path(base_dir)
        self._ensure_directory()
    
    def _ensure_directory(self):
        """Ensure storage directory exists."""
        self.base_dir.mkdir(parents=True, exist_ok=True)
    
    async def save(self, file_path: str, content: bytes) -> str:
        """Save file content to local storage.
        
        Args:
            file_path: Relative path within storage directory
            content: File content as bytes
            
        Returns:
            Storage path (relative to base directory)
        """
        try:
            full_path = Path(self.get_path(file_path))
            full_path.parent.mkdir(parents=True, exist_ok=True)
            
            with open(full_path, 'wb') as f:
                f.write(content)
            
            return file_path
        except Exception as e:
            raise StorageException(f"Failed to save file: {str(e)}")
    
    async def delete(self, storage_path: str) -> bool:
        """Delete file from local storage.
        
        Args:
            storage_path: Relative path within storage directory
            
        Returns:
            True if deleted successfully
        """
        try:
            full_path = Path(self.get_path(storage_path))
            if full_path.exists():
                full_path.unlink()
                return True
            return False
        except Exception as e:
            raise StorageException(f"Failed to delete file: {str(e)}")
    
    async def download(self, storage_path: str) -> bytes:
        """Download file content from local storage.
        
        Args:
            storage_path: Relative path within storage directory
            
        Returns:
            File content as bytes
        """
        try:
            full_path = Path(self.get_path(storage_path))
            if not full_path.exists():
                raise StorageException(f"File not found: {storage_path}")
            
            with open(full_path, 'rb') as f:
                return f.read()
        except Exception as e:
            raise StorageException(f"Failed to download file: {str(e)}")
    
    async def exists(self, storage_path: str) -> bool:
        """Check if file exists in local storage.
        
        Args:
            storage_path: Relative path within storage directory
            
        Returns:
            True if file exists
        """
        full_path = Path(self.get_path(storage_path))
        return full_path.exists()
    
    def get_path(self, storage_path: str) -> str:
        """Get full file path from storage path.
        
        Args:
            storage_path: Relative path within storage directory
            
        Returns:
            Full absolute path
        """
        path = (self.base_dir / storage_path).resolve()
        if not path.is_relative_to(self.base_dir.resolve()):
            raise StorageException("Invalid storage path")
        return str(path)


class MinIOStorageProvider(StorageProvider):
    def __init__(self, endpoint, access_key, secret_key, bucket, secure=True):
        from minio import Minio
        self.client = Minio(endpoint, access_key=access_key, secret_key=secret_key, secure=secure)
        self.bucket = bucket

    async def save(self, file_path, content):
        from minio.error import S3Error
        if not await run_in_threadpool(self.client.bucket_exists, self.bucket):
            try:
                await run_in_threadpool(self.client.make_bucket, self.bucket)
            except S3Error as exc:
                if exc.code != "BucketAlreadyOwnedByYou":
                    raise
        await run_in_threadpool(self.client.put_object, self.bucket, file_path, BytesIO(content), len(content))
        return file_path

    async def delete(self, storage_path):
        await run_in_threadpool(self.client.remove_object, self.bucket, storage_path)
        return True

    async def download(self, storage_path):
        def read():
            response = self.client.get_object(self.bucket, storage_path)
            try:
                return response.read()
            finally:
                response.close()
                response.release_conn()
        return await run_in_threadpool(read)

    async def exists(self, storage_path):
        from minio.error import S3Error
        try:
            await run_in_threadpool(self.client.stat_object, self.bucket, storage_path)
            return True
        except S3Error as exc:
            if exc.code in ("NoSuchKey", "NoSuchBucket"):
                return False
            raise

    def get_path(self, storage_path):
        return f"s3://{self.bucket}/{storage_path}"


def get_storage():
    from app.modules.document.constants import DOCUMENTS_STORAGE_DIR
    if settings.storage_backend == "minio":
        return MinIOStorageProvider(settings.minio_endpoint, settings.minio_access_key,
                                    settings.minio_secret_key, settings.minio_bucket, settings.minio_secure)
    return LocalStorageProvider(DOCUMENTS_STORAGE_DIR)


@asynccontextmanager
async def local_document(storage_path):
    storage = get_storage()
    if isinstance(storage, LocalStorageProvider):
        yield storage.get_path(storage_path)
    else:
        with TemporaryDirectory() as directory:
            path = Path(directory) / Path(storage_path).name
            await run_in_threadpool(storage.client.fget_object, storage.bucket, storage_path, str(path))
            yield str(path)

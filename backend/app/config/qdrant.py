"""Qdrant client configuration and initialization."""

from __future__ import annotations

from threading import Lock
from typing import Optional, Any, TYPE_CHECKING
if TYPE_CHECKING:
    from qdrant_client import QdrantClient

try:
    from qdrant_client import QdrantClient
    from qdrant_client.http.exceptions import UnexpectedResponse
except Exception:
    QdrantClient = None
    UnexpectedResponse = Exception
from app.config.settings import settings
from app.core.logging import setup_logging

logger = setup_logging()

qdrant_client: Optional[QdrantClient] = None


_client_lock = Lock()


def init_qdrant() -> QdrantClient:
    """Initialize Qdrant client with production-ready configuration.
    
    Returns:
        QdrantClient: Initialized Qdrant client
        
    Raises:
        Exception: If Qdrant connection fails
    """
    global qdrant_client
    
    try:
        logger.info("Initializing Qdrant client")
        
        if settings.qdrant_url == ":memory:":
            client = QdrantClient(":memory:")
        elif settings.qdrant_url.startswith("file:"):
            client = QdrantClient(path=settings.qdrant_url[5:])
        else:
            client = QdrantClient(url=settings.qdrant_url, api_key=settings.qdrant_api_key or None,
                                  timeout=settings.qdrant_timeout, prefer_grpc=False)
        client.get_collections()
        qdrant_client = client
        return client
        
    except UnexpectedResponse as e:
        logger.error(f"Qdrant connection failed: {e}")
        raise Exception(f"Failed to connect to Qdrant at {settings.qdrant_url}: {e}")
    except Exception as e:
        logger.error(f"Unexpected error initializing Qdrant: {e}")
        raise


def get_qdrant() -> QdrantClient:
    """Get Qdrant client instance.
    
    Returns:
        QdrantClient: Qdrant client instance
        
    Raises:
        Exception: If client is not initialized
    """
    global qdrant_client
    
    with _client_lock:
        return qdrant_client if qdrant_client is not None else init_qdrant()


def check_qdrant_health() -> bool:
    """Check Qdrant health status.
    
    Returns:
        bool: True if Qdrant is healthy, False otherwise
    """
    try:
        client = get_qdrant()
        collections = client.get_collections()
        logger.info("Qdrant health check passed")
        return True
    except Exception as e:
        logger.error(f"Qdrant health check failed: {e}")
        return False


def close_qdrant():
    """Close Qdrant client connection gracefully."""
    global qdrant_client
    
    if qdrant_client is not None:
        try:
            logger.info("Closing Qdrant client connection")
            qdrant_client.close()
            qdrant_client = None
            logger.info("Qdrant client closed successfully")
        except Exception as e:
            logger.error(f"Error closing Qdrant client: {e}")

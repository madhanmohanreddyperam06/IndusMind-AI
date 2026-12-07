"""Processing queue for document processing tasks."""
from typing import Optional, Dict, Any
from datetime import datetime, timezone
import asyncio
from app.modules.document_processing.enums import ProcessingStage


class ProcessingQueue:
    """In-memory processing queue for document processing tasks."""
    
    def __init__(self):
        self.queue: Dict[str, Dict[str, Any]] = {}
        self._lock: Optional[asyncio.Lock] = None

    def _get_lock(self) -> asyncio.Lock:
        if self._lock is None:
            self._lock = asyncio.Lock()
        return self._lock

    async def enqueue(self, document_id: str, force_reprocess: bool = False) -> bool:
        async with self._get_lock():
            if document_id in self.queue:
                return False

            self.queue[document_id] = {
                'document_id': document_id,
                'status': ProcessingStage.QUEUED,
                'queued_at': datetime.now(timezone.utc),
                'started_at': None,
                'completed_at': None,
                'error_message': None,
                'force_reprocess': force_reprocess
            }

            return True

    async def dequeue(self, document_id: str) -> Optional[Dict[str, Any]]:
        async with self._get_lock():
            return self.queue.pop(document_id, None)

    async def get_status(self, document_id: str) -> Optional[Dict[str, Any]]:
        async with self._get_lock():
            return self.queue.get(document_id)

    async def update_status(
        self,
        document_id: str,
        status: ProcessingStage,
        error_message: Optional[str] = None
    ) -> bool:
        async with self._get_lock():
            if document_id not in self.queue:
                return False

            self.queue[document_id]['status'] = status

            if status == ProcessingStage.PARSING and not self.queue[document_id]['started_at']:
                self.queue[document_id]['started_at'] = datetime.now(timezone.utc)

            if status == ProcessingStage.COMPLETED:
                self.queue[document_id]['completed_at'] = datetime.now(timezone.utc)

            if status == ProcessingStage.FAILED:
                self.queue[document_id]['error_message'] = error_message

            return True

    async def get_all_queued(self) -> list[Dict[str, Any]]:
        async with self._get_lock():
            return list(self.queue.values())

    async def get_by_status(self, status: ProcessingStage) -> list[Dict[str, Any]]:
        async with self._get_lock():
            return [item for item in self.queue.values() if item['status'] == status]

    async def clear(self) -> int:
        async with self._get_lock():
            count = len(self.queue)
            self.queue.clear()
            return count


processing_queue = ProcessingQueue()

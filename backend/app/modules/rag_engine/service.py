"""Service layer for RAG Engine module."""

import time
from datetime import datetime, timezone
from typing import Dict, Any, Optional, List
from sqlalchemy.orm import Session

from app.core.logging import setup_logging
from app.config.settings import settings
from app.modules.rag_engine.constants import get_context_chunks
from app.modules.rag_engine.llm.provider_factory import ProviderFactory
from app.modules.rag_engine.llm.base_provider import GenerationConfig
from app.modules.rag_engine.prompt_builder import PromptBuilder
from app.modules.rag_engine.context_formatter import ContextFormatter
from app.modules.rag_engine.citation_manager import CitationManager
from app.modules.rag_engine.confidence_estimator import ConfidenceEstimator
from app.modules.rag_engine.hallucination_guard import HallucinationGuard
from app.modules.rag_engine.response_formatter import ResponseFormatter
from app.modules.rag_engine.repository import RAGRepository
from app.modules.rag_engine.schemas import (
    GenerationRequest,
    GenerationResponse,
    ConfidenceScores,
    GenerationStatistics,
    ConversationResponse,
    MessageResponse,
    ProviderInfo,
    HealthCheckResponse,
    DebugResponse
)
from app.modules.rag_engine.exceptions import (
    GenerationException,
    InsufficientEvidenceException,
    HallucinationException
)

logger = setup_logging()


class RAGService:
    """Service for RAG generation operations."""
    
    def __init__(self, db: Session, user_id=None):
        self.user_id = user_id
        """Initialize RAG service.
        
        Args:
            db: Database session
        """
        self.db = db
        self.repository = RAGRepository(db)
        
        self.prompt_builder = PromptBuilder()
        self.context_formatter = ContextFormatter()
        self.citation_manager = CitationManager()
        self.confidence_estimator = ConfidenceEstimator()
        self.hallucination_guard = HallucinationGuard()
        self.response_formatter = ResponseFormatter()
        
        self.processing_steps = []
    
    def retrieve(self, question):
        from app.modules.hybrid_retrieval.service import HybridRetrievalService
        from app.modules.hybrid_retrieval.schemas import RetrievalRequest, RetrievalConfig
        from app.modules.document.models import Document

        result = HybridRetrievalService(self.db).query(RetrievalRequest(
            query=question, config=RetrievalConfig(vector_score_threshold=0.35, keyword_score_threshold=0.30)
        ))
        ids = {item.document_id for item in result.merged_evidence if item.document_id}
        titles = dict(self.db.query(Document.id, Document.document_name).filter(
            Document.id.in_(ids), Document.is_deleted.is_(False)).all())
        chunks = []
        remaining = settings.max_context_tokens * 3
        for item in result.merged_evidence:
            text = item.chunk_text or item.content
            if not text or item.document_id not in titles or remaining < 100:
                continue
            score = item.metadata.get("source_score", item.score)
            if score < 0.3:
                continue
            excerpt = text[:min(remaining, 2400)]
            remaining -= len(excerpt)
            chunks.append({"document_id": item.document_id, "chunk_id": item.chunk_id or item.evidence_id,
                           "title": titles[item.document_id], "text": excerpt, "score": score,
                           "page_number": item.metadata.get("page_number")})
        return {"retrieved_chunks": chunks}

    async def generate_answer(
        self,
        request: GenerationRequest
    ) -> GenerationResponse:
        """Generate an answer using RAG.
        
        Args:
            request: Generation request
            
        Returns:
            Generation response
        """
        start_time = time.time()
        processing_steps = []
        errors = []
        
        try:
            processing_steps.append({"step": "validation", "status": "started"})
            if not self.hallucination_guard.validate_before_generation(request.context_package):
                raise InsufficientEvidenceException("Insufficient context for generation")
            processing_steps.append({"step": "validation", "status": "completed"})
            
            processing_steps.append({"step": "prompt_building", "status": "started"})
            conversation_history = None
            if request.conversation_id:
                conversation_history = self.repository.get_conversation_history(request.conversation_id)
            
            prompt = self.prompt_builder.build_prompt(
                question=request.question,
                context_package=request.context_package,
                conversation_history=conversation_history
            )
            
            self.repository.log_prompt(
                conversation_id=request.conversation_id,
                question=request.question,
                system_prompt=self.prompt_builder.system_prompt,
                user_prompt=prompt,
                context_sections=self.context_formatter.get_context_summary(request.context_package),
                prompt_length=len(prompt),
                estimated_tokens=self.context_formatter.estimate_tokens(prompt)
            )
            processing_steps.append({"step": "prompt_building", "status": "completed"})
            
            processing_steps.append({"step": "provider_initialization", "status": "started"})
            provider = await ProviderFactory.initialize_provider(request.provider)
            processing_steps.append({"step": "provider_initialization", "status": "completed"})
            
            processing_steps.append({"step": "generation", "status": "started"})
            config = GenerationConfig(
                temperature=settings.temperature if request.temperature is None else request.temperature,
                top_p=settings.top_p,
                max_tokens=request.max_tokens or settings.max_response_tokens
            )
            
            result = await provider.generate_answer(prompt, config)
            answer = result.text
            processing_steps.append({"step": "generation", "status": "completed"})
            
            processing_steps.append({"step": "citation_extraction", "status": "started"})
            citations = self.citation_manager.extract_citations_from_response(
                answer,
                request.context_package
            )
            processing_steps.append({"step": "citation_extraction", "status": "completed"})
            
            processing_steps.append({"step": "confidence_estimation", "status": "started"})
            confidence_scores = self.confidence_estimator.estimate_confidence(
                request.context_package,
                answer,
                citations
            )
            processing_steps.append({"step": "confidence_estimation", "status": "completed"})
            
            processing_steps.append({"step": "hallucination_check", "status": "started"})
            hallucination_check = self.hallucination_guard.check_response(
                answer,
                request.context_package,
                {
                    'overall': confidence_scores.overall,
                    'evidence': confidence_scores.evidence,
                    'retrieval': confidence_scores.retrieval,
                    'reasoning': confidence_scores.reasoning
                }
            )
            
            if self.hallucination_guard.should_block_response(hallucination_check):
                fallback = self.hallucination_guard.get_fallback_response(hallucination_check)
                logger.warning(f"Response blocked: {hallucination_check['issues']}")
                answer = fallback
                citations = []
            processing_steps.append({"step": "hallucination_check", "status": "completed"})
            
            processing_steps.append({"step": "response_formatting", "status": "started"})
            processing_time_ms = (time.time() - start_time) * 1000
            
            statistics = GenerationStatistics(
                processing_time_ms=processing_time_ms,
                prompt_tokens=result.prompt_tokens,
                completion_tokens=result.completion_tokens,
                total_tokens=result.total_tokens,
                context_size=len(str(request.context_package)),
                evidence_count=len(get_context_chunks(request.context_package)),
                citation_count=len(citations),
                provider=provider.provider_name
            )
            
            response = self.response_formatter.format_response(
                answer=answer,
                context_package=request.context_package,
                citations=citations,
                confidence_scores=confidence_scores,
                statistics=statistics,
                conversation_id=request.conversation_id
            )
            processing_steps.append({"step": "response_formatting", "status": "completed"})
            
            self.repository.log_generation(
                conversation_id=request.conversation_id,
                question=request.question,
                context_size=statistics.context_size,
                evidence_count=statistics.evidence_count,
                provider=statistics.provider,
                prompt_tokens=statistics.prompt_tokens,
                completion_tokens=statistics.completion_tokens,
                total_tokens=statistics.total_tokens,
                latency_ms=statistics.processing_time_ms,
                confidence=confidence_scores.overall,
                citations_count=statistics.citation_count,
                success=True
            )
            
            if request.conversation_id:
                metadata = {
                    "citations": [c.model_dump() for c in citations],
                    "confidence": confidence_scores.overall,
                    "provider": statistics.provider,
                }
                self.repository.add_message(
                    conversation_id=request.conversation_id,
                    role='user',
                    content=request.question, commit=False
                )
                self.repository.add_message(
                    conversation_id=request.conversation_id,
                    role='assistant',
                    content=answer,
                    metadata=metadata,
                    tokens=statistics.completion_tokens
                )
            
            logger.info(f"Generated answer in {processing_time_ms:.2f}ms with confidence {confidence_scores.overall:.3f}")
            
            return response
            
        except Exception as e:
            processing_time_ms = (time.time() - start_time) * 1000
            errors.append(str(e))
            
            self.repository.log_generation(
                conversation_id=request.conversation_id,
                question=request.question,
                context_size=len(str(request.context_package)),
                evidence_count=len(get_context_chunks(request.context_package)),
                provider=request.provider or 'unknown',
                prompt_tokens=0,
                completion_tokens=0,
                total_tokens=0,
                latency_ms=processing_time_ms,
                confidence=0.0,
                citations_count=0,
                success=False,
                error_message=str(e)
            )
            
            logger.error(f"Generation failed: {e}")
            raise GenerationException(f"Failed to generate answer: {str(e)}")
    
    async def generate_answer_stream(
        self,
        request: GenerationRequest
    ):
        """Generate an answer with streaming.
        
        Args:
            request: Generation request
            
        Yields:
            Streaming response chunks
        """
        start_time = time.time()
        
        try:
            if not self.hallucination_guard.validate_before_generation(request.context_package):
                yield self.response_formatter.format_streaming_chunk(
                    "I could not find sufficient supporting information.",
                    is_final=True
                )
                return
            
            conversation_history = None
            if request.conversation_id:
                conversation_history = self.repository.get_conversation_history(request.conversation_id)
            
            prompt = self.prompt_builder.build_prompt(
                question=request.question,
                context_package=request.context_package,
                conversation_history=conversation_history
            )
            
            provider = await ProviderFactory.initialize_provider(request.provider)
            config = GenerationConfig(
                temperature=settings.temperature if request.temperature is None else request.temperature,
                top_p=settings.top_p,
                max_tokens=request.max_tokens or settings.max_response_tokens
            )
            
            full_response = ""
            async for chunk in provider.generate_answer_stream(prompt, config):
                full_response += chunk
                yield self.response_formatter.format_streaming_chunk(chunk, is_final=False)
            
            if not full_response.strip():
                raise GenerationException("No answer received")
            
            citations = self.citation_manager.extract_citations_from_response(
                full_response,
                request.context_package
            )
            
            confidence_scores = self.confidence_estimator.estimate_confidence(
                request.context_package,
                full_response,
                citations
            )
            
            processing_time_ms = (time.time() - start_time) * 1000
            self.repository.log_generation(
                conversation_id=request.conversation_id,
                question=request.question,
                context_size=len(str(request.context_package)),
                evidence_count=len(get_context_chunks(request.context_package)),
                provider=provider.provider_name,
                prompt_tokens=self.context_formatter.estimate_tokens(prompt),
                completion_tokens=self.context_formatter.estimate_tokens(full_response),
                total_tokens=self.context_formatter.estimate_tokens(prompt + full_response),
                latency_ms=processing_time_ms,
                confidence=confidence_scores.overall,
                citations_count=len(citations),
                success=True
            )
            check = self.hallucination_guard.check_response(full_response, request.context_package, confidence_scores.model_dump())
            if check["should_block"]:
                full_response = self.hallucination_guard.get_fallback_response(check)
                citations = []
            metadata = {"citations": [c.model_dump() for c in citations],
                        "confidence": confidence_scores.overall, "provider": provider.provider_name}
            if request.conversation_id:
                self.repository.add_message(request.conversation_id, "user", request.question, commit=False)
                self.repository.add_message(request.conversation_id, "assistant", full_response, metadata)
            yield {"done": True, "is_final": True, "chunk": "", "answer": full_response, **metadata}
        except Exception:
            self.db.rollback()
            logger.exception("Streaming generation failed")
            yield {"done": True, "is_final": True, "error": "Generation failed. Check the AI provider connection."}

    async def summarize(self, text: str, max_length: int = 200, style: str = "concise") -> str:
        """Summarize text.
        
        Args:
            text: Text to summarize
            max_length: Maximum summary length
            style: Summary style
            
        Returns:
            Summary text
        """
        provider = await ProviderFactory.initialize_provider()
        result = await provider.summarize(text, max_length, style)
        return result.text
    
    async def generate_structured_output(
        self,
        question: str,
        context_package: Dict[str, Any],
        schema_definition: Dict[str, Any],
        provider: Optional[str] = None
    ) -> Dict[str, Any]:
        """Generate structured output.
        
        Args:
            question: User question
            context_package: Context package
            schema_definition: Output schema
            provider: Provider to use
            
        Returns:
            Structured output
        """
        prompt = self.prompt_builder.build_structured_output_prompt(
            question,
            context_package,
            schema_definition
        )
        
        provider_instance = await ProviderFactory.initialize_provider(provider)
        return await provider_instance.generate_structured_output(prompt, schema_definition)
    
    
    def create_conversation(
        self,
        user_id: Optional[int] = None,
        title: Optional[str] = None,
        metadata: Optional[dict] = None
    ) -> ConversationResponse:
        """Create a new conversation.
        
        Args:
            user_id: User ID
            title: Conversation title
            metadata: Additional metadata
            
        Returns:
            Conversation response
        """
        conversation = self.repository.create_conversation(user_id, title, metadata)
        
        return ConversationResponse(
            conversation_id=conversation.conversation_id,
            user_id=conversation.user_id,
            title=conversation.title,
            status=conversation.status,
            metadata=conversation.extra_metadata,
            created_at=conversation.created_at,
            updated_at=conversation.updated_at,
            message_count=0
        )
    
    def get_conversation(self, conversation_id: str) -> Optional[ConversationResponse]:
        """Get conversation by ID.
        
        Args:
            conversation_id: Conversation ID
            
        Returns:
            Conversation response or None
        """
        conversation = self.repository.get_conversation(conversation_id)
        
        if not conversation:
            return None
        
        messages = self.repository.get_conversation_messages(conversation_id)
        
        return ConversationResponse(
            conversation_id=conversation.conversation_id,
            user_id=conversation.user_id,
            title=conversation.title,
            status=conversation.status,
            metadata=conversation.extra_metadata,
            created_at=conversation.created_at,
            updated_at=conversation.updated_at,
            message_count=len(messages)
        )
    
    def add_message(
        self,
        conversation_id: str,
        role: str,
        content: str,
        metadata: Optional[dict] = None
    ) -> MessageResponse:
        """Add a message to conversation.
        
        Args:
            conversation_id: Conversation ID
            role: Message role
            content: Message content
            metadata: Additional metadata
            
        Returns:
            Message response
        """
        message = self.repository.add_message(conversation_id, role, content, metadata)
        
        return MessageResponse(
            id=message.id,
            conversation_id=message.conversation_id,
            role=message.role,
            content=message.content,
            metadata=message.extra_metadata,
            tokens=message.tokens,
            created_at=message.created_at
        )
    
    def delete_conversation(self, conversation_id: str) -> bool:
        """Delete a conversation.
        
        Args:
            conversation_id: Conversation ID
            
        Returns:
            True if deleted
        """
        return self.repository.delete_conversation(conversation_id)
    
    
    async def get_providers(self) -> List[ProviderInfo]:
        """Get available providers.
        
        Returns:
            List of provider information
        """
        providers = []
        
        for provider_name in ProviderFactory.get_available_providers():
            try:
                info = ProviderFactory.get_provider_info(provider_name)
                providers.append(ProviderInfo(
                    name=info.get('provider', provider_name),
                    type=info.get('provider', provider_name),
                    available=bool(info.get('available')),
                    model=info.get('model'),
                    capabilities=info.get('capabilities', [])
                ))
            except Exception as e:
                logger.warning(f"Failed to get info for {provider_name}: {e}")
        
        return providers
    
    async def health_check(self) -> HealthCheckResponse:
        """Perform health check.
        
        Returns:
            Health check response
        """
        provider_status = {}
        
        for provider_name in ProviderFactory.get_available_providers():
            try:
                provider = await ProviderFactory.initialize_provider(provider_name)
                is_healthy = await provider.health_check()
                provider_status[provider_name] = is_healthy
            except Exception:
                provider_status[provider_name] = False
        
        if settings.llm_provider == "mock":
            provider_status["mock"] = True

        return HealthCheckResponse(
            status="healthy" if provider_status.get(settings.llm_provider) else "unhealthy",
            providers=provider_status,
            database=True,
            timestamp=datetime.now(timezone.utc)
        )
    
    async def debug_generation(
        self,
        request: GenerationRequest
    ) -> DebugResponse:
        """Generate with debug information.
        
        Args:
            request: Generation request
            
        Returns:
            Debug response
        """
        processing_steps = []
        errors = []
        
        try:
            prompt = self.prompt_builder.build_prompt(
                question=request.question,
                context_package=request.context_package
            )
            processing_steps.append({"step": "prompt_building", "status": "completed"})
            
            provider = await ProviderFactory.initialize_provider(request.provider)
            processing_steps.append({"step": "provider_initialization", "status": "completed"})
            
            config = GenerationConfig(
                temperature=settings.temperature if request.temperature is None else request.temperature,
                top_p=settings.top_p,
                max_tokens=request.max_tokens or settings.max_response_tokens
            )
            result = await provider.generate_answer(prompt, config)
            processing_steps.append({"step": "generation", "status": "completed"})
            
            return DebugResponse(
                question=request.question,
                context_package=request.context_package,
                prompt=prompt,
                provider=provider.provider_name,
                raw_response=result.text,
                processing_steps=processing_steps,
                errors=errors
            )
            
        except Exception as e:
            errors.append(str(e))
            logger.error(f"Debug generation failed: {e}")
            
            return DebugResponse(
                question=request.question,
                context_package=request.context_package,
                prompt=prompt if 'prompt' in locals() else "",
                provider=request.provider or 'unknown',
                raw_response=None,
                processing_steps=processing_steps,
                errors=errors
            )

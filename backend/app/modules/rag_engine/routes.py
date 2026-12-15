"""Authenticated chat, conversations and provider diagnostics."""
import json
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from starlette.concurrency import run_in_threadpool
from sqlalchemy.orm import Session
from app.api.dependencies import get_current_active_user, require_permission
from app.config.database import get_db
from app.config.settings import settings
from .service import RAGService
from .llm.provider_factory import ProviderFactory
from .schemas import (GenerationRequest, GenerationResponse, SummarizeRequest, StructuredOutputRequest,
                      ConversationCreate, ConversationResponse, MessageCreate, MessageResponse,
                      ProviderInfo, HealthCheckResponse, DebugResponse)

router = APIRouter(prefix="/rag", tags=["RAG Engine"])
chat = [Depends(require_permission("ai.chat"))]
history = [Depends(require_permission("ai.history"))]


def get_rag_service(db: Session = Depends(get_db), user=Depends(get_current_active_user)):
    return RAGService(db, user.id)


def check_provider(name):
    name = name or settings.llm_provider
    if name == "mock" and settings.llm_provider == "mock":
        return
    if name not in ProviderFactory.get_available_providers():
        raise HTTPException(422, "Unsupported AI provider")
    if not ProviderFactory.get_provider_info(name).get("available"):
        raise HTTPException(503, f"Configure the {name} provider before using Copilot")


def owned(service, conversation_id):
    conversation = service.repository.get_conversation(conversation_id)
    if not conversation or conversation.user_id != service.user_id:
        raise HTTPException(404, "Conversation not found")
    return conversation


async def prepare(request, service):
    if request.conversation_id:
        owned(service, request.conversation_id)
    if not request.context_package:
        request.context_package = await run_in_threadpool(service.retrieve, request.question)
    if not service.hallucination_guard.validate_before_generation(request.context_package):
        raise HTTPException(422, "No matching evidence. Process a relevant document or rephrase your question.")
    check_provider(request.provider)


@router.post("/generate", response_model=GenerationResponse, dependencies=chat)
async def generate_answer(request: GenerationRequest, service=Depends(get_rag_service)):
    await prepare(request, service)
    try:
        return await service.generate_answer(request)
    except Exception as exc:
        raise HTTPException(502, "Generation failed. Check the provider and model configuration.") from exc


@router.post("/generate/stream", dependencies=chat)
async def generate_answer_stream(request: GenerationRequest, service=Depends(get_rag_service)):
    await prepare(request, service)

    async def stream():
        async for event in service.generate_answer_stream(request):
            yield "data: " + json.dumps(event) + "\n\n"

    return StreamingResponse(stream(), media_type="text/event-stream",
                             headers={"Cache-Control": "no-cache, no-transform", "X-Accel-Buffering": "no"})


@router.post("/summarize", dependencies=chat)
async def summarize(request: SummarizeRequest, service=Depends(get_rag_service)):
    check_provider(None)
    try:
        return {"summary": await service.summarize(request.text, request.max_length, request.style)}
    except Exception as exc:
        raise HTTPException(502, "Summarization failed") from exc


@router.post("/structured", dependencies=chat)
async def structured(request: StructuredOutputRequest, service=Depends(get_rag_service)):
    check_provider(request.provider)
    try:
        return {"output": await service.generate_structured_output(**request.model_dump())}
    except Exception as exc:
        raise HTTPException(502, "Structured generation failed. Check the schema and provider.") from exc


@router.post("/conversation/start", response_model=ConversationResponse, status_code=201, dependencies=chat)
def start_conversation(request: ConversationCreate, service=Depends(get_rag_service)):
    return service.create_conversation(service.user_id, request.title, request.metadata)


@router.get("/conversations", dependencies=history)
def conversations(service=Depends(get_rag_service)):
    return [{"conversation_id": item.conversation_id, "title": item.title, "updated_at": item.updated_at}
            for item in service.repository.get_user_conversations(service.user_id)]


@router.post("/conversation/message", response_model=MessageResponse, status_code=201, dependencies=chat)
def add_message(conversation_id: str, request: MessageCreate, service=Depends(get_rag_service)):
    owned(service, conversation_id)
    if request.role != "user":
        raise HTTPException(422, "Only user messages can be submitted")
    return service.add_message(conversation_id, request.role, request.content, request.metadata)


@router.get("/conversation/{conversation_id}", response_model=ConversationResponse, dependencies=history)
def conversation(conversation_id: str, service=Depends(get_rag_service)):
    owned(service, conversation_id)
    return service.get_conversation(conversation_id)


@router.get("/conversation/{conversation_id}/messages", dependencies=history)
def messages(conversation_id: str, service=Depends(get_rag_service)):
    owned(service, conversation_id)
    return [{"role": item.role, "content": item.content, "metadata": item.extra_metadata}
            for item in service.repository.get_conversation_messages(conversation_id, 200)]


@router.delete("/conversation/{conversation_id}", status_code=204, dependencies=history)
def delete_conversation(conversation_id: str, service=Depends(get_rag_service)):
    owned(service, conversation_id)
    service.delete_conversation(conversation_id)


@router.get("/providers", response_model=list[ProviderInfo], dependencies=chat)
async def providers(service=Depends(get_rag_service)):
    return await service.get_providers()


@router.get("/config", dependencies=[Depends(require_permission("settings.view"))])
def config():
    return settings.model_dump(include={"llm_provider", "max_context_tokens", "max_response_tokens",
        "temperature", "top_p", "gemini_model", "openai_model", "ollama_model", "embedding_model_name",
        "default_chunk_size", "default_chunk_overlap", "default_chunking_strategy"})


@router.get("/health", response_model=HealthCheckResponse, dependencies=[Depends(require_permission("system.health"))])
async def health(service=Depends(get_rag_service)):
    return await service.health_check()


@router.post("/debug", response_model=DebugResponse, dependencies=[Depends(require_permission("settings.update"))])
async def debug(request: GenerationRequest, service=Depends(get_rag_service)):
    await prepare(request, service)
    return await service.debug_generation(request)

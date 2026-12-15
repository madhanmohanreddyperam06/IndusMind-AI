"""Workflow and reporting endpoints shared by the workspace pages."""
from typing import Literal
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func, text
from app.models.preferences import WorkspacePreferences, Preferences
from sqlalchemy.orm import Session
from starlette.concurrency import run_in_threadpool

from app.api.dependencies import require_permission
from app.config.database import get_db
from app.config.settings import settings
from app.core.logging import setup_logging
from app.modules.document.models import Document
from app.modules.document_processing.service import DocumentProcessingService
from app.modules.document_processing.exceptions import DocumentProcessingException
from app.modules.embedding_pipeline.sync import EmbeddingSynchronizationService
from app.modules.knowledge_extraction.service import KnowledgeExtractionService
from app.modules.knowledge_extraction.models import Entity, Relationship
from app.modules.knowledge_graph.schemas import SyncRequest
from app.modules.knowledge_graph.service import KnowledgeGraphService
from app.modules.rag_engine.models import GenerationLog
from app.services.authorization import AuthorizationService

router = APIRouter(prefix="/workspace", tags=["Workspace"])
logger = setup_logging()


@router.get("/access")
def access():
    return {"registration": settings.allow_registration}


@router.post("/prepare/{document_id}")
async def prepare_document(document_id: str, force: bool = False, db: Session = Depends(get_db),
                           user=Depends(require_permission("document.process"))):
    document = db.query(Document).filter_by(id=document_id, is_deleted=False).first()
    if not document:
        raise HTTPException(404, "Document not found")
    permissions = AuthorizationService.get_user_permissions(db, user.id)
    if document.uploaded_by != str(user.id) and "document.process.all" not in permissions:
        raise HTTPException(403, "You can only prepare your own uploads")
    try:
        status = await DocumentProcessingService(db).process_document(document_id, force)
    except DocumentProcessingException as exc:
        raise HTTPException(422, "Processing failed. Check the file format and readable text.") from exc

    def enrich():
        result = {"processing": status, "warnings": []}
        if "extraction.run" in permissions:
            try:
                result["extraction"] = KnowledgeExtractionService(db).process_document(document_id, force)
            except Exception:
                logger.exception("Knowledge extraction failed")
                db.rollback()
                result["warnings"].append("Knowledge extraction failed")
        try:
            index = EmbeddingSynchronizationService(db).index_document(document_id, force_reindex=force)
            if not index.success:
                raise RuntimeError(index.error_message)
            result["vectors"] = index.vectors_stored
        except Exception:
            logger.exception("Indexing failed")
            db.rollback()
            result["warnings"].append("Semantic indexing failed. Keyword search is available.")
        if settings.neo4j_uri and "graph.sync" in permissions and result.get("extraction"):
            try:
                sync = KnowledgeGraphService(db).sync_document(SyncRequest(document_id=document_id, force_rebuild=force))
                if not sync.success:
                    raise RuntimeError(sync.error_message)
                result["graph"] = sync.nodes_created
            except Exception:
                logger.exception("Graph sync failed")
                db.rollback()
                result["warnings"].append("Neo4j sync failed. Extracted relationships are still available.")
        return result

    return await run_in_threadpool(enrich)


@router.get("/analytics", dependencies=[Depends(require_permission("analytics.view"))])
def analytics(db: Session = Depends(get_db)):
    active = Document.is_deleted.is_(False)
    def counts(column):
        return dict(db.query(column, func.count(Document.id)).filter(active).group_by(column).all())

    return {"categories": counts(Document.document_category), "statuses": counts(Document.processing_status),
            "entities": db.query(Entity).join(Document).filter(active).count(),
            "relationships": db.query(Relationship).join(Document).filter(active).count(),
            "answers": db.query(GenerationLog).filter_by(success=1).count(),
            "failed_answers": db.query(GenerationLog).filter_by(success=0).count()}


@router.get("/records/{report}", dependencies=[Depends(require_permission("analytics.view"))])
def records(report: Literal["maintenance", "compliance"], q: str = "", page: int = Query(1, ge=1),
            db: Session = Depends(get_db)):
    kinds = (["failure", "maintenance_activity", "work_order", "inspection", "cause"]
             if report == "maintenance" else ["standard", "regulation", "risk", "safety", "quality"])
    query = db.query(Entity, Document.document_name).join(Document).filter(
        Document.is_deleted.is_(False), Entity.entity_type.in_(kinds))
    if q:
        query = query.filter(Entity.name.ilike(f"%{q}%") | Document.document_name.ilike(f"%{q}%"))
    return {"total": query.count(), "items": [
        {"id": item.entity_id, "name": item.name, "type": item.entity_type, "document": title,
         "document_id": item.source_document_id, "page": item.page_number, "confidence": item.confidence_score,
         "extracted": item.created_at}
        for item, title in query.order_by(Entity.created_at.desc(), Entity.id).offset((page - 1) * 30).limit(30)
    ]}


@router.get("/graph", dependencies=[Depends(require_permission("graph.view"))])
def graph(q: str = "", document_id: str | None = None, db: Session = Depends(get_db)):
    query = db.query(Entity).join(Document).filter(Document.is_deleted.is_(False))
    if document_id:
        query = query.filter(Entity.source_document_id == document_id)
    matches = query.filter(Entity.name.ilike(f"%{q}%")) if q else query
    nodes = {e.entity_id: e for e in matches.order_by(Entity.created_at.desc()).limit(60)}
    edges = db.query(Relationship).join(Document).filter(
        Document.is_deleted.is_(False),
        Relationship.source_entity_id.in_(nodes.keys()) | Relationship.target_entity_id.in_(nodes.keys())
    ).order_by(Relationship.confidence_score.desc()).limit(100).all()
    adjacent = {key for edge in edges for key in (edge.source_entity_id, edge.target_entity_id)}
    if adjacent:
        nodes.update({e.entity_id: e for e in query.filter(Entity.entity_id.in_(adjacent))})
    return {"nodes": [{"id": e.entity_id, "name": e.name, "type": e.entity_type, "document": e.source_document_id}
                      for e in nodes.values()],
            "edges": [{"from": r.source_entity_id, "to": r.target_entity_id, "type": r.relationship_type,
                       "evidence": r.evidence_text} for r in edges
                      if r.source_entity_id in nodes and r.target_entity_id in nodes]}


@router.get("/health", dependencies=[Depends(require_permission("system.health"))])
def database_health(db: Session = Depends(get_db)):
    db.execute(text("SELECT 1"))
    return {"healthy": True}


@router.patch("/preferences", dependencies=[Depends(require_permission("settings.update"))])
def preferences(values: Preferences, db: Session = Depends(get_db)):
    from app.modules.rag_engine.routes import check_provider
    check_provider(values.llm_provider)
    db.merge(WorkspacePreferences(id=1, values_json=values.model_dump()))
    db.commit()
    values.apply()
    return values

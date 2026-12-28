"""Workflow and reporting endpoints shared by the workspace pages."""
from datetime import datetime, timezone
from typing import Any, Dict, List, Literal, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, Request
from pydantic import BaseModel, Field
from sqlalchemy import func, text
from app.models.preferences import WorkspacePreferences, Preferences
from sqlalchemy.orm import Session
from starlette.concurrency import run_in_threadpool

from app.api.dependencies import get_current_active_user, require_permission
from app.config.database import get_db
from app.config.settings import settings
from app.core.logging import setup_logging
from app.core.permissions import (
    PRIMARY_ROLES,
    PUBLIC_REGISTRATION_ROLES,
    ROLE_ADMINISTRATOR,
    ROLE_ANALYST,
    ROLE_CONTRIBUTOR,
    ROLE_DESCRIPTIONS,
    ROLE_KNOWLEDGE_MANAGER,
    ROLE_PERMISSIONS_MAPPING,
    ROLE_SUPER_ADMINISTRATOR,
    ROLE_VIEWER,
)
from app.models.rbac import AuthorizationAuditLog, Permission, Role, UserRole
from app.models.user import User
from app.modules.document.enums import ProcessingStatus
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

ROLE_PORTAL_BLUEPRINTS: Dict[str, Dict[str, Any]] = {
    ROLE_SUPER_ADMINISTRATOR: {
        "code": "01",
        "slug": "super-admin",
        "portal_path": "/portal/super-admin",
        "portal_title": "Platform Governance & Security Portal",
        "short_title": "Governance Portal",
        "lifecycle_stage": "Governance & Authority",
        "upstream_roles": [ROLE_ADMINISTRATOR, ROLE_KNOWLEDGE_MANAGER],
        "downstream_roles": [ROLE_ADMINISTRATOR, ROLE_ANALYST, ROLE_VIEWER],
    },
    ROLE_ADMINISTRATOR: {
        "code": "02",
        "slug": "admin",
        "portal_path": "/portal/admin",
        "portal_title": "Operations & User Administration Portal",
        "short_title": "Operations Portal",
        "lifecycle_stage": "Operations & Provisioning",
        "upstream_roles": [ROLE_SUPER_ADMINISTRATOR, ROLE_CONTRIBUTOR],
        "downstream_roles": [ROLE_KNOWLEDGE_MANAGER, ROLE_ANALYST],
    },
    ROLE_KNOWLEDGE_MANAGER: {
        "code": "03",
        "slug": "knowledge-manager",
        "portal_path": "/portal/knowledge-manager",
        "portal_title": "Knowledge Lifecycle & Graph Curation Portal",
        "short_title": "Curation Portal",
        "lifecycle_stage": "Extraction & Graph Curation",
        "upstream_roles": [ROLE_CONTRIBUTOR, ROLE_ADMINISTRATOR],
        "downstream_roles": [ROLE_ANALYST, ROLE_VIEWER],
    },
    ROLE_ANALYST: {
        "code": "04",
        "slug": "analyst",
        "portal_path": "/portal/analyst",
        "portal_title": "Reliability Investigation & Analytics Portal",
        "short_title": "Analytics Portal",
        "lifecycle_stage": "Investigation & Analytics",
        "upstream_roles": [ROLE_KNOWLEDGE_MANAGER, ROLE_CONTRIBUTOR],
        "downstream_roles": [ROLE_VIEWER, ROLE_ADMINISTRATOR],
    },
    ROLE_CONTRIBUTOR: {
        "code": "05",
        "slug": "contributor",
        "portal_path": "/portal/contributor",
        "portal_title": "Field Contribution & Ingestion Portal",
        "short_title": "Contributor Portal",
        "lifecycle_stage": "Document Ingestion",
        "upstream_roles": [ROLE_ADMINISTRATOR],
        "downstream_roles": [ROLE_KNOWLEDGE_MANAGER, ROLE_ANALYST, ROLE_VIEWER],
    },
    ROLE_VIEWER: {
        "code": "06",
        "slug": "viewer",
        "portal_path": "/portal/viewer",
        "portal_title": "Stakeholder Knowledge Briefing Portal",
        "short_title": "Viewer Portal",
        "lifecycle_stage": "Read-Only Consumption",
        "upstream_roles": [ROLE_KNOWLEDGE_MANAGER, ROLE_ANALYST, ROLE_CONTRIBUTOR],
        "downstream_roles": [ROLE_CONTRIBUTOR],
    },
}


class EntityCurationUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=500)
    entity_type: Optional[str] = Field(None, min_length=1, max_length=50)
    confidence_score: Optional[float] = Field(None, ge=0.0, le=1.0)


def _is_entity_approved(entity: Entity) -> bool:
    metadata = entity.entity_metadata if isinstance(entity.entity_metadata, dict) else {}
    return bool(metadata.get("approved"))


def _serialize_curation_entity(entity: Entity, document_name: Optional[str]) -> Dict[str, Any]:
    metadata = entity.entity_metadata if isinstance(entity.entity_metadata, dict) else {}
    return {
        "entity_id": entity.entity_id,
        "name": entity.name,
        "normalized_name": entity.normalized_name,
        "entity_type": entity.entity_type,
        "confidence_score": float(entity.confidence_score or 0.0),
        "document_id": entity.source_document_id,
        "document_name": document_name or entity.source_document_id,
        "page_number": entity.page_number,
        "approved": _is_entity_approved(entity),
        "approved_at": metadata.get("approved_at"),
        "updated_at": entity.updated_at.isoformat() if entity.updated_at else None,
    }


def _resolve_accessible_portals(user_role_names: List[str]) -> List[Dict[str, Any]]:
    is_super = ROLE_SUPER_ADMINISTRATOR in user_role_names
    result = []
    for role_name in PRIMARY_ROLES:
        blueprint = ROLE_PORTAL_BLUEPRINTS[role_name]
        assigned = role_name in user_role_names
        if assigned or is_super:
            result.append({
                "role_name": role_name,
                "assigned": assigned,
                **blueprint,
            })
    if not result:
        fallback = ROLE_PORTAL_BLUEPRINTS[ROLE_CONTRIBUTOR]
        result.append({"role_name": ROLE_CONTRIBUTOR, "assigned": False, **fallback})
    return result


@router.get("/access")
def access():
    return {
        "registration": settings.allow_registration,
        "roles": [
            {"name": role_name, "description": ROLE_DESCRIPTIONS.get(role_name, "")}
            for role_name in PUBLIC_REGISTRATION_ROLES
        ],
    }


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
        Document.is_deleted.is_(False), func.lower(Entity.entity_type).in_(kinds))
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


@router.get("/portals")
def list_role_portals(
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    user_roles = AuthorizationService.get_user_roles(db, current_user.id)
    user_role_names = [role.name for role in user_roles]
    is_super = ROLE_SUPER_ADMINISTRATOR in user_role_names or current_user.is_superuser

    db_roles = {role.name: role for role in db.query(Role).all()}
    role_user_counts = dict(
        db.query(Role.name, func.count(UserRole.id))
        .outerjoin(UserRole, Role.id == UserRole.role_id)
        .group_by(Role.id, Role.name)
        .all()
    )

    portals = []
    for role_name in PRIMARY_ROLES:
        blueprint = ROLE_PORTAL_BLUEPRINTS[role_name]
        db_role = db_roles.get(role_name)
        role_perms = (
            [perm.name for perm in db_role.permissions]
            if db_role and db_role.permissions
            else ROLE_PERMISSIONS_MAPPING.get(role_name, [])
        )
        assigned = role_name in user_role_names
        accessible = assigned or is_super
        portals.append({
            "role_name": role_name,
            "description": db_role.description if db_role else ROLE_DESCRIPTIONS.get(role_name, ""),
            "user_count": role_user_counts.get(role_name, 0),
            "permission_count": len(role_perms),
            "permissions": sorted(role_perms),
            "assigned": assigned,
            "accessible": accessible,
            **blueprint,
        })

    accessible_portals = [portal for portal in portals if portal["accessible"]]
    assigned_portals = [portal for portal in portals if portal["assigned"]]
    primary_portal = assigned_portals[0] if assigned_portals else (accessible_portals[0] if accessible_portals else portals[-1])

    return {
        "primary_portal_path": primary_portal["portal_path"],
        "primary_role": primary_portal["role_name"],
        "portals": portals,
    }


@router.get("/portal-summary")
def get_portal_summary(
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    user_roles = AuthorizationService.get_user_roles(db, current_user.id)
    role_names = [role.name for role in user_roles]
    permissions = AuthorizationService.get_user_permissions(db, current_user.id)
    accessible_portals = _resolve_accessible_portals(role_names)

    summary: Dict[str, Any] = {
        "user": {
            "id": current_user.id,
            "full_name": current_user.full_name,
            "email": current_user.email,
            "is_superuser": current_user.is_superuser,
        },
        "roles": role_names,
        "permissions": sorted(permissions),
        "primary_portal": accessible_portals[0],
        "accessible_portals": accessible_portals,
    }

    if "document.view" in permissions:
        active_filter = Document.is_deleted.is_(False)
        status_counts = dict(
            db.query(Document.processing_status, func.count(Document.id))
            .filter(active_filter)
            .group_by(Document.processing_status)
            .all()
        )
        category_counts = dict(
            db.query(Document.document_category, func.count(Document.id))
            .filter(active_filter)
            .group_by(Document.document_category)
            .all()
        )
        owner_id = str(current_user.id)
        my_status_counts = dict(
            db.query(Document.processing_status, func.count(Document.id))
            .filter(active_filter, Document.uploaded_by == owner_id)
            .group_by(Document.processing_status)
            .all()
        )
        recent_docs = (
            db.query(Document)
            .filter(active_filter)
            .order_by(Document.uploaded_at.desc())
            .limit(6)
            .all()
        )
        completed_total = status_counts.get(ProcessingStatus.COMPLETED.value, 0)
        failed_total = status_counts.get(ProcessingStatus.FAILED.value, 0)
        total_docs = sum(status_counts.values())
        my_total = sum(my_status_counts.values())
        my_completed = my_status_counts.get(ProcessingStatus.COMPLETED.value, 0)

        summary["documents"] = {
            "total": total_docs,
            "completed": completed_total,
            "pending": max(0, total_docs - completed_total - failed_total),
            "failed": failed_total,
            "my_total": my_total,
            "my_completed": my_completed,
            "my_pending": max(0, my_total - my_completed),
            "categories": category_counts,
            "statuses": status_counts,
            "recent": [
                {
                    "id": doc.id,
                    "name": doc.document_name,
                    "category": doc.document_category,
                    "status": doc.processing_status,
                    "uploaded_by": doc.uploaded_by,
                    "is_owner": str(doc.uploaded_by) == owner_id,
                    "uploaded_at": doc.uploaded_at.isoformat() if doc.uploaded_at else None,
                }
                for doc in recent_docs
            ],
        }

    if any(perm in permissions for perm in ("analytics.view", "extraction.view", "graph.view")):
        active_filter = Document.is_deleted.is_(False)
        entities_q = db.query(Entity).join(Document).filter(active_filter)
        relationships_count = db.query(Relationship).join(Document).filter(active_filter).count()

        entity_rows = entities_q.all()
        low_confidence = 0
        approved_count = 0
        maintenance_count = 0
        compliance_count = 0
        extracted_doc_ids = set()

        maintenance_types = {"failure", "maintenance_activity", "work_order", "inspection", "cause"}
        compliance_types = {"standard", "regulation", "risk", "safety", "quality"}

        for entity in entity_rows:
            extracted_doc_ids.add(entity.source_document_id)
            if float(entity.confidence_score or 0.0) < 0.75:
                low_confidence += 1
            if _is_entity_approved(entity):
                approved_count += 1
            etype = (entity.entity_type or "").lower()
            if etype in maintenance_types:
                maintenance_count += 1
            elif etype in compliance_types:
                compliance_count += 1

        active_doc_ids = {
            row[0] for row in db.query(Document.id).filter(active_filter).all()
        }
        unextracted_docs = len(active_doc_ids - extracted_doc_ids)

        summary["knowledge"] = {
            "entities": len(entity_rows),
            "relationships": relationships_count,
            "low_confidence_entities": low_confidence,
            "approved_entities": approved_count,
            "unextracted_documents": unextracted_docs,
            "maintenance_records": maintenance_count,
            "compliance_records": compliance_count,
            "answers": db.query(GenerationLog).filter_by(success=1).count(),
            "failed_answers": db.query(GenerationLog).filter_by(success=0).count(),
        }

    admin_block: Dict[str, Any] = {}
    if "user.view" in permissions:
        total_users = db.query(User).count()
        active_users = db.query(User).filter(User.is_active.is_(True)).count()
        admin_block["users"] = {
            "total": total_users,
            "active": active_users,
            "disabled": total_users - active_users,
        }

    if "role.view" in permissions:
        roles = db.query(Role).order_by(Role.id.asc()).all()
        admin_block["roles"] = [
            {
                "id": role.id,
                "name": role.name,
                "user_count": db.query(UserRole).filter(UserRole.role_id == role.id).count(),
                "permission_count": len(role.permissions),
            }
            for role in roles
        ]

    if "permission.view" in permissions:
        admin_block["permission_count"] = db.query(Permission).count()

    if "audit.view" in permissions:
        logs = (
            db.query(AuthorizationAuditLog)
            .order_by(AuthorizationAuditLog.created_at.desc())
            .limit(6)
            .all()
        )
        admin_block["recent_audit_logs"] = [
            {
                "id": log.id,
                "user_id": log.user_id,
                "action": log.action,
                "permission": log.permission,
                "result": log.result,
                "reason": log.reason,
                "created_at": log.created_at.isoformat() if log.created_at else None,
            }
            for log in logs
        ]
        admin_block["denied_audit_count"] = (
            db.query(AuthorizationAuditLog)
            .filter(AuthorizationAuditLog.result.in_(["DENY", "FAILURE"]))
            .count()
        )

    if "system.health" in permissions:
        db.execute(text("SELECT 1"))
        admin_block["db_healthy"] = True

    if admin_block:
        summary["administration"] = admin_block

    return summary


@router.get("/curation/queue", dependencies=[Depends(require_permission("extraction.view"))])
def get_curation_queue(
    document_id: Optional[str] = None,
    only_needs_review: bool = False,
    limit: int = Query(60, ge=1, le=200),
    db: Session = Depends(get_db),
):
    docs = (
        db.query(Document)
        .filter(Document.is_deleted.is_(False))
        .order_by(Document.uploaded_at.desc())
        .all()
    )

    entity_stats: Dict[str, Dict[str, int]] = {}
    for ent in db.query(Entity).join(Document).filter(Document.is_deleted.is_(False)).all():
        bucket = entity_stats.setdefault(
            ent.source_document_id,
            {"entities": 0, "low_confidence": 0, "approved": 0},
        )
        bucket["entities"] += 1
        if float(ent.confidence_score or 0.0) < 0.75:
            bucket["low_confidence"] += 1
        if _is_entity_approved(ent):
            bucket["approved"] += 1

    rel_counts = dict(
        db.query(Relationship.source_document_id, func.count(Relationship.id))
        .join(Document)
        .filter(Document.is_deleted.is_(False))
        .group_by(Relationship.source_document_id)
        .all()
    )

    document_queue = []
    for doc in docs:
        stats = entity_stats.get(doc.id, {"entities": 0, "low_confidence": 0, "approved": 0})
        needs_extraction = stats["entities"] == 0
        document_queue.append({
            "document_id": doc.id,
            "document_name": doc.document_name,
            "document_category": doc.document_category,
            "processing_status": doc.processing_status,
            "uploaded_by": doc.uploaded_by,
            "uploaded_at": doc.uploaded_at.isoformat() if doc.uploaded_at else None,
            "entity_count": stats["entities"],
            "relationship_count": rel_counts.get(doc.id, 0),
            "low_confidence_count": stats["low_confidence"],
            "approved_count": stats["approved"],
            "needs_extraction": needs_extraction,
        })

    entity_query = (
        db.query(Entity, Document.document_name)
        .join(Document, Entity.source_document_id == Document.id)
        .filter(Document.is_deleted.is_(False))
    )
    if document_id:
        entity_query = entity_query.filter(Entity.source_document_id == document_id)

    entities_list = []
    for entity, doc_name in entity_query.order_by(Entity.confidence_score.asc(), Entity.created_at.desc()).all():
        serialized = _serialize_curation_entity(entity, doc_name)
        if only_needs_review and serialized["approved"] and serialized["confidence_score"] >= 0.8:
            continue
        entities_list.append(serialized)
        if len(entities_list) >= limit:
            break

    return {
        "documents": document_queue,
        "entities": entities_list,
    }


@router.patch("/curation/entities/{entity_id}")
def update_curation_entity(
    entity_id: str,
    payload: EntityCurationUpdate,
    request: Request,
    current_user: User = Depends(require_permission("extraction.edit")),
    db: Session = Depends(get_db),
):
    entity = db.query(Entity).filter(Entity.entity_id == entity_id).first()
    if not entity:
        raise HTTPException(404, "Entity not found")

    if payload.name is not None:
        cleaned_name = payload.name.strip()
        if not cleaned_name:
            raise HTTPException(422, "Entity name cannot be empty")
        entity.name = cleaned_name
        entity.normalized_name = cleaned_name.lower()

    if payload.entity_type is not None:
        cleaned_type = payload.entity_type.strip().lower().replace(" ", "_")
        if not cleaned_type:
            raise HTTPException(422, "Entity type cannot be empty")
        entity.entity_type = cleaned_type

    if payload.confidence_score is not None:
        entity.confidence_score = payload.confidence_score

    entity.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(entity)

    doc = db.query(Document).filter(Document.id == entity.source_document_id).first()
    AuthorizationService.log_audit_event(
        db=db,
        user_id=current_user.id,
        permission="extraction.edit",
        action="ENTITY_CURATED",
        resource_type="entity",
        resource_id=entity.entity_id,
        result="SUCCESS",
        reason=f"Updated entity '{entity.name}' ({entity.entity_type})",
        request=request,
    )
    return _serialize_curation_entity(entity, doc.document_name if doc else None)


@router.post("/curation/entities/{entity_id}/approve")
def approve_curation_entity(
    entity_id: str,
    request: Request,
    current_user: User = Depends(require_permission("extraction.approve")),
    db: Session = Depends(get_db),
):
    entity = db.query(Entity).filter(Entity.entity_id == entity_id).first()
    if not entity:
        raise HTTPException(404, "Entity not found")

    metadata = dict(entity.entity_metadata) if isinstance(entity.entity_metadata, dict) else {}
    metadata["approved"] = True
    metadata["approved_by"] = current_user.id
    metadata["approved_at"] = datetime.now(timezone.utc).isoformat()
    entity.entity_metadata = metadata
    entity.confidence_score = max(float(entity.confidence_score or 0.0), 0.92)
    entity.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(entity)

    doc = db.query(Document).filter(Document.id == entity.source_document_id).first()
    AuthorizationService.log_audit_event(
        db=db,
        user_id=current_user.id,
        permission="extraction.approve",
        action="ENTITY_APPROVED",
        resource_type="entity",
        resource_id=entity.entity_id,
        result="SUCCESS",
        reason=f"Approved entity '{entity.name}'",
        request=request,
    )
    return _serialize_curation_entity(entity, doc.document_name if doc else None)


@router.delete("/curation/entities/{entity_id}")
def delete_curation_entity(
    entity_id: str,
    request: Request,
    current_user: User = Depends(require_permission("extraction.edit")),
    db: Session = Depends(get_db),
):
    entity = db.query(Entity).filter(Entity.entity_id == entity_id).first()
    if not entity:
        raise HTTPException(404, "Entity not found")

    entity_name = entity.name
    db.delete(entity)
    db.commit()

    AuthorizationService.log_audit_event(
        db=db,
        user_id=current_user.id,
        permission="extraction.edit",
        action="ENTITY_DELETED",
        resource_type="entity",
        resource_id=entity_id,
        result="SUCCESS",
        reason=f"Deleted extracted entity '{entity_name}'",
        request=request,
    )
    return {"deleted": entity_id}

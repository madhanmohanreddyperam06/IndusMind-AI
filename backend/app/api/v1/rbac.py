"""Administrative API endpoints for Users, Roles, Permissions, and Audit Logs."""
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status, Query, Request
from sqlalchemy.orm import Session
from sqlalchemy import func
from app.config.database import get_db
from app.models.user import User
from app.models.rbac import Role, Permission, UserRole, RolePermission, AuthorizationAuditLog
from app.schemas.auth import UserResponse, UserCreate
from app.repositories.user import create_user, get_user_by_email
from app.schemas.rbac import (
    RoleResponse,
    PermissionResponse,
    UserRoleAssign,
    RolePermissionsUpdate,
    UserStatusUpdate,
    AuditLogResponse,
)
from app.api.dependencies import get_current_active_user, require_permission
from app.services.authorization import AuthorizationService
from app.core.permissions import ROLE_SUPER_ADMINISTRATOR

router = APIRouter()


def _user_to_response(db: Session, user: User) -> UserResponse:
    """Helper to convert User model to UserResponse schema with roles and permissions."""
    roles = AuthorizationService.get_user_roles(db, user.id)
    permissions = list(AuthorizationService.get_user_permissions(db, user.id))
    role_responses = [
        {"id": r.id, "name": r.name, "description": r.description} for r in roles
    ]

    return UserResponse(
        id=user.id,
        email=user.email,
        full_name=user.full_name,
        is_active=user.is_active,
        is_superuser=user.is_superuser,
        created_at=user.created_at,
        roles=role_responses,
        permissions=permissions,
    )


@router.get("/users", response_model=List[UserResponse])
def list_users(
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    search: Optional[str] = Query(None),
    role: Optional[str] = Query(None),
    status_filter: Optional[bool] = Query(None, alias="is_active"),
    current_user: User = Depends(require_permission("user.view")),
    db: Session = Depends(get_db),
):
    """List registered users with pagination, search, role, and active status filters."""
    query = db.query(User)

    if search:
        search_pattern = f"%{search}%"
        query = query.filter(
            (User.email.ilike(search_pattern)) | (User.full_name.ilike(search_pattern))
        )

    if status_filter is not None:
        query = query.filter(User.is_active == status_filter)

    if role:
        query = query.join(UserRole, User.id == UserRole.user_id).join(
            Role, UserRole.role_id == Role.id
        ).filter(Role.name == role)

    users = query.order_by(User.id.asc()).offset(skip).limit(limit).all()
    return [_user_to_response(db, u) for u in users]


@router.get("/users/{user_id}", response_model=UserResponse)
def get_user(
    user_id: int,
    current_user: User = Depends(require_permission("user.view")),
    db: Session = Depends(get_db),
):
    """Get details for a specific user."""
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="User not found"
        )
    return _user_to_response(db, user)


@router.post("/users/{user_id}/roles", response_model=UserResponse)
def assign_user_roles(
    user_id: int,
    payload: UserRoleAssign,
    request: Request,
    current_user: User = Depends(require_permission("role.assign")),
    db: Session = Depends(get_db),
):
    """Assign roles to a user. Users cannot alter their own privilege level unless Super Administrator."""
    target_user = db.query(User).filter(User.id == user_id).first()
    if not target_user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="User not found"
        )

    caller_roles = [r.name for r in AuthorizationService.get_user_roles(db, current_user.id)]
    if current_user.id == target_user.id and ROLE_SUPER_ADMINISTRATOR not in caller_roles:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You cannot modify your own role assignments.",
        )

    target_roles = db.query(Role).filter(Role.id.in_(payload.role_ids), Role.is_active == True).all()
    if len(target_roles) != len(set(payload.role_ids)):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="One or more specified role IDs do not exist or are inactive.",
        )

    granting_super = any(r.name == ROLE_SUPER_ADMINISTRATOR for r in target_roles)
    if (target_user.is_superuser or granting_super) and ROLE_SUPER_ADMINISTRATOR not in caller_roles:
        raise HTTPException(403, "Only a Super Administrator can manage this role")
    if current_user.id == user_id and not granting_super:
        raise HTTPException(403, "You cannot revoke your own administrator access")
    db.query(UserRole).filter(UserRole.user_id == user_id).delete(synchronize_session=False)

    for role in target_roles:
        db.add(
            UserRole(
                user_id=user_id,
                role_id=role.id,
                assigned_by=current_user.id,
            )
        )

    target_user.is_superuser = granting_super

    db.commit()
    db.refresh(target_user)

    assigned_names = ", ".join([r.name for r in target_roles])
    AuthorizationService.log_audit_event(
        db=db,
        user_id=current_user.id,
        action="ROLE_ASSIGNED",
        resource_type="user",
        resource_id=str(user_id),
        result="SUCCESS",
        reason=f"Assigned roles [{assigned_names}] to user {target_user.email}",
        request=request,
    )

    return _user_to_response(db, target_user)


@router.delete("/users/{user_id}/roles/{role_id}", response_model=UserResponse)
def remove_user_role(
    user_id: int,
    role_id: int,
    request: Request,
    current_user: User = Depends(require_permission("role.assign")),
    db: Session = Depends(get_db),
):
    """Remove a specific role assignment from a user."""
    target_user = db.query(User).filter(User.id == user_id).first()
    if not target_user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="User not found"
        )

    if target_user.is_superuser and not current_user.is_superuser:
        raise HTTPException(403, "Only a Super Administrator can manage this account")
    if current_user.id == target_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You cannot remove roles from your own account.",
        )

    user_role_entry = (
        db.query(UserRole)
        .filter(UserRole.user_id == user_id, UserRole.role_id == role_id)
        .first()
    )
    if not user_role_entry:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Role assignment not found for user",
        )

    if db.get(Role, role_id).name == ROLE_SUPER_ADMINISTRATOR:
        target_user.is_superuser = False
    db.delete(user_role_entry)
    db.commit()
    db.refresh(target_user)

    AuthorizationService.log_audit_event(
        db=db,
        user_id=current_user.id,
        action="ROLE_REMOVED",
        resource_type="user",
        resource_id=str(user_id),
        result="SUCCESS",
        reason=f"Removed role ID {role_id} from user {target_user.email}",
        request=request,
    )

    return _user_to_response(db, target_user)


@router.patch("/users/{user_id}/status", response_model=UserResponse)
def toggle_user_status(
    user_id: int,
    payload: UserStatusUpdate,
    request: Request,
    current_user: User = Depends(require_permission("user.disable")),
    db: Session = Depends(get_db),
):
    """Enable or disable a user account."""
    target_user = db.query(User).filter(User.id == user_id).first()
    if not target_user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="User not found"
        )

    if target_user.is_superuser and not current_user.is_superuser:
        raise HTTPException(403, "Only a Super Administrator can manage this account")
    if current_user.id == target_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You cannot disable your own user account.",
        )

    target_user.is_active = payload.is_active
    db.commit()
    db.refresh(target_user)

    action_name = "USER_ENABLED" if payload.is_active else "USER_DISABLED"
    AuthorizationService.log_audit_event(
        db=db,
        user_id=current_user.id,
        action=action_name,
        resource_type="user",
        resource_id=str(user_id),
        result="SUCCESS",
        reason=f"Changed user {target_user.email} active status to {payload.is_active}",
        request=request,
    )

    return _user_to_response(db, target_user)


@router.get("/roles", response_model=List[RoleResponse])
def list_roles(
    current_user: User = Depends(require_permission("role.view")),
    db: Session = Depends(get_db),
):
    """List all available system roles with permissions and user count."""
    roles = db.query(Role).order_by(Role.id.asc()).all()
    results = []

    for role in roles:
        user_cnt = db.query(UserRole).filter(UserRole.role_id == role.id).count()
        perm_responses = [
            PermissionResponse(
                id=p.id,
                name=p.name,
                module=p.module,
                description=p.description,
                created_at=p.created_at,
            )
            for p in role.permissions
        ]

        results.append(
            RoleResponse(
                id=role.id,
                name=role.name,
                description=role.description,
                is_system_role=role.is_system_role,
                is_active=role.is_active,
                created_at=role.created_at,
                updated_at=role.updated_at,
                permissions=perm_responses,
                user_count=user_cnt,
            )
        )

    return results


@router.get("/roles/{role_id}", response_model=RoleResponse)
def get_role(
    role_id: int,
    current_user: User = Depends(require_permission("role.view")),
    db: Session = Depends(get_db),
):
    """Get details of a specific role."""
    role = db.query(Role).filter(Role.id == role_id).first()
    if not role:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Role not found"
        )

    user_cnt = db.query(UserRole).filter(UserRole.role_id == role.id).count()
    perm_responses = [
        PermissionResponse(
            id=p.id,
            name=p.name,
            module=p.module,
            description=p.description,
            created_at=p.created_at,
        )
        for p in role.permissions
    ]

    return RoleResponse(
        id=role.id,
        name=role.name,
        description=role.description,
        is_system_role=role.is_system_role,
        is_active=role.is_active,
        created_at=role.created_at,
        updated_at=role.updated_at,
        permissions=perm_responses,
        user_count=user_cnt,
    )


@router.put("/roles/{role_id}/permissions", response_model=RoleResponse)
def update_role_permissions(
    role_id: int,
    payload: RolePermissionsUpdate,
    request: Request,
    current_user: User = Depends(require_permission("permission.manage")),
    db: Session = Depends(get_db),
):
    """Update permissions assigned to a role."""
    role = db.query(Role).filter(Role.id == role_id).first()
    if not role:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Role not found"
        )

    if role.name == ROLE_SUPER_ADMINISTRATOR:
        raise HTTPException(403, "The Super Administrator always has all permissions")
    permissions = db.query(Permission).filter(Permission.id.in_(payload.permission_ids)).all()
    if len(permissions) != len(set(payload.permission_ids)):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="One or more specified permission IDs do not exist.",
        )

    db.query(RolePermission).filter(RolePermission.role_id == role_id).delete(synchronize_session=False)

    for perm in permissions:
        db.add(RolePermission(role_id=role_id, permission_id=perm.id))

    db.commit()
    db.refresh(role)

    AuthorizationService.log_audit_event(
        db=db,
        user_id=current_user.id,
        action="PERMISSION_CHANGED",
        resource_type="role",
        resource_id=str(role_id),
        result="SUCCESS",
        reason=f"Updated permissions for role '{role.name}'",
        request=request,
    )

    user_cnt = db.query(UserRole).filter(UserRole.role_id == role.id).count()
    perm_responses = [
        PermissionResponse(
            id=p.id,
            name=p.name,
            module=p.module,
            description=p.description,
            created_at=p.created_at,
        )
        for p in role.permissions
    ]

    return RoleResponse(
        id=role.id,
        name=role.name,
        description=role.description,
        is_system_role=role.is_system_role,
        is_active=role.is_active,
        created_at=role.created_at,
        updated_at=role.updated_at,
        permissions=perm_responses,
        user_count=user_cnt,
    )


@router.get("/permissions", response_model=List[PermissionResponse])
def list_permissions(
    module: Optional[str] = Query(None),
    current_user: User = Depends(require_permission("permission.view")),
    db: Session = Depends(get_db),
):
    """List all system permissions in the catalog."""
    query = db.query(Permission)
    if module:
        query = query.filter(Permission.module == module)

    permissions = query.order_by(Permission.module.asc(), Permission.name.asc()).all()
    return permissions


@router.get("/users/{user_id}/permissions", response_model=List[str])
def get_user_permissions(
    user_id: int,
    current_user: User = Depends(require_permission("user.view")),
    db: Session = Depends(get_db),
):
    """Get resolved permissions list for a user."""
    target_user = db.query(User).filter(User.id == user_id).first()
    if not target_user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="User not found"
        )

    return sorted(list(AuthorizationService.get_user_permissions(db, user_id)))


@router.get("/audit-logs", response_model=List[AuditLogResponse])
def list_audit_logs(
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=200),
    user_id: Optional[int] = Query(None),
    action: Optional[str] = Query(None),
    result: Optional[str] = Query(None),
    permission: Optional[str] = Query(None),
    current_user: User = Depends(require_permission("audit.view")),
    db: Session = Depends(get_db),
):
    """Retrieve authorization audit logs with filtering and pagination."""
    query = db.query(AuthorizationAuditLog)

    if user_id is not None:
        query = query.filter(AuthorizationAuditLog.user_id == user_id)

    if action:
        query = query.filter(AuthorizationAuditLog.action.ilike(f"%{action}%"))

    if result:
        query = query.filter(AuthorizationAuditLog.result == result.upper())

    if permission:
        query = query.filter(AuthorizationAuditLog.permission == permission)

    logs = (
        query.order_by(AuthorizationAuditLog.created_at.desc())
        .offset(skip)
        .limit(limit)
        .all()
    )

    return logs


@router.post("/users", response_model=UserResponse, status_code=201)
def add_user(payload: UserCreate, request: Request, actor=Depends(require_permission("user.create")),
             db: Session = Depends(get_db)):
    if get_user_by_email(db, payload.email):
        raise HTTPException(409, "Email already registered")
    user = create_user(db, payload, default_role_name=payload.role_name)
    AuthorizationService.log_audit_event(db=db, user_id=actor.id, action="USER_CREATED",
        resource_type="user", resource_id=str(user.id), result="SUCCESS", request=request)
    return _user_to_response(db, user)

"""Authorization service implementing permission-based and resource-level checks."""
from typing import List, Set, Any, Optional
from fastapi import HTTPException, status, Request
from sqlalchemy.orm import Session
from app.models.user import User
from app.models.rbac import Role, Permission, UserRole, RolePermission, AuthorizationAuditLog
from app.core.permissions import PERMISSIONS_CATALOG, ROLE_SUPER_ADMINISTRATOR
from app.core.logging import setup_logging

logger = setup_logging()


class AuthorizationService:
    """Centralized authorization service for RBAC and Resource Ownership checks."""

    @staticmethod
    def get_user_roles(db: Session, user_id: int) -> List[Role]:
        """Fetch active roles assigned to a user."""
        return (
            db.query(Role)
            .join(UserRole, Role.id == UserRole.role_id)
            .filter(UserRole.user_id == user_id, Role.is_active == True)
            .all()
        )

    @staticmethod
    def get_user_permissions(db: Session, user_id: int) -> Set[str]:
        """Fetch distinct permission names granted to a user across all assigned active roles."""
        roles = AuthorizationService.get_user_roles(db, user_id)
        
        # Check if user is Super Administrator
        for role in roles:
            if role.name == ROLE_SUPER_ADMINISTRATOR:
                return set(PERMISSIONS_CATALOG.keys())

        # Otherwise collect permissions from assigned roles
        permission_names: Set[str] = set()
        role_ids = [role.id for role in roles]
        if not role_ids:
            return permission_names

        permissions = (
            db.query(Permission.name)
            .join(RolePermission, Permission.id == RolePermission.permission_id)
            .filter(RolePermission.role_id.in_(role_ids))
            .all()
        )
        
        for (perm_name,) in permissions:
            permission_names.add(perm_name)

        return permission_names

    @staticmethod
    def has_permission(db: Session, user: User, permission: str) -> bool:
        """Check if user possesses a specific permission."""
        if not user or not user.is_active:
            return False

        user_perms = AuthorizationService.get_user_permissions(db, user.id)
        return "*" in user_perms or permission in user_perms

    @staticmethod
    def has_any_permission(db: Session, user: User, permissions: List[str]) -> bool:
        """Check if user possesses at least one of the given permissions."""
        if not user or not user.is_active:
            return False

        user_perms = AuthorizationService.get_user_permissions(db, user.id)
        if "*" in user_perms:
            return True

        return any(p in user_perms for p in permissions)

    @staticmethod
    def has_all_permissions(db: Session, user: User, permissions: List[str]) -> bool:
        """Check if user possesses all of the given permissions."""
        if not user or not user.is_active:
            return False

        user_perms = AuthorizationService.get_user_permissions(db, user.id)
        if "*" in user_perms:
            return True

        return all(p in user_perms for p in permissions)

    @staticmethod
    def is_owner(user: User, resource: Any, owner_id_field: str = "uploaded_by_id") -> bool:
        """Check if user is the owner of a given resource instance or dictionary."""
        if not user or not resource:
            return False

        owner_val = None
        if isinstance(resource, dict):
            owner_val = resource.get(owner_id_field) or resource.get("user_id") or resource.get("owner_id")
        else:
            owner_val = getattr(resource, owner_id_field, None)
            if owner_val is None:
                owner_val = getattr(resource, "user_id", None)
            if owner_val is None:
                owner_val = getattr(resource, "owner_id", None)

        if owner_val is None:
            return False

        return str(owner_val) == str(user.id) or owner_val == user.email

    @staticmethod
    def log_audit_event(
        db: Session,
        user_id: Optional[int],
        action: str,
        permission: Optional[str] = None,
        resource_type: Optional[str] = None,
        resource_id: Optional[str] = None,
        result: str = "SUCCESS",
        reason: Optional[str] = None,
        request: Optional[Request] = None,
    ) -> AuthorizationAuditLog:
        """Record authorization audit log event in database."""
        ip_address = None
        user_agent = None

        if request:
            ip_address = request.client.host if request.client else None
            user_agent = request.headers.get("user-agent")

        audit_entry = AuthorizationAuditLog(
            user_id=user_id,
            permission=permission,
            action=action,
            resource_type=resource_type,
            resource_id=resource_id,
            result=result,
            reason=reason,
            ip_address=ip_address,
            user_agent=user_agent,
        )

        try:
            db.add(audit_entry)
            db.commit()
            db.refresh(audit_entry)
        except Exception as e:
            db.rollback()
            logger.error(f"Failed to save authorization audit log: {e}")

        return audit_entry

    @staticmethod
    def authorize(
        db: Session,
        user: User,
        permission: str,
        request: Optional[Request] = None,
        resource_type: Optional[str] = None,
        resource_id: Optional[str] = None,
    ) -> bool:
        """Authorize user for a permission, raising 403 Forbidden if not authorized."""
        if not user:
            AuthorizationService.log_audit_event(
                db=db,
                user_id=None,
                action="ACCESS_DENIED",
                permission=permission,
                resource_type=resource_type,
                resource_id=resource_id,
                result="DENY",
                reason="Unauthenticated user",
                request=request,
            )
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Authentication credentials were not provided or are invalid",
            )

        if not user.is_active:
            AuthorizationService.log_audit_event(
                db=db,
                user_id=user.id,
                action="ACCESS_DENIED",
                permission=permission,
                resource_type=resource_type,
                resource_id=resource_id,
                result="DENY",
                reason="User account is inactive",
                request=request,
            )
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="User account is inactive",
            )

        allowed = AuthorizationService.has_permission(db, user, permission)

        if not allowed:
            AuthorizationService.log_audit_event(
                db=db,
                user_id=user.id,
                action="ACCESS_DENIED",
                permission=permission,
                resource_type=resource_type,
                resource_id=resource_id,
                result="DENY",
                reason=f"Insufficient permissions: requires '{permission}'",
                request=request,
            )
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"You don't have permission to access this resource. Requires '{permission}'.",
            )

        AuthorizationService.log_audit_event(
            db=db,
            user_id=user.id,
            action="ACCESS_GRANTED",
            permission=permission,
            resource_type=resource_type,
            resource_id=resource_id,
            result="ALLOW",
            reason=f"Permission '{permission}' granted",
            request=request,
        )

        return True

    @staticmethod
    def authorize_resource(
        db: Session,
        user: User,
        permission: str,
        resource: Any,
        owner_id_field: str = "uploaded_by_id",
        request: Optional[Request] = None,
        resource_type: Optional[str] = "resource",
        resource_id: Optional[str] = None,
    ) -> bool:
        """Authorize action on a resource: user must either have general permission or own permission + ownership."""
        if not resource_id and resource:
            resource_id = str(getattr(resource, "id", None) or getattr(resource, "document_id", None) or "")

        # Check general permission first (e.g. document.edit)
        if AuthorizationService.has_permission(db, user, permission):
            AuthorizationService.log_audit_event(
                db=db,
                user_id=user.id,
                action="ACCESS_GRANTED",
                permission=permission,
                resource_type=resource_type,
                resource_id=resource_id,
                result="ALLOW",
                reason=f"General permission '{permission}' granted",
                request=request,
            )
            return True

        # Check ownership permission (e.g. document.edit_own)
        own_permission = f"{permission}_own"
        if AuthorizationService.has_permission(db, user, own_permission):
            if AuthorizationService.is_owner(user, resource, owner_id_field):
                AuthorizationService.log_audit_event(
                    db=db,
                    user_id=user.id,
                    action="ACCESS_GRANTED",
                    permission=own_permission,
                    resource_type=resource_type,
                    resource_id=resource_id,
                    result="ALLOW",
                    reason=f"Ownership permission '{own_permission}' granted for resource owner",
                    request=request,
                )
                return True
            else:
                AuthorizationService.log_audit_event(
                    db=db,
                    user_id=user.id,
                    action="ACCESS_DENIED",
                    permission=own_permission,
                    resource_type=resource_type,
                    resource_id=resource_id,
                    result="DENY",
                    reason=f"User is not the owner of resource {resource_id}",
                    request=request,
                )
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="You can only modify or delete your own resources.",
                )

        AuthorizationService.log_audit_event(
            db=db,
            user_id=user.id,
            action="ACCESS_DENIED",
            permission=permission,
            resource_type=resource_type,
            resource_id=resource_id,
            result="DENY",
            reason=f"Insufficient permissions: requires '{permission}' or ownership",
            request=request,
        )
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"You don't have permission to access this resource.",
        )

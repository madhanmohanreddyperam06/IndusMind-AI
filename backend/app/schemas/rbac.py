"""Pydantic schemas for RBAC management, permissions, roles, and audit logs."""
from pydantic import BaseModel, Field, ConfigDict
from typing import Optional, List
from datetime import datetime


class PermissionResponse(BaseModel):
    """Schema for returning permission details."""
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    module: str
    description: Optional[str] = None
    created_at: datetime


class RoleSimpleResponse(BaseModel):
    """Simple role schema for user responses."""
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    description: Optional[str] = None


class RoleResponse(BaseModel):
    """Full role schema with assigned permissions."""
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    description: Optional[str] = None
    is_system_role: bool
    is_active: bool
    created_at: datetime
    updated_at: datetime
    permissions: List[PermissionResponse] = []
    user_count: Optional[int] = None


class UserRoleAssign(BaseModel):
    """Schema for assigning roles to a user."""
    role_ids: List[int] = Field(..., min_length=1)


class RolePermissionsUpdate(BaseModel):
    """Schema for updating permissions of a role."""
    permission_ids: List[int] = Field(...)


class UserStatusUpdate(BaseModel):
    """Schema for updating user active status."""
    is_active: bool


class AuditLogResponse(BaseModel):
    """Schema for audit log entries."""
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: Optional[int] = None
    permission: Optional[str] = None
    action: str
    resource_type: Optional[str] = None
    resource_id: Optional[str] = None
    result: str
    reason: Optional[str] = None
    ip_address: Optional[str] = None
    user_agent: Optional[str] = None
    created_at: datetime

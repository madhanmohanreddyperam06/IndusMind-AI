from pydantic import field_validator, BaseModel, EmailStr, Field, ConfigDict
from typing import Optional, List
from datetime import datetime
from app.schemas.rbac import RoleSimpleResponse


class UserBase(BaseModel):
    """Base user schema."""
    email: EmailStr
    full_name: str = Field(..., min_length=1, max_length=100, pattern=r"\S")


class NewPassword(BaseModel):
    password: str = Field(..., min_length=8, max_length=100)

    @field_validator("password")
    @classmethod
    def check_password_length(cls, value):
        if len(value.encode("utf-8")) > 72:
            raise ValueError("Password exceeds the 72-byte limit")
        return value


class UserCreate(UserBase, NewPassword):
    """Schema for user registration."""


class PasswordChange(NewPassword):
    current_password: str = Field(min_length=1, max_length=100)


class UserLogin(BaseModel):
    """Schema for user login."""
    username: str
    password: str


class UserResponse(BaseModel):
    """Schema for user response."""
    model_config = ConfigDict(from_attributes=True)

    id: int
    email: str
    full_name: str
    is_active: bool
    is_superuser: bool
    created_at: datetime
    roles: List[RoleSimpleResponse] = []
    permissions: List[str] = []


class UserProfileUpdate(BaseModel):
    full_name: str = Field(..., min_length=1, max_length=100, pattern=r"\S")


class Token(BaseModel):
    """Schema for JWT token response."""
    access_token: str
    token_type: str = "bearer"
    user: Optional[UserResponse] = None


class TokenData(BaseModel):
    """Schema for token data."""
    username: Optional[str] = None

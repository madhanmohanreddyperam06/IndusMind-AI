import hmac
from typing import Callable, Optional
from fastapi import Depends, HTTPException, status, Request
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session
from app.config.database import get_db
from app.repositories.user import get_user_by_email
from app.services.auth import decode_token, session_version
from app.services.authorization import AuthorizationService
from app.models.user import User

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/login")


async def get_current_user(
    token: str = Depends(oauth2_scheme),
    db: Session = Depends(get_db)
) -> User:
    """Get the current authenticated user."""
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )

    claims = decode_token(token)
    if (
        not claims
        or not isinstance(claims.get("ver"), str)
        or claims.get("type", "access") != "access"
    ):
        raise credentials_exception

    user = get_user_by_email(db, email=claims["sub"])
    if user is None or not hmac.compare_digest(claims["ver"], session_version(user.hashed_password)):
        raise credentials_exception
    return user


async def get_current_active_user(
    current_user: User = Depends(get_current_user)
) -> User:
    """Get the current active user, ensuring user is active."""
    if not current_user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User account is inactive"
        )
    return current_user


def require_permission(permission: str) -> Callable:
    """Dependency generator that enforces a permission requirement on API routes."""
    async def permission_dependency(
        request: Request,
        current_user: User = Depends(get_current_active_user),
        db: Session = Depends(get_db),
    ) -> User:
        AuthorizationService.authorize(
            db=db,
            user=current_user,
            permission=permission,
            request=request,
        )
        return current_user

    return permission_dependency

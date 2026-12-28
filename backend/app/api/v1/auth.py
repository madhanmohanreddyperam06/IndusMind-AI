import hmac
from fastapi import APIRouter, Depends, HTTPException, status, Request
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy import func
from sqlalchemy.orm import Session
from app.config.database import get_db
from app.models.user import User
from app.schemas.auth import (
    PublicUserCreate,
    UserResponse,
    UserProfileUpdate,
    PasswordChange,
    ForgotPasswordRequest,
    ForgotPasswordResponse,
    ResetPasswordConfirm,
    Token,
)
from app.repositories.user import create_user, get_user_by_email, authenticate_user
from app.services.auth import (
    create_user_token,
    create_password_reset_token,
    dispatch_password_reset,
    get_password_hash,
    session_version,
    verify_password,
    verify_password_reset_token,
)
from app.services.authorization import AuthorizationService
from app.api.dependencies import get_current_active_user, require_permission
from app.config.settings import settings

router = APIRouter()


def _build_user_response(db: Session, user) -> UserResponse:
    """Helper to attach roles and permissions to UserResponse."""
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


@router.post("/register", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
def register(user: PublicUserCreate, request: Request, db: Session = Depends(get_db)):
    """Register a new user with a non-privileged role (Contributor, Analyst, or Viewer)."""
    if not settings.allow_registration:
        raise HTTPException(403, "Registration is disabled. Contact the workspace administrator.")
    db_user = get_user_by_email(db, email=user.email)
    if db_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email already registered"
        )

    new_user = create_user(db=db, user=user, default_role_name=user.role_name)
    AuthorizationService.log_audit_event(
        db=db,
        user_id=new_user.id,
        action="USER_REGISTERED",
        result="SUCCESS",
        reason=f"New user registered with email {new_user.email} and role {user.role_name}",
        request=request,
    )
    return _build_user_response(db, new_user)


@router.post("/login", response_model=Token)
def login(request: Request, form_data: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    """Authenticate user and return access token with user details."""
    user = authenticate_user(db, email=form_data.username, password=form_data.password)
    if not user:
        AuthorizationService.log_audit_event(
            db=db,
            user_id=None,
            action="LOGIN_FAILED",
            result="FAILURE",
            reason=f"Invalid credentials for email {form_data.username}",
            request=request,
        )
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not user.is_active:
        AuthorizationService.log_audit_event(
            db=db,
            user_id=user.id,
            action="LOGIN_FAILED",
            result="FAILURE",
            reason="Inactive account attempt",
            request=request,
        )
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User account is inactive"
        )

    access_token = create_user_token(user)
    
    AuthorizationService.log_audit_event(
        db=db,
        user_id=user.id,
        action="LOGIN",
        result="SUCCESS",
        reason="User logged in successfully",
        request=request,
    )

    user_resp = _build_user_response(db, user)
    return {
        "access_token": access_token,
        "token_type": "bearer",
        "user": user_resp,
    }


@router.get("/me", response_model=UserResponse)
def get_current_user_info(
    current_user = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    return _build_user_response(db, current_user)


@router.patch("/me", response_model=UserResponse)
def update_current_user_profile(
    profile_update: UserProfileUpdate,
    request: Request,
    current_user = Depends(require_permission("profile.update")),
    db: Session = Depends(get_db)
):
    current_user.full_name = profile_update.full_name.strip()
    db.add(current_user)
    db.commit()
    db.refresh(current_user)

    AuthorizationService.log_audit_event(
        db=db,
        user_id=current_user.id,
        action="PROFILE_UPDATED",
        result="SUCCESS",
        reason="User updated profile information",
        request=request,
    )
    return _build_user_response(db, current_user)


@router.post("/me/password", status_code=204)
def change_password(
    change: PasswordChange,
    request: Request,
    current_user=Depends(require_permission("profile.change_password")),
    db: Session = Depends(get_db),
):
    if not verify_password(change.current_password, current_user.hashed_password):
        raise HTTPException(400, "Current password is incorrect")
    if change.current_password == change.password:
        raise HTTPException(400, "Choose a different password")
    current_user.hashed_password = get_password_hash(change.password)
    db.commit()
    AuthorizationService.log_audit_event(
        db=db, user_id=current_user.id, action="PASSWORD_CHANGED", result="SUCCESS",
        reason="User changed their password", request=request,
    )


@router.post("/forgot-password", response_model=ForgotPasswordResponse)
def forgot_password(
    payload: ForgotPasswordRequest,
    request: Request,
    db: Session = Depends(get_db),
):
    """Issue a time-limited, single-use password reset token without leaking user existence."""
    normalized_email = payload.email.strip()
    user = get_user_by_email(db, email=normalized_email) or (
        db.query(User).filter(func.lower(User.email) == normalized_email.lower()).first()
    )
    delivery = "email" if settings.smtp_host else "local"

    if user and user.is_active:
        reset_token = create_password_reset_token(user)
        reset_url = f"{settings.frontend_url.rstrip('/')}/reset-password?token={reset_token}"
        delivery = dispatch_password_reset(user.email, reset_url, reset_token)
        AuthorizationService.log_audit_event(
            db=db,
            user_id=user.id,
            action="PASSWORD_RESET_REQUESTED",
            result="SUCCESS",
            reason="Password reset token generated",
            request=request,
        )

    return ForgotPasswordResponse(
        message="If an account with that email exists, password reset instructions have been issued.",
        delivery=delivery,
    )


@router.post("/reset-password", status_code=status.HTTP_204_NO_CONTENT)
def reset_password(
    payload: ResetPasswordConfirm,
    request: Request,
    db: Session = Depends(get_db),
):
    """Verify a password reset token, update the password, and revoke prior sessions."""
    claims = verify_password_reset_token(payload.token.strip())
    if not claims:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired password reset token",
        )

    user = get_user_by_email(db, email=claims["sub"])
    if (
        not user
        or not user.is_active
        or not hmac.compare_digest(claims["ver"], session_version(user.hashed_password))
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired password reset token",
        )

    if verify_password(payload.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Choose a different password",
        )

    user.hashed_password = get_password_hash(payload.password)
    db.commit()

    AuthorizationService.log_audit_event(
        db=db,
        user_id=user.id,
        action="PASSWORD_RESET_COMPLETED",
        result="SUCCESS",
        reason="User completed password reset via recovery token",
        request=request,
    )

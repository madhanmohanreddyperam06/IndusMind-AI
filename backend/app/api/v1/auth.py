from fastapi import APIRouter, Depends, HTTPException, status, Request
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from sqlalchemy.orm import Session
from app.config.database import get_db
from app.schemas.auth import UserCreate, UserResponse, UserProfileUpdate, Token
from app.repositories.user import create_user, get_user_by_email, authenticate_user
from app.services.auth import create_access_token, decode_token
from app.services.authorization import AuthorizationService
from app.api.dependencies import get_current_user

router = APIRouter()
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/login")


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
def register(user: UserCreate, request: Request, db: Session = Depends(get_db)):
    """Register a new user and assign default Contributor role."""
    db_user = get_user_by_email(db, email=user.email)
    if db_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email already registered"
        )

    new_user = create_user(db=db, user=user)
    AuthorizationService.log_audit_event(
        db=db,
        user_id=new_user.id,
        action="USER_REGISTERED",
        result="SUCCESS",
        reason=f"New user registered with email {new_user.email}",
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

    access_token = create_access_token(data={"sub": user.email})
    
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
    current_user = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    return _build_user_response(db, current_user)


@router.patch("/me", response_model=UserResponse)
def update_current_user_profile(
    profile_update: UserProfileUpdate,
    request: Request,
    current_user = Depends(get_current_user),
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

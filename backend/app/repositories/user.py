from typing import Optional
from sqlalchemy.orm import Session
from app.models.user import User
from app.models.rbac import Role, UserRole
from app.schemas.auth import UserCreate
from app.services.auth import get_password_hash, verify_password
from app.core.permissions import ROLE_CONTRIBUTOR, ROLE_SUPER_ADMINISTRATOR


def get_user_by_email(db: Session, email: str) -> Optional[User]:
    """Get a user by email."""
    return db.query(User).filter(User.email == email).first()


def get_user_by_username(db: Session, username: str) -> Optional[User]:
    """Get a user by username or email."""
    return db.query(User).filter((User.email == username)).first()


def get_user_by_id(db: Session, user_id: int) -> Optional[User]:
    """Get a user by ID."""
    return db.query(User).filter(User.id == user_id).first()


def create_user(db: Session, user: UserCreate, default_role_name: str = ROLE_CONTRIBUTOR) -> User:
    """Create a new user and assign default role."""
    default_role = db.query(Role).filter(Role.name == default_role_name).first()
    if not default_role:
        from app.seeds.rbac_seed import seed_rbac
        seed_rbac(db)
        default_role = db.query(Role).filter(Role.name == default_role_name).first()
    if not default_role:
        raise RuntimeError("Default role is missing")

    hashed_password = get_password_hash(user.password)
    db_user = User(
        email=user.email,
        full_name=user.full_name,
        hashed_password=hashed_password,
        is_active=True,
        is_superuser=default_role_name == ROLE_SUPER_ADMINISTRATOR,
    )
    db.add(db_user)
    db.flush()

    user_role = UserRole(user_id=db_user.id, role_id=default_role.id)
    db.add(user_role)
    db.commit()
    db.refresh(db_user)

    return db_user


def authenticate_user(db: Session, email: str, password: str) -> Optional[User]:
    """Authenticate a user by email and password."""
    user = get_user_by_email(db, email)
    if not user:
        return None
    if not verify_password(password, user.hashed_password):
        return None
    return user

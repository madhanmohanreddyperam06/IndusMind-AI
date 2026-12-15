from sqlalchemy import create_engine
from sqlalchemy.engine import URL
from sqlalchemy.orm import declarative_base, sessionmaker
from sqlalchemy.pool import StaticPool
from app.config.settings import settings


def normalize_database_url(raw_url: str) -> str:
    if raw_url.startswith(("postgres://", "postgresql://", "postgresql+psycopg2://")):
        return "postgresql+psycopg://" + raw_url.split("://", 1)[1]
    return raw_url


def database_engine():
    url = settings.database_url or settings.mysql_url
    if not url:
        url = URL.create("mysql+pymysql", username=settings.mysql_user, password=settings.mysql_password,
                         host=settings.mysql_host, port=settings.mysql_port, database=settings.mysql_database)
    else:
        url = normalize_database_url(url)
        if url.startswith("sqlite:"):
            options = {"poolclass": StaticPool} if url.endswith((":memory:", "://")) else {}
            return create_engine(url, connect_args={"check_same_thread": False}, **options)
    engine_kwargs = {"pool_pre_ping": True, "echo": settings.debug}
    if str(url).startswith("postgresql+psycopg://"):
        engine_kwargs["pool_recycle"] = 300
    return create_engine(url, **engine_kwargs)


engine = database_engine()
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()


def init_db():
    from app.models import user, rbac
    from app.models.preferences import WorkspacePreferences, Preferences
    from app.modules.document import models as document_models
    from app.modules.document_processing import models as processing_models
    from app.modules.knowledge_extraction import models as knowledge_models
    from app.modules.rag_engine import models as rag_models
    from app.seeds.rbac_seed import seed_rbac
    
    Base.metadata.create_all(bind=engine)

    db = SessionLocal()
    try:
        seed_rbac(db)
        bootstrap_admin(db)
        saved = db.get(WorkspacePreferences, 1)
        if saved:
            Preferences.model_validate(saved.values_json).apply()
    finally:
        db.close()


def bootstrap_admin(db):
    from app.repositories.user import create_user, get_user_by_email
    from app.schemas.auth import UserCreate
    from app.core.permissions import ROLE_SUPER_ADMINISTRATOR

    if not settings.admin_email and not settings.admin_password:
        return
    if not settings.admin_email or not settings.admin_password or len(settings.admin_password) < 12:
        raise RuntimeError("Set ADMIN_EMAIL and an ADMIN_PASSWORD of at least 12 characters together.")
    user = UserCreate(email=settings.admin_email, password=settings.admin_password, full_name="Workspace administrator")
    existing = get_user_by_email(db, user.email)
    if not existing:
        create_user(db, user, ROLE_SUPER_ADMINISTRATOR)
    elif not existing.is_superuser:
        raise RuntimeError("ADMIN_EMAIL belongs to an existing account. Use an unused email address.")


def get_db():
    """Get database session."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

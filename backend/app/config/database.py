from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker
from app.config.settings import settings
from urllib.parse import quote_plus
import os

encoded_password = quote_plus(settings.mysql_password)
constructed_mysql_url = (
    f"mysql+pymysql://{settings.mysql_user}:{encoded_password}"
    f"@{settings.mysql_host}:{settings.mysql_port}/{settings.mysql_database}"
)
env_mysql_url = os.getenv("MYSQL_URL")
if env_mysql_url and env_mysql_url.count("@") == 1:
    mysql_url = env_mysql_url
else:
    mysql_url = constructed_mysql_url

engine = create_engine(
    mysql_url,
    pool_pre_ping=True,
    echo=settings.debug
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()


def init_db():
    from app.models import user, rbac
    from app.modules.document import models as document_models
    from app.modules.document_processing import models as processing_models
    from app.modules.knowledge_extraction import models as knowledge_models
    from app.modules.rag_engine import models as rag_models
    from app.seeds.rbac_seed import seed_rbac
    
    Base.metadata.create_all(bind=engine)

    db = SessionLocal()
    try:
        seed_rbac(db)
    finally:
        db.close()


def reset_users_table():
    """Drop and recreate the users table with new schema."""
    from app.models import user
    from sqlalchemy import text
    
    with engine.connect() as conn:
        conn.execute(text("DROP TABLE IF EXISTS users"))
        conn.commit()
    
    Base.metadata.create_all(bind=engine)


def get_db():
    """Get database session."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

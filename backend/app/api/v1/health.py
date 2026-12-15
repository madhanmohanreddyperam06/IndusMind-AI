from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import text
from app.config.database import get_db
from pydantic import BaseModel

router = APIRouter()


class HealthResponse(BaseModel):
    """Health check response model."""
    status: str
    version: str
    service: str


@router.get("/health", response_model=HealthResponse)
def health_check(db=Depends(get_db)):
    try:
        db.execute(text("SELECT 1"))
    except Exception as exc:
        raise HTTPException(503, "Database unavailable") from exc
    """Health check endpoint."""
    from app.config.settings import settings
    
    return HealthResponse(
        status="healthy",
        version=settings.app_version,
        service=settings.app_name
    )

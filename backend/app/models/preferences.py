from typing import Literal
from pydantic import BaseModel, Field, model_validator
from sqlalchemy import Column, Integer, JSON
from app.config.database import Base
from app.config.settings import settings


class WorkspacePreferences(Base):
    __tablename__ = "workspace_preferences"
    id = Column(Integer, primary_key=True)
    values_json = Column(JSON, nullable=False)


class Preferences(BaseModel):
    llm_provider: Literal["openai", "gemini", "ollama"]
    temperature: float = Field(ge=0, le=2)
    default_chunk_size: int = Field(ge=100, le=1000)
    default_chunk_overlap: int = Field(ge=0, lt=1000)

    @model_validator(mode="after")
    def validate_overlap(self):
        if self.default_chunk_overlap >= self.default_chunk_size:
            raise ValueError("Overlap must be smaller than chunk size")
        return self

    def apply(self):
        for name, value in self.model_dump().items():
            setattr(settings, name, value)
        from app.modules.rag_engine.llm.provider_factory import ProviderFactory
        ProviderFactory.clear_cache()

from contextlib import asynccontextmanager
from pathlib import Path
from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from app.config.qdrant import close_qdrant
from app.config.neo4j import close_neo4j
from app.config.settings import settings
from app.core.logging import setup_logging
from app.middleware.cors import add_cors_middleware
from app.middleware.logging import log_requests
from app.api.v1 import health, root, auth, rbac, workspace
from app.modules.document.routes import router as document_router
from app.modules.document_processing.routes import router as document_processing_router
from app.modules.knowledge_extraction.routes import router as knowledge_extraction_router
from app.modules.knowledge_graph.routes import router as knowledge_graph_router
from app.modules.embedding_pipeline.routes import router as embedding_pipeline_router
from app.modules.hybrid_retrieval.routes import router as hybrid_retrieval_router
from app.modules.rag_engine.routes import router as rag_engine_router
from app.config.database import init_db

@asynccontextmanager
async def lifespan(app: FastAPI):
    logger = setup_logging()
    logger.info("Application startup")
    init_db()
    try:
        yield
    finally:
        close_qdrant()
        close_neo4j()
        logger.info("Application shutdown")


def create_app() -> FastAPI:
    logger = setup_logging()
    logger.info(f"Starting {settings.app_name} v{settings.app_version}")

    app = FastAPI(
        title=settings.app_name,
        version=settings.app_version,
        description="Industrial Knowledge Intelligence Platform",
        docs_url="/docs",
        redoc_url="/redoc",
        lifespan=lifespan,
    )

    add_cors_middleware(app)
    app.middleware("http")(log_requests)

    app.include_router(health.router)
    app.include_router(workspace.router, prefix="/api/v1")
    if not settings.frontend_dir:
        app.include_router(root.router)
    app.include_router(auth.router, prefix="/api/v1/auth", tags=["authentication"])
    app.include_router(rbac.router, prefix="/api/v1", tags=["rbac"])
    app.include_router(document_router, prefix="/api/v1/documents", tags=["documents"])
    app.include_router(document_processing_router, prefix="/api/v1/document-processing", tags=["document-processing"])
    app.include_router(knowledge_extraction_router)
    app.include_router(knowledge_graph_router)
    app.include_router(embedding_pipeline_router)
    app.include_router(hybrid_retrieval_router)
    app.include_router(rag_engine_router, prefix="/api/v1")

    if settings.frontend_dir:
        dist = Path(settings.frontend_dir).resolve()
        app.mount("/assets", StaticFiles(directory=dist / "assets"), name="assets")

        @app.api_route("/{path:path}", methods=["GET", "HEAD"], include_in_schema=False)
        def frontend(path: str):
            if path.split("/")[0] in {"api", "assets"}:
                raise HTTPException(404)
            file = (dist / path).resolve()
            if file.is_relative_to(dist) and file.is_file():
                return FileResponse(file)
            return FileResponse(dist / "index.html", headers={"Cache-Control": "no-cache"})

    return app


app = create_app()


if __name__ == "__main__":
    import uvicorn
    
    uvicorn.run(
        "main:app",
        host=settings.host,
        port=settings.port,
        reload=settings.debug,
        log_level=settings.log_level.lower()
    )

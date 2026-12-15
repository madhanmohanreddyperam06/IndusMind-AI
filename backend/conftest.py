"""Never initialize the operator's database, storage, or AI services during tests."""
import os
import tempfile

_storage = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
os.environ.update(DATABASE_URL="sqlite:///:memory:", QDRANT_URL=":memory:", NEO4J_URI="",
                  STORAGE_DIR=_storage.name, FRONTEND_DIR="", ALLOW_REGISTRATION="true",
                  ADMIN_PASSWORD="", ADMIN_EMAIL="", LLM_PROVIDER="mock", SECRET_KEY="isolated-test-session",
                  EMBEDDING_MODEL_NAME="sentence-transformers/all-MiniLM-L6-v2",
                  OPENAI_API_KEY="", GOOGLE_API_KEY="", HF_HUB_OFFLINE="1")

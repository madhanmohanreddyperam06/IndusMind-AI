"""Exercise the real ASGI app with isolated SQL and embedded vector storage."""
import json
import os
from unittest.mock import patch

import httpx
import pytest
from fastapi.testclient import TestClient
from app.config.database import Base, engine, SessionLocal
from app.core.permissions import ROLE_SUPER_ADMINISTRATOR
from app.repositories.user import create_user
from app.schemas.auth import UserCreate
from app.modules.rag_engine.llm import OpenAIProvider, GeminiProvider, OllamaProvider
from main import create_app

PREFIX = "/api/v1"
SAMPLE = b"Pump P-101 suffered bearing failure due to overheating. The seal was replaced during inspection. ISO 9001."
PASSWORD = "Testing-223!"


@pytest.fixture
def client():
    assert engine.url.database == ":memory:"
    with TestClient(create_app()) as test:
        with SessionLocal() as db:
            create_user(db, UserCreate(email="test@example.com", full_name="QA Admin", password=PASSWORD),
                        ROLE_SUPER_ADMINISTRATOR)
        yield test
    Base.metadata.drop_all(engine)


def login(client, email="test@example.com"):
    response = client.post(PREFIX + "/auth/login", data={"username": email, "password": PASSWORD})
    assert response.is_success, response.text
    client.headers["Authorization"] = "Bearer " + response.json()["access_token"]


def upload(client):
    result = client.post(PREFIX + "/documents/upload", files={"file": ("sample.txt", SAMPLE, "text/plain")},
                         data={"document_name": "Inspection report", "category": "INSPECTION_REPORT"})
    assert result.status_code == 201, result.text
    doc = result.json()["document"]
    assert doc["document_name"] == "Inspection report" and doc["document_category"] == "INSPECTION_REPORT"
    return doc["id"]


def test_access_and_ownership(client):
    for path in ("/graph/health", "/embeddings/health", "/retrieval/config", "/rag/providers",
                 "/knowledge-extraction/entities/id", "/workspace/analytics"):
        assert client.get(PREFIX + path).status_code == 401
    login(client)
    chat = client.post(PREFIX + "/rag/conversation/start", json={"user_id": 1000}).json()
    assert chat["user_id"] != 1000
    response = client.post(PREFIX + "/auth/register", json={
        "email": "other@example.com", "full_name": "Other", "password": PASSWORD})
    assert response.status_code == 201
    login(client, "other@example.com")
    path = PREFIX + "/rag/conversation/" + chat["conversation_id"]
    assert client.get(path).status_code == 404
    assert client.delete(path).status_code == 404
    assert client.post(PREFIX + "/rag/generate/stream", json={
        "question": "Why?", "conversation_id": chat["conversation_id"]}).status_code == 404
    assert client.delete(PREFIX + "/graph/clear").status_code == 403
    assert client.get(PREFIX + "/workspace/analytics").status_code == 403


def test_document_to_chat(client):
    login(client)
    doc_id = upload(client)
    with patch("app.modules.embedding_pipeline.sync.get_embedding_generator") as model:
        model.return_value.generate_embeddings_batch.side_effect = lambda texts, **kw: [[1.0] + [0.0]*383 for _ in texts]
        result = client.post(PREFIX + "/workspace/prepare/" + doc_id)
        assert result.is_success, result.text
        assert not result.json()["warnings"], result.text
        assert result.json()["vectors"] > 0
        assert result.json()["extraction"]["entities_extracted"] > 0
    assert client.get(PREFIX + "/documents/" + doc_id + "/download").content == SAMPLE
    for path in ("/document-processing/result/", "/document-processing/statistics/", "/knowledge-extraction/entities/",
                 "/knowledge-extraction/relationships/", "/knowledge-extraction/statistics/"):
        response = client.get(PREFIX + path + doc_id)
        assert response.is_success, response.text
    for path in ("/workspace/graph", "/workspace/records/maintenance", "/workspace/records/compliance", "/workspace/analytics"):
        assert client.get(PREFIX + path).is_success
    assert client.get(PREFIX + "/workspace/graph").json()["nodes"]
    query = {"query": "bearing failure", "enable_sources": ["keyword"]}
    result = client.post(PREFIX + "/retrieval/query", json=query)
    assert result.is_success and result.json()["merged_evidence"], result.text
    chat_id = client.post(PREFIX + "/rag/conversation/start", json={"title": "Failure"}).json()["conversation_id"]
    with patch("app.modules.embedding_pipeline.search.get_embedding_generator") as model:
        model.return_value.generate_embedding.return_value = [1.0] + [0.0] * 383
        res = client.post(PREFIX + "/embeddings/search", json={"query": "bearing"})
        assert res.is_success and "bearing" in res.json()["results"][0]["chunk_text"], res.text
        body = {"question": "What caused the bearing failure?", "conversation_id": chat_id}
        stream = client.post(PREFIX + "/rag/generate/stream", json=body)
        assert stream.is_success, stream.text
        events = [json.loads(line[6:]) for line in stream.text.splitlines() if line.startswith("data: ")]
        assert len(events) > 1 and events[-1]["done"] and events[-1].get("answer"), stream.text
        response = client.post(PREFIX + "/rag/generate", json=body)
        assert response.is_success and response.json()["answer"], response.text
    messages = client.get(PREFIX + "/rag/conversation/" + chat_id + "/messages").json()
    assert [m["role"] for m in messages] == ["user", "assistant"] * 2
    assert client.delete(PREFIX + "/documents/" + doc_id).is_success
    assert not client.get(PREFIX + "/workspace/graph").json()["nodes"]
    assert upload(client) != doc_id


@pytest.mark.skipif(not os.getenv("TEST_LOCAL_MODEL"), reason="requires the cached MiniLM model")
def test_real_embeddings(client):
    login(client)
    doc_id = upload(client)
    result = client.post(PREFIX + "/workspace/prepare/" + doc_id)
    assert result.is_success and result.json().get("vectors"), result.text
    from app.modules.embedding_pipeline.embedding_generator import get_embedding_generator
    from app.modules.embedding_pipeline.chunker import DocumentChunker
    model = get_embedding_generator()
    chunker = DocumentChunker(tokenizer=model.tokenizer, token_limit=model.token_limit)
    chunks = chunker.chunk_document({"document_id": doc_id, "text_content": "P-101 " * 350 + "last item"})
    assert len(chunks) > 1 and chunks[-1].chunk_text.endswith("last item")
    assert all(len(model.tokenizer(c.chunk_text, verbose=False)["input_ids"]) <= model.token_limit for c in chunks)
    result = client.post(PREFIX + "/embeddings/search", json={"query": "bearing failure", "score_threshold": 0.1})
    assert result.is_success and result.json()["results"][0]["document_id"] == doc_id, result.text


@pytest.mark.asyncio
@pytest.mark.parametrize("provider,event", [
    (GeminiProvider("key"), {"candidates": [{"content": {"parts": [{"text": "ok"}]}}]}),
    (OpenAIProvider("key"), {"choices": [{"delta": {"content": "ok"}}]}),
    (OllamaProvider(), {"message": {"content": "ok"}, "done": True}),
])
async def test_provider_stream(provider, event):
    def handle(request):
        assert request.method == "POST" and "question" in request.content.decode()
        return httpx.Response(200, text=("data: " if provider.sse else "") + json.dumps(event) + "\n\n")
    await provider.initialize()
    client = httpx.AsyncClient(transport=httpx.MockTransport(handle))
    with patch("app.modules.rag_engine.llm.http_provider.httpx.AsyncClient", return_value=client):
        assert [piece async for piece in provider.generate_answer_stream("question")] == ["ok"]


def test_schema_compiles_for_server_databases(client):
    from sqlalchemy.dialects import mysql, postgresql
    from sqlalchemy.schema import CreateIndex, CreateTable

    for dialect in (mysql.dialect(), postgresql.dialect()):
        for table in Base.metadata.sorted_tables:
            assert str(CreateTable(table).compile(dialect=dialect))
            for index in table.indexes:
                assert str(CreateIndex(index).compile(dialect=dialect))


def test_change_password_revokes_sessions(client):
    login(client)
    path = PREFIX + "/auth/me/password"
    change = {"current_password": "incorrect", "password": "Changed-Password"}
    assert client.post(path, json=change).status_code == 400
    change["current_password"] = PASSWORD
    assert client.post(path, json={**change, "password": "é" * 37}).status_code == 422
    assert client.post(path, json=change).status_code == 204
    assert client.get(PREFIX + "/auth/me").status_code == 401
    auth = dict(username="test@example.com", password=PASSWORD)
    assert client.post(PREFIX + "/auth/login", data=auth).status_code == 401
    auth["password"] = change["password"]
    assert client.post(PREFIX + "/auth/login", data=auth).is_success


@pytest.mark.asyncio
@pytest.mark.parametrize("provider,data", [
    (GeminiProvider("key"), {"candidates": [{"content": {"parts": [{"text": '{"ok": true}'}]}}]}),
    (OpenAIProvider("key"), {"choices": [{"message": {"content": '{"ok": true}'}}]}),
    (OllamaProvider(), {"message": {"content": '{"ok": true}'}}),
])
async def test_provider_structured(provider, data):
    schema = {"type": "object", "properties": {"ok": {"type": "boolean"}}}

    def handle(request):
        assert request.method == "POST" and "boolean" in request.content.decode()
        return httpx.Response(200, json=data)

    await provider.initialize()
    http = httpx.AsyncClient(transport=httpx.MockTransport(handle))
    with patch("app.modules.rag_engine.llm.http_provider.httpx.AsyncClient", return_value=http):
        assert await provider.generate_structured_output("extract", schema) == {"ok": True}

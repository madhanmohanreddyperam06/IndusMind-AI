# Deploying IndusMind AI

## Render

The root [Blueprint](render.yaml) provisions a **paid** web service, a 10 GB persistent disk and a managed PostgreSQL database in Singapore. Review the [Blueprint plans](https://render.com/docs/blueprint-spec), regional requirements and estimated cost before applying. The selected web instance is `2c-4g` and the database is `0.5c-1g`. The provider account and graph database are separate services with their own limits and costs.

1. Commit the app, lockfile, Dockerfiles, Blueprint and hidden files such as `.dockerignore` to a private Git repository accessible to Render. Keep local environment files, data, credentials, model caches and uploads out of Git. Rotate any credentials previously published with the project.
2. Create a Neo4j database with a TLS connection and a dedicated application user. Provision an OpenAI key that can use the selected model. Confirm that sending relevant passages and prompts to the configured model provider is appropriate for the documents you will upload.
3. In the Render dashboard choose **New → Blueprint**. Connect the repository and select the intended branch and root `render.yaml`. Supply the six inputs below in the dashboard. Review the resources and apply the Blueprint when ready.
4. The [container build](docker/render.Dockerfile) builds the React app and installs the CPU model, English spaCy pipeline, Tesseract and antiword. The first build needs internet access to package and model hosts. FastAPI serves both the UI and API on Render's assigned port. Keep the frontend API origin unset for this same-origin deployment.
5. Wait for the health check to pass, then follow the checks below. The generated signing key and private database connection are managed by Render. Keep the signing key stable across restarts.

| Dashboard variable | What to provide |
| --- | --- |
| `ADMIN_EMAIL` | An unused, valid email address for the initial Super Administrator |
| `ADMIN_PASSWORD` | A unique password of at least 12 characters and at most 72 UTF-8 bytes |
| `OPENAI_API_KEY` | Server-side key with access to `gpt-4.1-mini` or a compatible model specified in `OPENAI_MODEL` |
| `NEO4J_URI` | The full connection URI, usually `neo4j+s://…` for Aura |
| `NEO4J_USER` | Neo4j database user |
| `NEO4J_PASSWORD` | Password for that user |

Public registration is disabled. The bootstrap credentials create a missing administrator. They never change an existing password or promote an existing regular user. After first login change the initial password under **Profile**. Changing a password invalidates existing sessions. Use **Users** to add colleagues, then assign the roles they need. Ask them to change their temporary passwords.

### Storage and updates

- PostgreSQL holds accounts, access controls, document metadata, parsed content, extractions, settings and chat history. A **new, empty** database initializes on first startup. For a pre-existing installation, back up and compare its schema first. The legacy Alembic revisions target a previous MySQL RBAC schema. Avoid applying them to a new Render PostgreSQL database.
- Uploads live under `/var/data/storage`. Embedded Qdrant uses `/var/data/qdrant`. Keep the mount and **one instance with one Uvicorn worker**. [Render disks](https://render.com/docs/disks) attach to one instance and cause a brief interruption on redeploy. Plan backups for SQL, files, vectors and Neo4j together and test a restore before relying on this installation.
- For horizontal scaling move vectors to a remote `QDRANT_URL` with `QDRANT_API_KEY` and files to MinIO with `STORAGE_BACKEND=minio`, endpoint, bucket, access key, secret key and TLS configured. Migrate existing files, rebuild the index and coordinate settings across instances before scaling.
- A change of embedding model requires a fresh collection and reindex, even if dimensions match. The image preloads `sentence-transformers/all-MiniLM-L6-v2` and runs it offline. Change the build configuration as well as the runtime model when replacing it.
- For a rollback, preserve a matching backup and redeploy the previous tested commit. An application rollback leaves persistent data in place.

### Providers

The Blueprint uses OpenAI by default. To use Gemini instead, change the Blueprint's API key prompt to `GOOGLE_API_KEY`, set `LLM_PROVIDER=gemini` and select a supported `GEMINI_MODEL`. For Ollama, remove the cloud key prompt and set `LLM_PROVIDER=ollama`, a trusted, reachable `OLLAMA_URL` and an installed `OLLAMA_MODEL`. A remote Render container cannot reach a laptop through localhost. Keep credentials on the server. Saved workspace preferences take precedence over defaults on restart. Select the configured provider in **Settings** after switching.

### Acceptance checks

1. Confirm `GET /health` returns HTTP 200 and `status=healthy`. This tests SQL connectivity. Visit `/docs` for the API schema. Sign in at `/signin` and check **System health** for individual external services.
2. As administrator upload a small UTF-8 text file containing “Pump P-101 suffered bearing failure due to overheating. The seal was replaced during inspection. ISO 9001.” Open the document, check its extracted text and entities, and confirm indexing completed without warnings. Test a separate scanned document for OCR.
3. Search for “bearing failure” in semantic and hybrid search. Open its source and inspect the knowledge graph. Verify graph synchronization separately when using Neo4j.
4. In **AI Copilot** ask “What caused the bearing failure?” Check streamed output, verify its sources against the uploaded material and reopen the conversation. Test an unsupported question as well. Check the provider account, model access and quota if generation fails.
5. Sign in with a second, less privileged user and verify restricted administration pages and the first user's conversation stay private. Verify the document library is appropriate for the assigned roles. Documents form a shared workspace.
6. Refresh a deep link in each theme. Restart the service and confirm the uploaded file, settings, chat and semantic results persist. Check runtime memory and disk use with a representative workload.

Maintenance and compliance reports list extracted evidence. Confirm the source material before relying on a record. Scheduling, work-order execution and certification require separate processes.

## Local development

Use Python 3.12 and Node 22 for parity with the Render build. Start with a fresh virtual environment. Copy `.env.example` to the repository root as `.env` only if a local file does not already exist. Set both admin variables and a long random `SECRET_KEY`. The example selects SQLite, disk storage and embedded Qdrant. With `NEO4J_URI` empty the application displays relationships from SQL and skips remote sync. Set a model provider and its credentials for live chat. The first embedding request needs a model download. For scanned input and legacy Word support install Tesseract with English data and antiword on PATH.

From the root in PowerShell run

```powershell
Set-Location backend
python -m venv .venv
.venv/Scripts/python.exe -m pip install -r requirements.txt pytest pytest-asyncio
.venv/Scripts/python.exe -m uvicorn main:app --host 127.0.0.1 --port 8000
```

In a second terminal from the root run

```powershell
Set-Location frontend
npm ci
npm run dev
```

Open http://localhost:3000. Vite proxies `/api` to the local API. For the optional English NLP model install `spacy>=3.8,<3.9` and run `python -m spacy download en_core_web_sm` in the backend environment.

Alternatively, run `docker compose up --build` from the root with `SECRET_KEY`, `MYSQL_PASSWORD`, `NEO4J_PASSWORD`, the admin settings and any AI provider settings in `.env`. Compose uses MySQL and separate graph and vector services. Its local data volumes are independent of Render.

## Verification

```powershell
Set-Location backend
.venv/Scripts/python.exe -m pip check
.venv/Scripts/python.exe -m pytest -q
# After caching the MiniLM model, include real local inference
$env:TEST_LOCAL_MODEL = '1'
.venv/Scripts/python.exe -m pytest -q
Set-Location ../frontend
npm run lint
npm run build
Set-Location ..
docker build -f docker/render.Dockerfile -t indusmind .
```

The automated suite uses isolated SQL and vector stores. Provider protocol tests simulate upstream responses. A successful test run still needs the live checks above for the specific accounts, network and deployment environment.

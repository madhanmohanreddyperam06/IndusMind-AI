FROM node:22-bookworm-slim AS ui
WORKDIR /ui
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/ ./
RUN npm run build

FROM python:3.12-slim-bookworm
WORKDIR /app
ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1 \
    PIP_NO_CACHE_DIR=1 FRONTEND_DIR=/app/ui \
    EMBEDDING_MODEL_NAME=sentence-transformers/all-MiniLM-L6-v2 \
    HF_HOME=/opt/models OMP_NUM_THREADS=2 TOKENIZERS_PARALLELISM=false
RUN apt-get update && apt-get install -y --no-install-recommends \
    tesseract-ocr tesseract-ocr-eng antiword libgomp1 ca-certificates \
    && rm -rf /var/lib/apt/lists/*
COPY backend/requirements.txt ./
RUN pip install --index-url https://download.pytorch.org/whl/cpu "torch>=2.8,<3" \
    && pip install -r requirements.txt "spacy>=3.8,<3.9" \
    && python -m spacy download en_core_web_sm \
    && pip check
RUN python -c "import os; from sentence_transformers import SentenceTransformer; model=SentenceTransformer(os.environ['EMBEDDING_MODEL_NAME'],device='cpu'); assert len(model.encode('test')) == 384"
ENV HF_HUB_OFFLINE=1
COPY backend/app ./app
COPY backend/main.py ./
COPY --from=ui /ui/dist ./ui
EXPOSE 8000
CMD ["sh","-c","exec uvicorn main:app --host 0.0.0.0 --port \"${PORT:-8000}\" --workers 1"]

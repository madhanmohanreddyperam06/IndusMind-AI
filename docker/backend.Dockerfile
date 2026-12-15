FROM python:3.12-slim-bookworm

WORKDIR /app

RUN apt-get update && apt-get install -y \
    tesseract-ocr antiword libgomp1 \
    && rm -rf /var/lib/apt/lists/*

COPY backend/requirements.txt .

RUN pip install --no-cache-dir --index-url https://download.pytorch.org/whl/cpu "torch>=2.8,<3" \
    && pip install --no-cache-dir -r requirements.txt

COPY backend/ .

RUN mkdir -p logs

EXPOSE 8000

CMD ["python", "main.py"]

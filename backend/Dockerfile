# API + CPU inference worker. Build from the repository root:  docker build -f backend/Dockerfile .
FROM python:3.12-slim
RUN apt-get update && apt-get install -y --no-install-recommends libgl1 libglib2.0-0 ffmpeg && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY backend/requirements.txt backend/requirements.txt
RUN pip install --no-cache-dir -r backend/requirements.txt
COPY configs configs
COPY backend backend
WORKDIR /app/backend
# Pre-download pretrained weights into the image so cold starts don't fetch them.
RUN python -c "from engines import models; models._detector(); models._grounding(); models._clip()"
ENV PORT=7860
CMD uvicorn api:app --host 0.0.0.0 --port ${PORT}

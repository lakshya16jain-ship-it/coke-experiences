# Hugging Face Space (Docker SDK) for the verification backend: FirstNN, DrinkNN, integrity, FraudNN on CPU.
# Assembled by scripts/build-space.mjs: this file sits at the Space root next to backend/ and configs/.
FROM python:3.12-slim
RUN apt-get update && apt-get install -y --no-install-recommends libgl1 libglib2.0-0 ffmpeg && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY backend/requirements.txt backend/requirements.txt
RUN pip install --no-cache-dir -r backend/requirements.txt
COPY configs configs
COPY backend backend
WORKDIR /app/backend
# Spaces run as uid 1000: keep model weights in a world-readable cache baked into the image, and media in /tmp.
ENV HF_HOME=/app/cache/hf TORCH_HOME=/app/cache/torch MEDIA_DIR=/tmp/media PORT=7860
RUN python -c "from engines import models; models._detector(); models._grounding(); models._clip()" && chmod -R a+rwX /app/cache
EXPOSE 7860
CMD uvicorn api:app --host 0.0.0.0 --port ${PORT}

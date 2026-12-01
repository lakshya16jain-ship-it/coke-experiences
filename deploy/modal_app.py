"""Hosts the verification backend (FirstNN, DrinkNN, integrity, FraudNN) on Modal, on CPU (4 cores).

Deploy from the repository root:  backend/.venv/Scripts/modal deploy deploy/modal_app.py
Secrets live in the Modal secret "house-to-home" (FIREBASE_SERVICE_ACCOUNT, base64), never in git.
"""
import os

import modal

SKIP = [".venv", "**/__pycache__", ".media", ".pytest_cache", "weights", "tests", "training"]

image = (
    modal.Image.debian_slim(python_version="3.12")
    .apt_install("libgl1", "libglib2.0-0", "ffmpeg")
    .pip_install_from_requirements("backend/requirements.txt")
    .env({"HF_HOME": "/root/cache/hf", "TORCH_HOME": "/root/cache/torch", "MEDIA_DIR": "/tmp/media"})
    .add_local_dir("configs", "/root/configs", copy=True)
    .add_local_dir("backend", "/root/backend", copy=True, ignore=SKIP)
    .workdir("/root/backend")
    # Bake the pretrained weights into the image so cold starts don't download them.
    .run_commands("python -c \"from engines import models; models._detector(); models._grounding(); models._clip()\"")
)

app = modal.App("house-to-home-verify")
# Presentation mode: WARM=1 keeps one container running (no wake-up wait). Costs credit while on; turn it off after.
WARM = int(os.environ.get("WARM", "0"))


# One container: uploads are kept on local disk between the upload, finalize and status calls.
@app.function(image=image, secrets=[modal.Secret.from_name("house-to-home")], cpu=4.0, memory=4096,
              min_containers=WARM, max_containers=1, scaledown_window=300, timeout=600)
# Faster checks: add a payment method in Modal, then use gpu="T4" here (and install the CUDA torch wheels in the image).
@modal.concurrent(max_inputs=16)
@modal.asgi_app()
def web():
    import sys

    sys.path.insert(0, "/root/backend")
    import api

    return api.app

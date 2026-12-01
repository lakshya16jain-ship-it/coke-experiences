"""Hosts the verification backend (FirstNN, DrinkNN, integrity, FraudNN) on Modal, on a T4 GPU.

Deploy from the repository root:  backend/.venv/Scripts/modal deploy deploy/modal_app.py
Secrets live in the Modal secret "house-to-home" (FIREBASE_SERVICE_ACCOUNT, base64), never in git.
"""
import modal

SKIP = [".venv", "**/__pycache__", ".media", ".pytest_cache", "weights", "tests", "training"]

image = (
    modal.Image.debian_slim(python_version="3.12")
    .apt_install("libgl1", "libglib2.0-0", "ffmpeg")
    # CUDA builds of torch first (requirements.txt pins the CPU wheels for laptops); the pins below then match.
    .pip_install("torch==2.5.1", "torchvision==0.20.1")
    .pip_install_from_requirements("backend/requirements.txt")
    .env({"HF_HOME": "/root/cache/hf", "TORCH_HOME": "/root/cache/torch", "MEDIA_DIR": "/tmp/media"})
    .add_local_dir("configs", "/root/configs", copy=True)
    .add_local_dir("backend", "/root/backend", copy=True, ignore=SKIP)
    .workdir("/root/backend")
    # Bake the pretrained weights into the image so cold starts don't download them.
    .run_commands("python -c \"from engines import models; models._detector(); models._grounding(); models._clip()\"")
)

app = modal.App("house-to-home-verify")


# One container: uploads are kept on local disk between the upload, finalize and status calls.
@app.function(image=image, secrets=[modal.Secret.from_name("house-to-home")], gpu="T4", cpu=2.0, memory=8192,
              max_containers=1, scaledown_window=120, timeout=600)
@modal.concurrent(max_inputs=16)
@modal.asgi_app()
def web():
    import sys

    sys.path.insert(0, "/root/backend")
    import api

    return api.app

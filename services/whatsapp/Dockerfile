# syntax=docker/dockerfile:1
FROM python:3.11-slim

COPY --from=ghcr.io/astral-sh/uv:0.13.0 /uv /bin/uv

ENV UV_COMPILE_BYTECODE=1 \
    UV_LINK_MODE=copy \
    PYTHONUNBUFFERED=1

WORKDIR /app
COPY pyproject.toml uv.lock .python-version ./
RUN uv sync --frozen --no-dev --no-install-project
COPY src ./src
RUN uv sync --frozen --no-dev

# Voix féminine française de Sira (Piper « siwis », licence CC BY 4.0), version figée et vérifiée.
# 755 : ces droits s'appliquent aussi au dossier créé, que l'utilisateur « sira » doit pouvoir ouvrir.
ADD --chmod=755 --checksum=sha256:b1d946fd68d0347155fa59bce0a018924abbef3c1561181db45ca463d83963ef \
    https://huggingface.co/rhasspy/piper-voices/resolve/f91ed70ea42ea6cd64ed84e69e1d005dade0b9d7/fr/fr_FR/siwis/medium/fr_FR-siwis-medium.onnx voices/sira.onnx
ADD --chmod=755 --checksum=sha256:3b3efdbcdcae930c40d8255527170ec5c87bf05e510b67f53d75fd028df40f43 \
    https://huggingface.co/rhasspy/piper-voices/resolve/f91ed70ea42ea6cd64ed84e69e1d005dade0b9d7/fr/fr_FR/siwis/medium/fr_FR-siwis-medium.onnx.json voices/sira.onnx.json
ENV SIRA_VOICE_MODEL=/app/voices/sira.onnx

# Écoute IPv4 et IPv6 dans le conteneur (réseau privé de Railway) ; le port vient de PORT (8000 par défaut).
ENV BIND_HOST=::

RUN useradd --system --uid 10001 sira
USER sira

EXPOSE 8000
CMD ["/app/.venv/bin/python", "-m", "sira_whatsapp"]

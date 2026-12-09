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

# Écoute IPv4 et IPv6 dans le conteneur (réseau privé de Railway) ; le port vient de PORT (8000 par défaut).
ENV BIND_HOST=::

RUN useradd --system --uid 10001 sira
USER sira

EXPOSE 8000
CMD ["/app/.venv/bin/python", "-m", "sira_whatsapp"]

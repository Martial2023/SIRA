"""Lance le serveur : `python -m sira_whatsapp`."""

import socket

import uvicorn

from sira_whatsapp.app import create_app
from sira_whatsapp.config import Settings
from sira_whatsapp.logs import configure_logging


def make_socket(host: str, port: int) -> socket.socket:
    """Ouvre le socket d'écoute. Sur « :: », accepte IPv4 et IPv6 (asyncio se limiterait à IPv6)."""
    if ":" in host:
        return socket.create_server((host, port), family=socket.AF_INET6,
                                    dualstack_ipv6=host == "::" and socket.has_dualstack_ipv6())
    return socket.create_server((host, port))


def main() -> None:
    configure_logging()
    settings = Settings()
    # access_log=False : pas de journal des requêtes HTTP (adresses, chemins) en plus de nos événements.
    config = uvicorn.Config(create_app(settings), host=settings.bind_host, port=settings.port, access_log=False)
    uvicorn.Server(config).run(sockets=[make_socket(settings.bind_host, settings.port)])


if __name__ == "__main__":
    main()

"""Lance le serveur : `python -m sira_whatsapp`."""

import uvicorn

from sira_whatsapp.app import create_app
from sira_whatsapp.config import Settings
from sira_whatsapp.logs import configure_logging


def main() -> None:
    configure_logging()
    # access_log=False : pas de journal des requêtes HTTP (adresses, chemins) en plus de nos événements.
    uvicorn.run(create_app(Settings()), host="0.0.0.0", port=8000, access_log=False)


if __name__ == "__main__":
    main()

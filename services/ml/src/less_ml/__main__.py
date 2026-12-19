"""`python -m less_ml` runs the service with settings from the environment."""

import uvicorn

from less_ml.config import get_settings


def main() -> None:
    s = get_settings()
    uvicorn.run(
        "less_ml.main:app", host=s.host, port=s.port, log_config=None, timeout_keep_alive=30
    )


if __name__ == "__main__":
    main()

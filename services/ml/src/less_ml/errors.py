"""Service errors mapped to HTTP responses."""

from __future__ import annotations


class ServiceError(Exception):
    status_code = 500
    headers: dict[str, str] | None = None

    def __init__(self, detail: str) -> None:
        super().__init__(detail)
        self.detail = detail


class ExtraNotInstalledError(ServiceError):
    status_code = 503

    def __init__(self, extra: str, modules: list[str], binaries: list[str] | None = None) -> None:
        parts = []
        if modules:
            parts.append(
                f"optional dependency group '{extra}' is not installed (missing: "
                f"{', '.join(modules)}); install it with: cd services/ml && uv sync --extra {extra}"
            )
        if binaries:
            parts.append(
                f"required programs not on PATH: {', '.join(binaries)} "
                f"(brew install {' '.join(binaries)})"
            )
        super().__init__("Unavailable: " + "; ".join(parts))
        self.extra = extra


class BusyError(ServiceError):
    status_code = 503
    headers = {"Retry-After": "5"}


class InferenceTimeoutError(ServiceError):
    status_code = 504


class PayloadTooLargeError(ServiceError):
    status_code = 413


class UnsupportedMediaError(ServiceError):
    status_code = 415


class BadInputError(ServiceError):
    status_code = 422

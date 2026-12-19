"""Torch device selection: mps -> cuda -> cpu."""

from __future__ import annotations

import importlib.util
from functools import lru_cache


@lru_cache
def resolve_device(preference: str = "auto") -> str:
    if preference != "auto":
        return preference
    if importlib.util.find_spec("torch") is None:
        return "cpu"
    import torch

    if torch.backends.mps.is_available():
        return "mps"
    if torch.cuda.is_available():
        return "cuda"
    return "cpu"

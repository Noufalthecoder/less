# medraw

Real-time collaborative whiteboard for hospital case discussion (ZenoHosp).
Excalidraw + Yjs + Hocuspocus in the browser, Spring Boot + PostgreSQL behind it.
Everything runs locally; every future live integration is a mock behind an interface.

- What it must do: [PRODUCT.md](PRODUCT.md)
- How it is built and how to run it: [CLAUDE.md](CLAUDE.md) (section 7)
- What to test: [docs/FEATURE-CHECKLIST.md](docs/FEATURE-CHECKLIST.md)

Quick start:

```
scripts/db-setup
scripts/dev-run
```

Then open http://localhost:5173.

# Contributing

[🇧🇷 Português](CONTRIBUTING.md) · 🇺🇸 English

Thanks for your interest! Issues and PRs are welcome in English or Portuguese. Before opening a PR:

1. Open an issue describing the change (except for small fixes).
2. Follow the folder structure described in [docs/ARCHITECTURE.en.md](docs/ARCHITECTURE.en.md).
3. Make sure everything passes locally:

```bash
# backend
cd backend && python -m pytest && ruff check .
# desktop
cd desktop && npm run typecheck && npm run build
```

## Rules

- **Security first:** never expose Node APIs to the renderer, never use `innerHTML`
  with user content, never write secrets to logs.
- New RPC methods: declare the type in `desktop/src/shared/rpc.ts`, add it to
  `RENDERER_METHODS` only if the UI needs it, and validate **every** parameter in the backend
  (`calendarpos/rpc/validation.py`).
- New dependencies need a justification and a pinned version.
- UI strings are written in Portuguese (pt-BR) and wrapped in `t('…')` (in the backend, `_("…")`).
  Every new string needs an English version in `desktop/src/shared/i18n/en/` (or
  `backend/calendarpos/locales/en.py`). Check with `node desktop/scripts/i18n-check.mjs` and
  `python scripts/i18n_check_backend.py`.
- Small, descriptive commits.

---

<sub>CalendarPosTG — **Developed by: Bypass-dev** · MIT License</sub>

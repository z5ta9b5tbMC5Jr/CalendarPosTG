# Architecture

[🇧🇷 Português](ARCHITECTURE.md) · 🇺🇸 English

```
┌──────────────── Electron ────────────────┐       stdio (one JSON per line)     ┌──────── Python ────────┐
│ Renderer (React, sandbox, CSP)           │                                     │ JSON-RPC dispatcher    │
│   └─ window.calendarpos (preload)        │ ── ipcRenderer.invoke ──► Main ───► │  ├─ handlers/*         │
│ Main: window, tray, notifications,       │ ◄──── forwarded events ── Main ◄─── │  ├─ services/*         │
│       keystore (safeStorage), backend    │                                     │  ├─ scheduler          │
└──────────────────────────────────────────┘                                     │  ├─ telegram (Telethon)│
                                                                                 │  └─ storage (SQLite)   │
                                                                                 └────────────────────────┘
```

## Processes

1. **Main (Electron)**
   - Loads or generates the master key (`keystore.ts`).
   - Starts the backend (`BackendProcess.ts`) and sends `system.init` with the key over stdin.
   - Bridges the renderer's IPC, but **only** for the methods in `RENDERER_METHODS`.
   - Restarts the backend with backoff if it crashes.
2. **Renderer**
   - React 19 + zustand + motion.
   - Has no Node access and talks to main only through `window.calendarpos`.
3. **Backend (Python)**
   - A single asyncio loop.
   - stdout is reserved for the protocol; logs go to stderr and to a rotating file.

## Protocol

- Request: `{"id": 1, "method": "posts.create", "params": {...}}`
- Response: `{"id": 1, "result": ...}` or `{"id": 1, "error": {"code", "message", "data"}}`
- Event: `{"event": "post.updated", "data": {...}}`

The typed contract lives in `desktop/src/shared/rpc.ts`.

## Data

- SQLite at `<userData>/data/calendarpos.db`, with WAL, `foreign_keys` and `secure_delete`. Migrations are versioned via `PRAGMA user_version`.
- Tables: `settings`, `secrets` (always encrypted), `chats`, `posts`, `post_targets`, `drafts`, `media` and `activity`.
- `drafts` (migration v2) stores incomplete drafts, separate from `posts`: the scheduler, the calendar and the stats never see them. Media linked to a draft (`media.draft_id`) is not removed by the orphan cleanup.
- Media is stored in `<userData>/data/media`, with random names and no metadata.

## Post lifecycle

`scheduled → sending → sent → (deleting →) deleted`, with branches to `failed`, `missed`
(outside the delay tolerance), `partial` and `cancelled`.

The scheduler runs every 5 s, or is woken up immediately when something changes. On startup, posts stuck in `sending` are marked as failed.

## Drafts

1. The composer autosaves (700 ms debounce) via `drafts.save`, through a serialized queue, and writes the last pending edit when you leave the screen.
2. When scheduling, `posts.create` receives a `draftId`: the post is created and the draft is consumed; its images move over to the post.
3. The single draft from older versions (localStorage) is migrated into the database on startup.

## Formatting

1. The editor uses a lightweight markup (`**bold**`, `||spoiler||` …).
2. That markup is turned into an AST, used both by the React preview (no `innerHTML`) and for the HTML sent to the backend.
3. The backend converts the HTML into Telegram entities with its own allowlist-based parser, using UTF-16 offsets. Unknown tags are dropped and unsafe URLs are rejected.

## Multi-step confirmation

`useConfirm` + `ConfirmHost`:
- **Single**: review.
- **Double**: review and checklist.
- **Triple**: review, checklist and hold-to-confirm button.

Destructive actions (delete, post now, disconnect) always go through at least one step.

---

<sub>CalendarPosTG — **Developed by: Bypass-dev** · MIT License</sub>

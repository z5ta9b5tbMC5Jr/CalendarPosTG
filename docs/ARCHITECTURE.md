# Arquitetura

🇧🇷 Português · [🇺🇸 English](ARCHITECTURE.en.md)

```
┌──────────────── Electron ────────────────┐        stdio (JSON por linha)       ┌──────── Python ────────┐
│ Renderer (React, sandbox, CSP)           │                                     │ Dispatcher JSON-RPC    │
│   └─ window.calendarpos (preload)        │ ── ipcRenderer.invoke ──► Main ───► │  ├─ handlers/*         │
│ Main: janela, bandeja, notificações,     │ ◄── eventos encaminhados ── Main ◄─ │  ├─ services/*         │
│       keystore (safeStorage), backend    │                                     │  ├─ scheduler          │
└──────────────────────────────────────────┘                                     │  ├─ telegram (Telethon)│
                                                                                 │  └─ storage (SQLite)   │
                                                                                 └────────────────────────┘
```

## Processos

1. **Main (Electron)**
   - Carrega ou gera a chave mestra (`keystore.ts`).
   - Inicia o backend (`BackendProcess.ts`) e envia `system.init` com a chave pelo stdin.
   - Faz a ponte do IPC do renderer, mas **somente** para os métodos de `RENDERER_METHODS`.
   - Reinicia o backend com backoff se ele cair.
2. **Renderer**
   - React 19 + zustand + motion.
   - Não acessa Node e conversa com o main apenas via `window.calendarpos`.
3. **Backend (Python)**
   - Um único loop asyncio.
   - stdout é reservado ao protocolo; os logs vão para stderr e para um arquivo rotativo.

## Protocolo

- Requisição: `{"id": 1, "method": "posts.create", "params": {...}}`
- Resposta: `{"id": 1, "result": ...}` ou `{"id": 1, "error": {"code", "message", "data"}}`
- Evento: `{"event": "post.updated", "data": {...}}`

O contrato tipado fica em `desktop/src/shared/rpc.ts`.

## Dados

- SQLite em `<userData>/data/calendarpos.db`, com WAL, `foreign_keys` e `secure_delete`. As migrações são versionadas por `PRAGMA user_version`.
- Tabelas: `settings`, `secrets` (sempre criptografados), `chats`, `posts`, `post_targets`, `drafts`, `media` e `activity`.
- `drafts` (migração v2) guarda rascunhos incompletos, separados de `posts`: o agendador, o calendário e as estatísticas nunca os enxergam. Mídias ligadas a um rascunho (`media.draft_id`) não são removidas pela limpeza de órfãs.
- As mídias ficam em `<userData>/data/media`, com nomes aleatórios e sem metadados.

## Ciclo de um post

`scheduled → sending → sent → (deleting →) deleted`, com desvios para `failed`, `missed`
(fora da tolerância de atraso), `partial` e `cancelled`.

O agendador roda a cada 5 s ou é acordado na hora quando algo muda. Ao iniciar, posts presos em `sending` são marcados como falha.

## Rascunhos

1. O compositor salva automaticamente (debounce de 700 ms) via `drafts.save`, em fila serializada, e grava a última edição pendente ao sair da tela.
2. Ao agendar, `posts.create` recebe `draftId`: o post é criado e o rascunho é consumido; as imagens passam para o post.
3. O rascunho único das versões antigas (localStorage) é migrado para o banco na inicialização.

## Formatação

1. O editor usa uma marcação leve (`**negrito**`, `||spoiler||` …).
2. Essa marcação vira uma AST, usada pela prévia React (sem `innerHTML`) e pelo HTML enviado ao backend.
3. O backend converte o HTML em entidades do Telegram com um parser próprio por allowlist, com offsets em UTF-16. Tags desconhecidas são descartadas e URLs inseguras são rejeitadas.

## Confirmação múltipla

`useConfirm` + `ConfirmHost`:
- **Simples**: revisão.
- **Dupla**: revisão e checklist.
- **Tripla**: revisão, checklist e botão de segurar.

Ações destrutivas (apagar, publicar agora, desconectar) sempre passam por pelo menos uma etapa.

---

<sub>CalendarPosTG — **Desenvolvido por: Bypass-dev** · Licença MIT</sub>

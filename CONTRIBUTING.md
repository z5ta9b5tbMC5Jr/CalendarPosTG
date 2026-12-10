# Contribuindo

🇧🇷 Português · [🇺🇸 English](CONTRIBUTING.en.md)

Obrigado pelo interesse! Antes de abrir um PR:

1. Abra uma issue descrevendo a mudança (exceto correções pequenas).
2. Siga a estrutura de pastas descrita em [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).
3. Garanta que tudo passa localmente:

```bash
# backend
cd backend && python -m pytest && ruff check .
# desktop
cd desktop && npm run typecheck && npm run build
```

## Regras

- **Segurança primeiro:** nunca exponha APIs do Node ao renderer, nunca use `innerHTML`
  com conteúdo do usuário, nunca registre segredos em logs.
- Novos métodos RPC: declare o tipo em `desktop/src/shared/rpc.ts`, adicione-o ao
  `RENDERER_METHODS` somente se a UI precisar e valide **todos** os parâmetros no backend
  (`calendarpos/rpc/validation.py`).
- Dependências novas precisam de justificativa e versão fixada.
- Textos da interface escritos em português (pt-BR) e marcados com `t('…')` (no backend, `_("…")`).
  Todo texto novo precisa da versão em inglês em `desktop/src/shared/i18n/en/` (ou
  `backend/calendarpos/locales/en.py`). Confira com `node desktop/scripts/i18n-check.mjs` e
  `python scripts/i18n_check_backend.py`.
- Commits pequenos e descritivos.

---

<sub>CalendarPosTG — **Desenvolvido por: Bypass-dev** · Licença MIT</sub>

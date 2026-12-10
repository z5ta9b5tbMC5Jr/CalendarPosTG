; CalendarPosTG — Desenvolvido por: Bypass-dev · Licença MIT
;
; Visual e textos do instalador do Windows (NSIS), no estilo do app:
; fundo escuro nas telas de boas-vindas/conclusão e no topo das etapas, com a arte
; gerada por scripts/installer-art.py. Português ou inglês conforme o idioma do Windows.
;
; Desenvolvido por: Bypass-dev

; Cores do app (#0b0a14 de fundo, texto claro)
!define MUI_BGCOLOR 0B0A14
!define MUI_TEXTCOLOR F4F2FF

; 1033 = inglês, 1046 = português do Brasil
LangString cpWelcomeTitle 1033 "Welcome to CalendarPosTG"
LangString cpWelcomeTitle 1046 "Boas-vindas ao CalendarPosTG"
LangString cpWelcomeText 1033 "Schedule posts to your Telegram channels and groups with your own account, right from your PC.$\r$\n$\r$\n•  Your data stays on this computer$\r$\n•  Premium emojis, templates, folders and statistics$\r$\n•  Updates install themselves and never touch your posts, drafts or account$\r$\n$\r$\nClick Next to continue."
LangString cpWelcomeText 1046 "Agende posts nos seus canais e grupos do Telegram com a sua própria conta, direto do seu PC.$\r$\n$\r$\n•  Seus dados ficam neste computador$\r$\n•  Emojis Premium, modelos, pastas e estatísticas$\r$\n•  Atualizações se instalam sozinhas e nunca mexem nos seus posts, rascunhos ou conta$\r$\n$\r$\nClique em Próximo para continuar."
LangString cpBrand 1033 "CalendarPosTG  ·  Developed by: Bypass-dev"
LangString cpBrand 1046 "CalendarPosTG  ·  Desenvolvido por: Bypass-dev"
BrandingText "$(cpBrand)"

LangString cpFinishTitle 1033 "CalendarPosTG is ready"
LangString cpFinishTitle 1046 "Tudo pronto!"
LangString cpFinishText 1033 "Open the app, sign in with your Telegram account and schedule your first post.$\r$\n$\r$\nDeveloped by: Bypass-dev"
LangString cpFinishText 1046 "Abra o app, entre com a sua conta do Telegram e agende o seu primeiro post.$\r$\n$\r$\nDesenvolvido por: Bypass-dev"

!ifndef BUILD_UNINSTALLER
  ; Textos da tela final (usados pela página de conclusão padrão)
  !define MUI_FINISHPAGE_TITLE "$(cpFinishTitle)"
  !define MUI_FINISHPAGE_TEXT "$(cpFinishText)"
  !define MUI_FINISHPAGE_TITLE_3LINES
!endif

!macro customWelcomePage
  !define MUI_WELCOMEPAGE_TITLE "$(cpWelcomeTitle)"
  !define MUI_WELCOMEPAGE_TEXT "$(cpWelcomeText)"
  !insertmacro MUI_PAGE_WELCOME
!macroend

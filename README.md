<div align="center">

🇧🇷 Português · [🇺🇸 English](README.en.md)

<img src="docs/assets/banner.webp" alt="CalendarPosTG — agende posts no Telegram com a sua conta" width="100%">

<br>

[![Licença MIT](https://img.shields.io/badge/licen%C3%A7a-MIT-8b5cf6?style=flat-square)](LICENSE)
![Plataformas](https://img.shields.io/badge/Windows%20%C2%B7%20macOS%20%C2%B7%20Linux-desktop-6366f1?style=flat-square)
![Electron](https://img.shields.io/badge/Electron-45-47848f?style=flat-square&logo=electron&logoColor=white)
![React](https://img.shields.io/badge/React-19-61dafb?style=flat-square&logo=react&logoColor=black)
![Python](https://img.shields.io/badge/Python-3.12+-3776ab?style=flat-square&logo=python&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-local-003b57?style=flat-square&logo=sqlite&logoColor=white)

**Agende publicações nos seus canais e grupos do Telegram usando a sua própria conta,<br>direto do seu computador. Com prévia ao vivo, exclusão automática e confirmação em etapas.**

<sub>Desenvolvido por: <a href="https://github.com/z5ta9b5tbMC5Jr"><b>Bypass-dev</b></a></sub>

[Recursos](#-recursos) · [Instalação](#-instalação) · [Atualizações](#-atualizações) · [Guia de uso](#-guia-de-uso) · [Perguntas frequentes](#-perguntas-frequentes) · [Segurança](#-privacidade-e-segurança) · [Desenvolvimento](#-para-desenvolvedores)

</div>

> [!NOTE]
> **English summary:** CalendarPosTG is an open-source desktop app (Electron + Python) to schedule Telegram posts
> to your channels and groups **using your own account**: text, images, emojis and every Telegram formatting,
> with a live preview, optional auto-deletion, autosaved drafts and multi-step confirmations.
> Everything is stored locally in SQLite, and your session is encrypted with your OS keychain.
> **[Read the full README in English →](README.en.md)**

<br>

<div align="center">
  <img src="docs/assets/tour.webp" alt="Tour animado pelas telas do CalendarPosTG" width="92%">
  <br>
  <sub>Tour rápido: início → compositor → confirmação → rascunhos → calendário → canais → tema claro</sub>
</div>

---

## ✨ Recursos

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>🔐 Sua conta, não um bot</h3>
      Você entra com a sua conta do Telegram e publica em qualquer canal ou grupo onde já tem permissão. Não precisa adicionar bot nenhum.
    </td>
    <td width="50%" valign="top">
      <h3>🗓️ Agendamento por data e hora</h3>
      Escolha o dia e o horário, use atalhos como "Amanhã 09:00" e acompanhe tudo em fila, calendário mensal e contagem regressiva.
      Precisa de horários diferentes? Use <b>horário por destino</b>: cada canal ou grupo recebe no próprio horário, com escalonamento automático (um a cada 15 min, 1 h…).
      Organize seus chats em <b>pastas</b> (ex.: "Canais de vendas") e publique em todos de uma vez com um clique. As pastas ficam só no app, sem mexer na sua conta.
      Grupos com <b>tópicos</b>? Escolha o tópico de cada post, ou salve um <b>tópico padrão</b> por grupo para ele já vir preenchido.
      Na tela Postagens, <b>selecione vários posts</b> e reagende (adiar, mesma data ou escalonar), defina a exclusão, cancele ou exclua todos de uma vez.
      Anúncios que você repete? Salve como <b>modelo</b> (texto + imagens + destinos) e use quantas vezes quiser, mudando só o que for diferente.
      <b>Emojis Premium</b> nas suas copys: escolha nos pacotes adicionados à sua conta (precisa ser Telegram Premium) e veja animados na prévia.
      Tem mais de uma conta? Conecte até <b>3 contas do Telegram</b> e alterne pela barra lateral: cada uma com seus próprios posts, canais, pastas e modelos, e todas publicando no horário.
      Já tem o post pronto no Telegram? <b>Copie e cole</b> (Ctrl+C / Ctrl+V) no compositor: negrito, links, spoiler, citações e emojis Premium vêm junto, e imagens copiadas viram anexo.
    </td>
  </tr>
  <tr>
    <td valign="top">
      <h3>🧨 Exclusão automática</h3>
      Post temporário? Defina quando ele deve sumir, depois de X horas ou numa data exata, e o app apaga sozinho.
    </td>
    <td valign="top">
      <h3>✍️ Formatação completa</h3>
      Negrito, itálico, sublinhado, tachado, <b>spoiler</b>, código, citação, links e emojis, com uma barra de ferramentas e atalhos de teclado.
    </td>
  </tr>
  <tr>
    <td valign="top">
      <h3>👁️ Prévia ao vivo</h3>
      Veja exatamente como o post vai aparecer no Telegram enquanto escreve, com imagens, álbum e mensagem fixada.
    </td>
    <td valign="top">
      <h3>📝 Rascunhos automáticos</h3>
      Tudo o que você escreve é salvo sozinho. Fechou o app sem querer? Seus rascunhos continuam lá, em uma lista própria.
    </td>
  </tr>
  <tr>
    <td valign="top">
      <h3>✅ Confirmação em etapas</h3>
      Revisar, conferir o checklist e segurar o botão para confirmar. Evita aquele post publicado no canal errado.
    </td>
    <td valign="top">
      <h3>💾 100% local</h3>
      Banco SQLite no seu PC e sessão criptografada pelo cofre do sistema. Nada passa por servidores de terceiros, só pelo Telegram.
    </td>
  </tr>
  <tr>
    <td colspan="2" valign="top">
      <h3>🌐 Português e inglês</h3>
      Interface em português e em inglês. O app segue o idioma do sistema automaticamente, e você pode trocar quando quiser em Configurações.
    </td>
  </tr>
</table>

---

## 📦 Instalação

1. Acesse a página de [**Releases**](../../releases) e baixe o instalador do seu sistema:

   | Sistema | Arquivo |
   |---|---|
   | 🪟 Windows 10/11 | `CalendarPosTG-Setup-x.y.z.exe` |
   | 🍎 macOS | `CalendarPosTG-x.y.z.dmg` |
   | 🐧 Linux | `CalendarPosTG-x.y.z.AppImage` ou `.deb` |

2. Instale e abra o **CalendarPosTG**.

> [!WARNING]
> Por enquanto os instaladores **não são assinados digitalmente**. No Windows, o SmartScreen pode mostrar
> "O Windows protegeu o computador": clique em **Mais informações → Executar assim mesmo**.
> Baixe **somente** da página oficial de Releases.

---

## 🔄 Atualizações

O CalendarPosTG **se atualiza sozinho** a partir das [Releases](../../releases) oficiais, sem que você perca nada.

```mermaid
flowchart LR
    A["🔎 Verifica<br/>(ao abrir e a cada 6 h)"] --> B["⬇️ Baixa em segundo plano<br/>(só o que mudou)"]
    B --> C["🔐 Confere a integridade<br/>(SHA-512)"]
    C --> D["🚀 Você clica em<br/><b>Reiniciar e atualizar</b>"]
    D --> E["⏳ Termina envios<br/>em andamento"]
    E --> F["💾 Backup do banco<br/>e reabre já atualizado"]
```

| ✅ Fica intacto ao atualizar | Por quê |
|---|---|
| Conta do Telegram conectada | A sessão fica criptografada na pasta de dados, fora da pasta do programa |
| Posts agendados, rascunhos e histórico | O banco SQLite é só **migrado** (nunca recriado) e ganha um backup antes |
| Configurações e canais favoritos | Ficam no mesmo banco local |
| Envios no meio do caminho | O app espera o agendador terminar antes de fechar |

- Em **Configurações → Atualizações** você vê a versão instalada, as novidades e pode **verificar agora**.
- Quando uma versão é baixada, aparece o aviso **🚀 Atualização pronta** na barra superior.
- A instalação **nunca acontece no meio do uso**: só quando você escolher, ou ao sair do app.
- Prefere controlar tudo? Desative **Baixar atualizações automaticamente**.
- Se o app estiver numa versão antiga, ele **avisa ao abrir** e mostra as novidades. Onde a instalação
  automática não é possível (macOS, `.deb`), o aviso leva direto para a Release no GitHub.

> [!TIP]
> Os 5 backups mais recentes do banco ficam em `backups/`, dentro da pasta de dados.
> Se você abrir uma versão **mais antiga** do app depois de atualizar, ele se recusa a abrir o banco
> (para não estragá-lo) e avisa que é preciso instalar a versão mais nova.

<details>
<summary><b>Plataformas</b></summary>
<br>

| Sistema | Atualização automática |
|---|---|
| 🪟 Windows (instalador `.exe`) | ✅ Sim |
| 🐧 Linux `.AppImage` | ✅ Sim |
| 🐧 Linux `.deb` | ❌ Baixe a nova versão manualmente nas Releases |
| 🍎 macOS | ⚠️ Só com o app assinado digitalmente (por enquanto, atualize pelas Releases) |

</details>

---

## 🧭 Guia de uso

### Passo 1 — Pegue suas credenciais de API do Telegram

O Telegram exige que todo aplicativo que usa uma conta pessoal tenha um `api_id` e um `api_hash`. São gratuitos e levam 1 minuto:

```mermaid
flowchart LR
    A["🌐 Abra<br/>my.telegram.org"] --> B["📱 Entre com<br/>seu número"]
    B --> C["🔑 Digite o código<br/>recebido no Telegram"]
    C --> D["🛠️ API development<br/>tools"]
    D --> E["📝 Crie um app<br/>(qualquer nome)"]
    E --> F["📋 Copie o<br/>api_id e api_hash"]
```

> [!TIP]
> No formulário de criação, só **App title** e **Short name** são obrigatórios. Pode ser algo como
> `MeuAgendador` / `meuagendador`. A plataforma pode ficar como *Desktop*.

> [!CAUTION]
> O `api_hash` é como uma senha: **nunca compartilhe** e nunca publique em issues ou prints.

### Passo 2 — Conecte sua conta

Na primeira vez, o app pede as credenciais, o seu número e o código que chega no próprio Telegram.
Se a sua conta tiver **verificação em duas etapas**, ele também pede a senha da nuvem.

<table>
  <tr>
    <td align="center" width="33%"><img src="docs/assets/onboarding-api.webp" alt="Tela de credenciais da API"><br><sub><b>1.</b> Cole o <code>api_id</code> e o <code>api_hash</code></sub></td>
    <td align="center" width="33%"><img src="docs/assets/onboarding-phone.webp" alt="Tela do número de telefone"><br><sub><b>2.</b> Informe seu número com o código do país</sub></td>
    <td align="center" width="33%"><img src="docs/assets/onboarding-code.webp" alt="Tela do código de login"><br><sub><b>3.</b> Digite o código recebido no Telegram</sub></td>
  </tr>
</table>

Pronto! A tela inicial mostra o próximo post, os números da sua fila e a atividade recente:

<picture>
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/dashboard-light.webp">
  <img src="docs/assets/dashboard.webp" alt="Tela inicial do CalendarPosTG">
</picture>

### Passo 3 — Escreva o post

Clique em **Novo post** (ou <kbd>Ctrl</kbd> + <kbd>N</kbd>) e siga as etapas:

1. **Destinos**: escolha um ou vários canais e grupos.
2. **Conteúdo**: escreva o texto e anexe até 10 imagens. Arraste para reordenar; a primeira é a capa do álbum.
3. **Agendamento**: escolha quando publicar e, se quiser, quando apagar.
4. **Opções**: envio silencioso, sem prévia de links e fixar a mensagem.

A prévia à direita mostra o resultado em tempo real, igual ao Telegram:

<img src="docs/assets/composer.webp" alt="Compositor com texto formatado, imagem e prévia ao vivo">

<details>
<summary><b>📖 Guia de formatação (clique para abrir)</b></summary>
<br>

Use a barra de ferramentas, os atalhos ou digite a marcação diretamente:

| Você digita | Resultado no Telegram | Atalho |
|---|---|---|
| `**texto**` | **negrito** | <kbd>Ctrl</kbd> + <kbd>B</kbd> |
| `__texto__` | *itálico* | <kbd>Ctrl</kbd> + <kbd>I</kbd> |
| `++texto++` | <ins>sublinhado</ins> | <kbd>Ctrl</kbd> + <kbd>U</kbd> |
| `~~texto~~` | ~~tachado~~ | <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>X</kbd> |
| `\|\|texto\|\|` | ▒▒▒▒ spoiler (revela ao tocar) | <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>P</kbd> |
| `` `código` `` | `código` | <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>M</kbd> |
| ```` ```bloco``` ```` | bloco de código | barra de ferramentas |
| `> citação` | ▎citação | <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>.</kbd> |
| `[texto](https://site.com)` | [texto](#) | <kbd>Ctrl</kbd> + <kbd>K</kbd> |

Para escrever um símbolo literalmente (ex.: `**` sem virar negrito), coloque `\` antes: `\*\*`.

**Limites do Telegram:** 4.096 caracteres para texto puro e 1.024 para legenda com imagem (2.048 com Premium).
O contador do editor avisa antes de você passar do limite.

</details>

### Passo 4 — Agende (e programe a exclusão, se quiser)

Escolha **Agendar** com data e hora, ou **Agora** para publicar na hora. Os atalhos rápidos ajudam
(*Em 1 hora*, *Amanhã 09:00*…). Em **Apagar automaticamente**, defina "depois de 1h, 6h, 1 dia…" ou uma data exata:

<img src="docs/assets/composer-schedule.webp" alt="Seção de agendamento com exclusão automática">

### Passo 5 — Confirme com segurança

Antes de agendar, publicar ou apagar, o app pede confirmação. No nível **Triplo** (padrão), são três etapas:

<table>
  <tr>
    <td align="center" width="33%"><img src="docs/assets/confirm-review.webp" alt="Etapa 1: revisão"><br><sub><b>1. Revisar</b>: texto, destinos e horários</sub></td>
    <td align="center" width="33%"><img src="docs/assets/confirm-checklist.webp" alt="Etapa 2: checklist"><br><sub><b>2. Verificar</b>: marque cada item do checklist</sub></td>
    <td align="center" width="33%"><img src="docs/assets/confirm-hold.webp" alt="Etapa 3: segurar para confirmar"><br><sub><b>3. Confirmar</b>: segure o botão por um instante</sub></td>
  </tr>
</table>

| Nível | Etapas | Para quem |
|---|---|---|
| **Simples** | Revisar | Quem publica muito e já confere tudo na prévia |
| **Dupla** | Revisar → checklist | Equilíbrio entre agilidade e cuidado |
| **Tripla** *(padrão)* | Revisar → checklist → segurar para confirmar | Canais grandes, onde um erro custa caro |

Troque o nível em **Configurações → Segurança das ações**.

### Passo 6 — Rascunhos: nunca perca o que escreveu

O compositor **salva sozinho** enquanto você digita (indicador *"Rascunho salvo automaticamente"*).
Se você sair da tela, fechar o app ou o computador desligar, nada se perde. Cada post em andamento vira um
rascunho em **Postagens → Rascunhos**, com texto, destinos, imagens e horários planejados:

<img src="docs/assets/drafts.webp" alt="Aba Rascunhos com vários rascunhos salvos">

- **Continuar** reabre o rascunho exatamente de onde parou.
- Ao **agendar**, o rascunho vira post e sai da lista automaticamente.
- **Descartar** (no compositor) ou **Apagar rascunho** (no menu `⋯`) remove o rascunho e as imagens dele.

### Passo 7 — Acompanhe tudo

<table>
  <tr>
    <td width="50%" valign="top"><img src="docs/assets/queue.webp" alt="Lista de postagens"><br><b>Postagens</b><br><sub>Fila agrupada por dia, com abas: na fila, rascunhos, publicados, atenção e encerrados. Busque por texto, canal ou <code>#id</code>.</sub></td>
    <td width="50%" valign="top"><img src="docs/assets/calendar.webp" alt="Calendário mensal"><br><b>Calendário</b><br><sub>Visão do mês com publicações e exclusões. Clique num dia para ver os detalhes ou agendar ali.</sub></td>
  </tr>
  <tr>
    <td valign="top"><img src="docs/assets/channels.webp" alt="Canais e grupos"><br><b>Canais e grupos</b><br><sub>Só aparecem chats onde sua conta pode publicar. Marque favoritos com ⭐ para encontrá-los primeiro.</sub></td>
    <td valign="top"><img src="docs/assets/activity.webp" alt="Histórico de atividade"><br><b>Atividade</b><br><sub>Histórico de tudo o que aconteceu: agendado, publicado, apagado, falhas e o motivo de cada uma.</sub></td>
  </tr>
</table>

Cada post tem um menu `⋯` com as ações que fazem sentido para ele: **Editar, Duplicar, Publicar agora, Tentar novamente, Cancelar agendamento, Apagar do Telegram agora** e mais.

### Passo 8 — Deixe do seu jeito

<table>
  <tr>
    <td width="50%" valign="top"><img src="docs/assets/settings.webp" alt="Configurações"></td>
    <td width="50%" valign="top"><img src="docs/assets/composer-light.webp" alt="Tema claro"></td>
  </tr>
  <tr>
    <td valign="top"><sub><b>Configurações</b>: idioma, tema, cor de destaque, nível de confirmação, bandeja do sistema, iniciar com o computador, notificações e tolerância de atraso.</sub></td>
    <td valign="top"><sub><b>Tema claro</b>, escuro ou seguindo o sistema, com 6 cores de destaque.</sub></td>
  </tr>
</table>

### ⌨️ Atalhos

| Atalho | Ação |
|---|---|
| <kbd>Ctrl</kbd> + <kbd>N</kbd> | Novo post |
| <kbd>Ctrl</kbd> + <kbd>B</kbd> / <kbd>I</kbd> / <kbd>U</kbd> | Negrito / itálico / sublinhado |
| <kbd>Ctrl</kbd> + <kbd>K</kbd> | Inserir link |
| <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>P</kbd> | Spoiler |
| Duplo clique num post | Editar |

> No macOS, use <kbd>⌘</kbd> no lugar de <kbd>Ctrl</kbd>.

---

## ❓ Perguntas frequentes

<details>
<summary><b>Atualizar ou reinstalar apaga meus dados?</b></summary>
<br>

**Não.** Conta, posts, rascunhos e configurações ficam na pasta de dados do usuário, separada do programa.
Atualizar, reinstalar e até desinstalar **não** apagam essa pasta. Antes de cada mudança no banco, um backup
é salvo em `backups/`. Veja [Atualizações](#-atualizações).

</details>

<details>
<summary><b>O app precisa ficar aberto para publicar?</b></summary>
<br>

Sim. O agendador roda no seu computador, então o CalendarPosTG precisa estar em execução no horário marcado.
Ao fechar a janela, ele continua na **bandeja do sistema** (ícone perto do relógio). Ative também
**Iniciar com o sistema** nas configurações.

Se o PC estava desligado na hora marcada, o post é enviado quando o app voltar, desde que dentro da
**tolerância de atraso** (padrão: 1 hora, ajustável). Passou disso, ele fica como *Perdido* e você decide
se publica agora ou reagenda.

</details>

<details>
<summary><b>Por que o meu canal ou grupo não aparece na lista?</b></summary>
<br>

Só aparecem chats onde **a sua conta pode publicar**: canais em que você é dono ou administrador com permissão de
postar, e grupos onde você pode enviar mensagens. Depois de ganhar a permissão, clique em **Sincronizar** na página *Canais e grupos*.

</details>

<details>
<summary><b>Onde ficam os meus dados?</b></summary>
<br>

Tudo fica numa pasta local (dá para abrir em **Configurações → Pasta de dados**):

| Sistema | Pasta |
|---|---|
| Windows | `%APPDATA%\CalendarPosTG` |
| macOS | `~/Library/Application Support/CalendarPosTG` |
| Linux | `~/.config/CalendarPosTG` |

Lá ficam o banco `data/calendarpos.db` (posts, rascunhos e histórico), as imagens anexadas (`data/media`) e os logs.
**Não compartilhe essa pasta**: ela contém a sua sessão do Telegram, mesmo que criptografada.

</details>

<details>
<summary><b>Posso usar em mais de um computador?</b></summary>
<br>

Pode instalar em vários, mas cada instalação tem o próprio banco e a própria sessão. Os posts agendados em um PC
**não aparecem** no outro, e o envio acontece apenas no PC onde o post foi agendado.

</details>

<details>
<summary><b>Corro risco de ter a conta banida?</b></summary>
<br>

O app usa a API oficial do Telegram (MTProto, via Telethon) e respeita os limites de envio, com pausa entre destinos
e espera automática quando o Telegram pede *flood wait*. Ainda assim, **spam ou envio em massa** violam os
[Termos de Serviço](https://telegram.org/tos) e podem levar a restrições. Use com bom senso.

</details>

<details>
<summary><b>Como desconecto a minha conta?</b></summary>
<br>

Em **Configurações → Conta do Telegram → Desconectar**. A sessão é encerrada no Telegram e apagada deste computador.
Você também pode encerrá-la pelo celular em *Configurações → Dispositivos*.

</details>

---

## 🔒 Privacidade e segurança

```mermaid
flowchart LR
    subgraph PC["💻 Seu computador"]
        UI["🖥️ Interface<br/>(Electron, isolada)"] <-->|"IPC restrito<br/>(lista de permissões)"| MAIN["⚙️ Processo principal"]
        MAIN <-->|"stdio<br/>(sem porta de rede)"| PY["🐍 Backend Python"]
        PY <--> DB[("🗄️ SQLite local<br/>segredos criptografados")]
        MAIN -. "chave mestra<br/>no cofre do SO" .- KEY["🔑 DPAPI / Keychain<br/>/ libsecret"]
    end
    PY <-->|"MTProto criptografado"| TG["✈️ Servidores<br/>do Telegram"]
```

- **Nenhum servidor intermediário.** O app só se comunica com o Telegram.
- **Sessão e credenciais criptografadas** (Fernet) com uma chave guardada no cofre do sistema operacional.
- **Interface isolada**: sandbox, sem acesso ao Node.js, CSP estrita, navegação e janelas externas bloqueadas.
- **Imagens re-codificadas** ao anexar, o que remove metadados como localização (EXIF).
- **Logs com dados sensíveis mascarados** (telefone, hashes, sessão).

Detalhes e modelo de ameaças em [SECURITY.md](SECURITY.md). Encontrou uma vulnerabilidade? Reporte em privado pela aba **Security**.

---

## 🛠️ Para desenvolvedores

<details>
<summary><b>Rodando a partir do código-fonte</b></summary>
<br>

**Pré-requisitos:** Node.js 22+, Python 3.12+ e Git.

```bash
# 1) Backend (Python)
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate   |   Linux/macOS: source .venv/bin/activate
pip install -r requirements-dev.txt
python -m pytest

# 2) Desktop (Electron + React)
cd ../desktop
npm install
npx install-electron     # baixa o binário do Electron, se necessário
npm run dev              # abre o app usando o Python de backend/.venv
```

| Comando | O que faz |
|---|---|
| `npm run dev` | App completo em modo desenvolvimento |
| `npm run dev:ui` | Só a interface, com **dados fictícios** e sem Telegram: <http://localhost:5173/?page=dashboard> |
| `npm run typecheck` | Checagem de tipos (main + interface) |
| `npm run build` | Build de produção |
| `npm run dist` | Gera o instalador em `desktop/release/` (rode antes `python backend/scripts/build_backend.py`) |

</details>

<details>
<summary><b>Estrutura do projeto</b></summary>
<br>

```
CalendarPosTG/
├── backend/            🐍 Python: Telegram, agendador, SQLite, criptografia
│   ├── calendarpos/
│   │   ├── rpc/        servidor JSON-RPC (stdio), handlers e validação
│   │   ├── telegram/   cliente Telethon, parser de formatação, erros
│   │   ├── scheduler/  motor de envio e exclusão
│   │   ├── services/   regras de negócio (posts, rascunhos, atividade)
│   │   ├── storage/    SQLite, migrações, repositórios
│   │   ├── media/      validação e re-codificação de imagens
│   │   └── security/   cofre (Fernet)
│   ├── scripts/        build do executável (PyInstaller)
│   └── tests/
├── desktop/            ⚡ Electron + React + TypeScript
│   ├── src/main/       processo principal (janela, bandeja, IPC, backend)
│   ├── src/preload/    ponte segura (contextBridge)
│   ├── src/renderer/   interface React
│   ├── src/shared/     tipos e contrato RPC compartilhados
│   └── scripts/        capturas de tela do README
├── docs/               arquitetura e imagens
└── scripts/            ícones e imagens do README
```

Leia [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) para os detalhes do protocolo, do banco e do ciclo de vida dos posts.

</details>

<details>
<summary><b>Ciclo de vida de um post</b></summary>
<br>

```mermaid
stateDiagram-v2
    direction LR
    [*] --> Rascunho: escrever
    Rascunho --> Agendado: confirmar
    Agendado --> Enviando: chegou a hora
    Agendado --> Cancelado: cancelar
    Agendado --> Perdido: app fechado além da tolerância
    Enviando --> Publicado
    Enviando --> Parcial: alguns destinos falharam
    Enviando --> Falhou
    Falhou --> Agendado: tentar de novo
    Perdido --> Agendado: reagendar
    Publicado --> Apagado: exclusão automática
    Apagado --> [*]
```

</details>

<details>
<summary><b>Atualizando as imagens deste README</b></summary>
<br>

As capturas são geradas automaticamente a partir do modo demonstração (dados fictícios):

```bash
cd desktop
npm run dev:ui                                                   # terminal 1
npx electron scripts/screenshots.cjs scripts/screenshots.json ../.shots   # terminal 2
cd .. && python scripts/readme_assets.py .shots                  # gera docs/assets/*.webp
```

</details>

---

## 🤝 Contribuindo

Contribuições são bem-vindas! Leia o [CONTRIBUTING.md](CONTRIBUTING.md) antes de abrir um PR.
Bugs e ideias podem ir para as [Issues](../../issues).

## ⚠️ Aviso

Use com responsabilidade e respeite os [Termos de Serviço do Telegram](https://telegram.org/tos).
Este projeto **não é afiliado** ao Telegram.

## 📄 Licença

Distribuído sob a licença [MIT](LICENSE). Use, modifique e distribua à vontade, **mantendo o aviso de
copyright e os créditos** (`Copyright (c) 2026 Bypass-dev`), como a própria licença exige.

<div align="center">
<br>
<img src="desktop/resources/icon.png" width="48" alt="">
<br>
<b>Desenvolvido por: <a href="https://github.com/z5ta9b5tbMC5Jr">Bypass-dev</a></b>
<br>
<sub>Feito com 💜 para quem cuida de canais e comunidades no Telegram.</sub>
</div>

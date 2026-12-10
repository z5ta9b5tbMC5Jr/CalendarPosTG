<div align="center">

[🇧🇷 Português](README.md) · 🇺🇸 English

<img src="docs/assets/banner.webp" alt="CalendarPosTG — schedule Telegram posts with your own account" width="100%">

<br>

[![MIT License](https://img.shields.io/badge/license-MIT-8b5cf6?style=flat-square)](LICENSE)
![Platforms](https://img.shields.io/badge/Windows%20%C2%B7%20macOS%20%C2%B7%20Linux-desktop-6366f1?style=flat-square)
![Electron](https://img.shields.io/badge/Electron-45-47848f?style=flat-square&logo=electron&logoColor=white)
![React](https://img.shields.io/badge/React-19-61dafb?style=flat-square&logo=react&logoColor=black)
![Python](https://img.shields.io/badge/Python-3.12+-3776ab?style=flat-square&logo=python&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-local-003b57?style=flat-square&logo=sqlite&logoColor=white)

**Schedule posts to your Telegram channels and groups using your own account,<br>right from your computer. With a live preview, auto-delete and multi-step confirmation.**

<sub>Developed by: <a href="https://github.com/z5ta9b5tbMC5Jr"><b>Bypass-dev</b></a></sub>

[Features](#-features) · [Installation](#-installation) · [Updates](#-updates) · [User guide](#-user-guide) · [FAQ](#-faq) · [Security](#-privacy-and-security) · [Development](#-for-developers)

</div>

> [!NOTE]
> CalendarPosTG is built and maintained by a Brazilian developer, so Portuguese is the project's home language
> (the [Portuguese README](README.md) is the main one). **Issues and pull requests are welcome in English or Portuguese.**

<br>

<div align="center">
  <img src="docs/assets/tour.webp" alt="Animated tour of the CalendarPosTG screens" width="92%">
  <br>
  <sub>Quick tour: home → composer → confirmation → drafts → calendar → channels → light theme</sub>
</div>

---

## ✨ Features

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>🔐 Your account, not a bot</h3>
      Sign in with your own Telegram account and post to any channel or group where you already have permission. No bot to add.
    </td>
    <td width="50%" valign="top">
      <h3>🗓️ Date and time scheduling</h3>
      Pick the day and time, use shortcuts like "Tomorrow 09:00", and keep track of everything in a queue, a monthly calendar and a countdown.
      Need different times? Use <b>per-destination times</b>: each channel or group gets its own time, with automatic staggering (one every 15 min, 1 h…).
      Organize your chats into <b>folders</b> (e.g. "Sales channels") and post to all of them at once with a single click. Folders live only in the app and never touch your account.
      Groups with <b>topics</b>? Choose the topic for each post, or save a <b>default topic</b> per group so it comes pre-filled.
      On the Posts screen, <b>select multiple posts</b> and reschedule them (postpone, same date or stagger), set the deletion, cancel or delete them all at once.
      Announcements you repeat? Save them as a <b>template</b> (text + images + destinations) and reuse them as often as you like, changing only what's different.
      <b>Premium emojis</b> in your copy: pick from the packs added to your account (requires Telegram Premium) and see them animated in the preview.
      Have more than one account? Connect up to <b>3 Telegram accounts</b> and switch from the sidebar: each one has its own posts, channels, folders and templates, and all of them post on time.
      Already have the post ready in Telegram? <b>Copy and paste</b> it (Ctrl+C / Ctrl+V) into the composer: bold, links, spoilers, quotes and Premium emojis come along, and copied images become attachments.
    </td>
  </tr>
  <tr>
    <td valign="top">
      <h3>🧨 Auto-delete</h3>
      Temporary post? Set when it should disappear, after X hours or at an exact date, and the app deletes it for you.
    </td>
    <td valign="top">
      <h3>✍️ Full formatting</h3>
      Bold, italic, underline, strikethrough, <b>spoiler</b>, code, quote, links and emojis, with a toolbar and keyboard shortcuts.
    </td>
  </tr>
  <tr>
    <td valign="top">
      <h3>👁️ Live preview</h3>
      See exactly how the post will look in Telegram while you write, including images, albums and pinned messages.
    </td>
    <td valign="top">
      <h3>📝 Autosaved drafts</h3>
      Everything you write is saved automatically. Closed the app by accident? Your drafts are still there, in their own list.
    </td>
  </tr>
  <tr>
    <td valign="top">
      <h3>✅ Multi-step confirmation</h3>
      Review, go through the checklist and hold the button to confirm. No more posts going out to the wrong channel.
    </td>
    <td valign="top">
      <h3>💾 100% local</h3>
      SQLite database on your PC and a session encrypted by your OS keychain. Nothing goes through third-party servers, only Telegram.
    </td>
  </tr>
  <tr>
    <td colspan="2" valign="top">
      <h3>🌐 Portuguese and English</h3>
      The interface is available in Portuguese and English. It follows your system language automatically, and you can change it anytime in Settings.
    </td>
  </tr>
</table>

---

## 📦 Installation

1. Go to the [**Releases**](../../releases) page and download the installer for your system:

   | System | File |
   |---|---|
   | 🪟 Windows 10/11 | `CalendarPosTG-Setup-x.y.z.exe` |
   | 🍎 macOS | `CalendarPosTG-x.y.z.dmg` |
   | 🐧 Linux | `CalendarPosTG-x.y.z.AppImage` or `.deb` |

2. Install and open **CalendarPosTG**.

> [!WARNING]
> For now, the installers are **not digitally signed**. On Windows, SmartScreen may show
> "Windows protected your PC": click **More info → Run anyway**.
> Download **only** from the official Releases page.

---

## 🔄 Updates

CalendarPosTG **updates itself** from the official [Releases](../../releases), without you losing anything.

```mermaid
flowchart LR
    A["🔎 Checks<br/>(on launch and every 6 h)"] --> B["⬇️ Downloads in the background<br/>(only what changed)"]
    B --> C["🔐 Verifies integrity<br/>(SHA-512)"]
    C --> D["🚀 You click<br/><b>Restart and update</b>"]
    D --> E["⏳ Finishes sends<br/>in progress"]
    E --> F["💾 Backs up the database<br/>and reopens up to date"]
```

| ✅ Kept intact when updating | Why |
|---|---|
| Connected Telegram account | The session is encrypted in the data folder, outside the program folder |
| Scheduled posts, drafts and history | The SQLite database is only **migrated** (never recreated) and backed up first |
| Settings and favorite channels | They live in the same local database |
| Sends in progress | The app waits for the scheduler to finish before closing |

- In **Settings → Updates** you can see the installed version and what's new, and **check now**.
- Once a version has been downloaded, a **🚀 Update ready** notice appears in the top bar.
- The install **never happens while you're using the app**: only when you choose, or when you quit.
- Prefer to stay in control? Turn off **Download updates automatically**.
- If the app is on an old version, it **lets you know on launch** and shows what's new. Where automatic
  installation isn't possible (macOS, `.deb`), the notice takes you straight to the Release on GitHub.

> [!TIP]
> The 5 most recent database backups are kept in `backups/`, inside the data folder.
> If you open an **older** version of the app after updating, it refuses to open the database
> (so it doesn't damage it) and tells you to install the newer version.

<details>
<summary><b>Platforms</b></summary>
<br>

| System | Automatic updates |
|---|---|
| 🪟 Windows (`.exe` installer) | ✅ Yes |
| 🐧 Linux `.AppImage` | ✅ Yes |
| 🐧 Linux `.deb` | ❌ Download the new version manually from Releases |
| 🍎 macOS | ⚠️ Only with a digitally signed app (for now, update from Releases) |

</details>

---

## 🧭 User guide

### Step 1 — Get your Telegram API credentials

Telegram requires every app that uses a personal account to have an `api_id` and an `api_hash`. They're free and take a minute:

```mermaid
flowchart LR
    A["🌐 Open<br/>my.telegram.org"] --> B["📱 Sign in with<br/>your number"]
    B --> C["🔑 Enter the code<br/>you got in Telegram"]
    C --> D["🛠️ API development<br/>tools"]
    D --> E["📝 Create an app<br/>(any name)"]
    E --> F["📋 Copy the<br/>api_id and api_hash"]
```

> [!TIP]
> On the creation form, only **App title** and **Short name** are required. Something like
> `MyScheduler` / `myscheduler` works. The platform can be left as *Desktop*.

> [!CAUTION]
> Treat the `api_hash` like a password: **never share it**, and never post it in issues or screenshots.

### Step 2 — Connect your account

The first time, the app asks for your credentials, your phone number and the code Telegram sends you.
If your account has **two-step verification**, it also asks for your cloud password.

<table>
  <tr>
    <td align="center" width="33%"><img src="docs/assets/onboarding-api.webp" alt="API credentials screen"><br><sub><b>1.</b> Paste the <code>api_id</code> and <code>api_hash</code></sub></td>
    <td align="center" width="33%"><img src="docs/assets/onboarding-phone.webp" alt="Phone number screen"><br><sub><b>2.</b> Enter your number with the country code</sub></td>
    <td align="center" width="33%"><img src="docs/assets/onboarding-code.webp" alt="Login code screen"><br><sub><b>3.</b> Type the code you got in Telegram</sub></td>
  </tr>
</table>

That's it! The home screen shows your next post, your queue stats and recent activity:

<picture>
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/dashboard-light.webp">
  <img src="docs/assets/dashboard.webp" alt="CalendarPosTG home screen">
</picture>

### Step 3 — Write the post

Click **New post** (or <kbd>Ctrl</kbd> + <kbd>N</kbd>) and follow the steps:

1. **Destinations**: pick one or more channels and groups.
2. **Content**: write the text and attach up to 10 images. Drag to reorder; the first one is the album cover.
3. **Schedule**: choose when to post and, optionally, when to delete.
4. **Options**: silent send, no link previews and pin the message.

The preview on the right shows the result in real time, just like Telegram:

<img src="docs/assets/composer.webp" alt="Composer with formatted text, an image and the live preview">

<details>
<summary><b>📖 Formatting guide (click to expand)</b></summary>
<br>

Use the toolbar, the shortcuts, or type the markup directly:

| You type | Result in Telegram | Shortcut |
|---|---|---|
| `**text**` | **bold** | <kbd>Ctrl</kbd> + <kbd>B</kbd> |
| `__text__` | *italic* | <kbd>Ctrl</kbd> + <kbd>I</kbd> |
| `++text++` | <ins>underline</ins> | <kbd>Ctrl</kbd> + <kbd>U</kbd> |
| `~~text~~` | ~~strikethrough~~ | <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>X</kbd> |
| `\|\|text\|\|` | ▒▒▒▒ spoiler (revealed on tap) | <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>P</kbd> |
| `` `code` `` | `code` | <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>M</kbd> |
| ```` ```block``` ```` | code block | toolbar |
| `> quote` | ▎quote | <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>.</kbd> |
| `[text](https://site.com)` | [text](#) | <kbd>Ctrl</kbd> + <kbd>K</kbd> |

To type a symbol literally (e.g. `**` without it turning bold), put a `\` before it: `\*\*`.

**Telegram limits:** 4,096 characters for plain text and 1,024 for a caption with images (2,048 with Premium).
The editor's counter warns you before you go over the limit.

</details>

### Step 4 — Schedule it (and set auto-delete, if you want)

Choose **Schedule** with a date and time, or **Now** to post right away. Quick shortcuts help
(*In 1 hour*, *Tomorrow 09:00*…). Under **Delete automatically**, set "after 1h, 6h, 1 day…" or an exact date:

<img src="docs/assets/composer-schedule.webp" alt="Scheduling section with auto-delete">

### Step 5 — Confirm safely

Before scheduling, posting or deleting, the app asks for confirmation. At the **Triple** level (default), there are three steps:

<table>
  <tr>
    <td align="center" width="33%"><img src="docs/assets/confirm-review.webp" alt="Step 1: review"><br><sub><b>1. Review</b>: text, destinations and times</sub></td>
    <td align="center" width="33%"><img src="docs/assets/confirm-checklist.webp" alt="Step 2: checklist"><br><sub><b>2. Verify</b>: tick each checklist item</sub></td>
    <td align="center" width="33%"><img src="docs/assets/confirm-hold.webp" alt="Step 3: hold to confirm"><br><sub><b>3. Confirm</b>: hold the button for a moment</sub></td>
  </tr>
</table>

| Level | Steps | Best for |
|---|---|---|
| **Single** | Review | People who post a lot and already check everything in the preview |
| **Double** | Review → checklist | A balance between speed and care |
| **Triple** *(default)* | Review → checklist → hold to confirm | Large channels, where a mistake is costly |

Change the level in **Settings → Action safety**.

### Step 6 — Drafts: never lose what you wrote

The composer **saves automatically** as you type (the *"Draft saved automatically"* indicator).
If you leave the screen, close the app or your computer shuts down, nothing is lost. Every post in progress becomes a
draft under **Posts → Drafts**, with its text, destinations, images and planned times:

<img src="docs/assets/drafts.webp" alt="Drafts tab with several saved drafts">

- **Continue** reopens the draft exactly where you left off.
- When you **schedule** it, the draft becomes a post and leaves the list automatically.
- **Discard** (in the composer) or **Delete draft** (in the `⋯` menu) removes the draft and its images.

### Step 7 — Keep track of everything

<table>
  <tr>
    <td width="50%" valign="top"><img src="docs/assets/queue.webp" alt="Posts list"><br><b>Posts</b><br><sub>Queue grouped by day, with tabs: queued, drafts, published, needs attention and closed. Search by text, channel or <code>#id</code>.</sub></td>
    <td width="50%" valign="top"><img src="docs/assets/calendar.webp" alt="Monthly calendar"><br><b>Calendar</b><br><sub>Month view with posts and deletions. Click a day to see the details or schedule something there.</sub></td>
  </tr>
  <tr>
    <td valign="top"><img src="docs/assets/channels.webp" alt="Channels and groups"><br><b>Channels and groups</b><br><sub>Only chats where your account can post are listed. Mark favorites with ⭐ to find them first.</sub></td>
    <td valign="top"><img src="docs/assets/activity.webp" alt="Activity history"><br><b>Activity</b><br><sub>A history of everything that happened: scheduled, published, deleted, failures and the reason for each.</sub></td>
  </tr>
</table>

Each post has a `⋯` menu with the actions that make sense for it: **Edit, Duplicate, Post now, Retry, Cancel schedule, Delete from Telegram now** and more.

### Step 8 — Make it yours

<table>
  <tr>
    <td width="50%" valign="top"><img src="docs/assets/settings.webp" alt="Settings"></td>
    <td width="50%" valign="top"><img src="docs/assets/composer-light.webp" alt="Light theme"></td>
  </tr>
  <tr>
    <td valign="top"><sub><b>Settings</b>: language, theme, accent color, confirmation level, system tray, launch at startup, notifications and delay tolerance.</sub></td>
    <td valign="top"><sub><b>Light theme</b>, dark or following the system, with 6 accent colors.</sub></td>
  </tr>
</table>

### ⌨️ Shortcuts

| Shortcut | Action |
|---|---|
| <kbd>Ctrl</kbd> + <kbd>N</kbd> | New post |
| <kbd>Ctrl</kbd> + <kbd>B</kbd> / <kbd>I</kbd> / <kbd>U</kbd> | Bold / italic / underline |
| <kbd>Ctrl</kbd> + <kbd>K</kbd> | Insert link |
| <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>P</kbd> | Spoiler |
| Double-click a post | Edit |

> On macOS, use <kbd>⌘</kbd> instead of <kbd>Ctrl</kbd>.

---

## ❓ FAQ

<details>
<summary><b>Will updating or reinstalling erase my data?</b></summary>
<br>

**No.** Your account, posts, drafts and settings are stored in the user data folder, separate from the program.
Updating, reinstalling and even uninstalling do **not** delete that folder. Before every database change, a backup
is saved to `backups/`. See [Updates](#-updates).

</details>

<details>
<summary><b>Does the app need to stay open to post?</b></summary>
<br>

Yes. The scheduler runs on your computer, so CalendarPosTG has to be running at the scheduled time.
When you close the window, it keeps running in the **system tray** (the icon near the clock). Also turn on
**Launch at startup** in the settings.

If your PC was off at the scheduled time, the post is sent when the app comes back, as long as it's within the
**delay tolerance** (default: 1 hour, adjustable). Past that, it's marked as *Missed* and you decide
whether to post it now or reschedule it.

</details>

<details>
<summary><b>Why doesn't my channel or group show up in the list?</b></summary>
<br>

Only chats where **your account can post** are listed: channels you own or administer with permission to
post, and groups where you can send messages. Once you have the permission, click **Sync** on the *Channels and groups* page.

</details>

<details>
<summary><b>Where is my data stored?</b></summary>
<br>

Everything lives in a local folder (you can open it from **Settings → Data folder**):

| System | Folder |
|---|---|
| Windows | `%APPDATA%\CalendarPosTG` |
| macOS | `~/Library/Application Support/CalendarPosTG` |
| Linux | `~/.config/CalendarPosTG` |

It holds the `data/calendarpos.db` database (posts, drafts and history), attached images (`data/media`) and the logs.
**Don't share this folder**: it contains your Telegram session, even though it's encrypted.

</details>

<details>
<summary><b>Can I use it on more than one computer?</b></summary>
<br>

You can install it on several, but each installation has its own database and its own session. Posts scheduled on one PC
**don't show up** on the other, and they're only sent from the PC where they were scheduled.

</details>

<details>
<summary><b>Could my account get banned?</b></summary>
<br>

The app uses Telegram's official API (MTProto, via Telethon) and respects sending limits, pausing between destinations
and waiting automatically when Telegram asks for a *flood wait*. Even so, **spam or mass messaging** violates the
[Terms of Service](https://telegram.org/tos) and can lead to restrictions. Use common sense.

</details>

<details>
<summary><b>How do I disconnect my account?</b></summary>
<br>

Go to **Settings → Telegram account → Disconnect**. The session is terminated on Telegram and deleted from this computer.
You can also end it from your phone under *Settings → Devices*.

</details>

---

## 🔒 Privacy and security

```mermaid
flowchart LR
    subgraph PC["💻 Your computer"]
        UI["🖥️ Interface<br/>(Electron, isolated)"] <-->|"Restricted IPC<br/>(allowlist)"| MAIN["⚙️ Main process"]
        MAIN <-->|"stdio<br/>(no network port)"| PY["🐍 Python backend"]
        PY <--> DB[("🗄️ Local SQLite<br/>encrypted secrets")]
        MAIN -. "master key<br/>in the OS keychain" .- KEY["🔑 DPAPI / Keychain<br/>/ libsecret"]
    end
    PY <-->|"Encrypted MTProto"| TG["✈️ Telegram<br/>servers"]
```

- **No middleman server.** The app only talks to Telegram.
- **Encrypted session and credentials** (Fernet) with a key stored in the operating system's keychain.
- **Isolated interface**: sandboxed, no Node.js access, strict CSP, external navigation and windows blocked.
- **Images re-encoded** when attached, which strips metadata such as location (EXIF).
- **Logs with sensitive data masked** (phone numbers, hashes, session).

Details and the threat model are in [SECURITY.en.md](SECURITY.en.md). Found a vulnerability? Report it privately through the **Security** tab.

---

## 🛠️ For developers

<details>
<summary><b>Running from source</b></summary>
<br>

**Prerequisites:** Node.js 22+, Python 3.12+ and Git.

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
npx install-electron     # downloads the Electron binary, if needed
npm run dev              # opens the app using the Python from backend/.venv
```

| Command | What it does |
|---|---|
| `npm run dev` | Full app in development mode |
| `npm run dev:ui` | Interface only, with **mock data** and no Telegram: <http://localhost:5173/?page=dashboard> |
| `npm run typecheck` | Type checking (main + interface) |
| `npm run build` | Production build |
| `npm run dist` | Builds the installer into `desktop/release/` (run `python backend/scripts/build_backend.py` first) |

</details>

<details>
<summary><b>Project structure</b></summary>
<br>

```
CalendarPosTG/
├── backend/            🐍 Python: Telegram, scheduler, SQLite, encryption
│   ├── calendarpos/
│   │   ├── rpc/        JSON-RPC server (stdio), handlers and validation
│   │   ├── telegram/   Telethon client, formatting parser, errors
│   │   ├── scheduler/  sending and deletion engine
│   │   ├── services/   business logic (posts, drafts, activity)
│   │   ├── storage/    SQLite, migrations, repositories
│   │   ├── media/      image validation and re-encoding
│   │   └── security/   vault (Fernet)
│   ├── scripts/        executable build (PyInstaller)
│   └── tests/
├── desktop/            ⚡ Electron + React + TypeScript
│   ├── src/main/       main process (window, tray, IPC, backend)
│   ├── src/preload/    secure bridge (contextBridge)
│   ├── src/renderer/   React interface
│   ├── src/shared/     shared types and RPC contract
│   └── scripts/        README screenshots
├── docs/               architecture and images
└── scripts/            icons and README images
```

Read [docs/ARCHITECTURE.en.md](docs/ARCHITECTURE.en.md) for details on the protocol, the database and the post lifecycle.

</details>

<details>
<summary><b>Post lifecycle</b></summary>
<br>

```mermaid
stateDiagram-v2
    direction LR
    [*] --> Draft: write
    Draft --> Scheduled: confirm
    Scheduled --> Sending: time has come
    Scheduled --> Cancelled: cancel
    Scheduled --> Missed: app closed past the tolerance
    Sending --> Published
    Sending --> Partial: some destinations failed
    Sending --> Failed
    Failed --> Scheduled: retry
    Missed --> Scheduled: reschedule
    Published --> Deleted: auto-delete
    Deleted --> [*]
```

</details>

<details>
<summary><b>Updating the images in this README</b></summary>
<br>

The screenshots are generated automatically from demo mode (mock data):

```bash
cd desktop
npm run dev:ui                                                   # terminal 1
npx electron scripts/screenshots.cjs scripts/screenshots.json ../.shots   # terminal 2
cd .. && python scripts/readme_assets.py .shots                  # generates docs/assets/*.webp
```

</details>

---

## 🤝 Contributing

Contributions are welcome! Please read [CONTRIBUTING.en.md](CONTRIBUTING.en.md) before opening a PR.
Bugs and ideas can go to [Issues](../../issues), in English or Portuguese.

## ⚠️ Disclaimer

Use responsibly and respect [Telegram's Terms of Service](https://telegram.org/tos).
This project is **not affiliated** with Telegram.

## 📄 License

Distributed under the [MIT](LICENSE) license. Feel free to use, modify and distribute it, **keeping the
copyright notice and credits** (`Copyright (c) 2026 Bypass-dev`), as the license itself requires.

<div align="center">
<br>
<img src="desktop/resources/icon.png" width="48" alt="">
<br>
<b>Developed by: <a href="https://github.com/z5ta9b5tbMC5Jr">Bypass-dev</a></b>
<br>
<sub>Made with 💜 for people who run Telegram channels and communities.</sub>
</div>

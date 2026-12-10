# Publishing a new version

[🇧🇷 Português](RELEASING.md) · 🇺🇸 English

> CalendarPosTG — **Developed by: Bypass-dev** · MIT License

A guide for maintainers. Installed apps check the GitHub **Releases**
(`z5ta9b5tbMC5Jr/CalendarPosTG`) and update themselves. That's why every release has to follow these rules.

## Step by step

**Every push to `main` creates a Release automatically.** No need to create a tag or bump the version by hand.

| Push with… | Resulting version |
|---|---|
| Any code change (latest Release `v0.1.4`) | `v0.1.5` (patch +1) |
| `desktop/package.json` with a higher version, e.g. `python scripts/set_version.py 0.2.0` | `v0.2.0` |
| Documentation only (`*.md`, `docs/`) or `.github/` (workflows, Dependabot) | None |
| `[skip release]` in the commit message | None |

The [`release.yml`](../.github/workflows/release.yml) workflow does the following:

1. Computes the version and creates a **draft** Release, with notes generated from the commits.
2. On Windows, macOS and Linux: applies the version, runs the tests, packages the backend (PyInstaller), builds the
   installers and uploads everything, including the `latest*.yml` files the updater reads.
3. Publishes the Release if the Windows installer was uploaded. If it's missing, the Release stays as a draft so you can investigate.

Once published, installed apps:
- **Windows / AppImage:** download in the background and prompt **Restart and update**.
- **macOS / .deb / portable:** detect the new version through the GitHub API and prompt you to **download it from GitHub**.

You can also run it manually under **Actions → Release → Run workflow**.

## Rules that protect user data

| Rule | Reason |
|---|---|
| **Never** change `appId` (`io.github.calendarpostg`) or `productName` (`CalendarPosTG`) | They identify the installation; changing them creates a "new app" that doesn't update the old one |
| The data folder is fixed (`app.setPath('userData', …/CalendarPosTG)`) | Don't change it: it holds the account, the posts and the master key |
| Database migrations are **forward-only and additive** | Add a new entry to `MIGRATIONS` and never edit the ones already released |
| Don't delete or rename columns and tables in use | An older version opened later would have no way to read the data |
| Changed the settings format? Provide a default value | `SETTINGS_SCHEMA` fills in anything missing with the default |
| The version must always be **higher** than the previous one (CI already enforces this) | `allowDowngrade` is off; equal versions are not offered |
| No pre-releases on the stable channel | `allowPrerelease` is off |

## What happens on the user's computer

1. The app checks 20 s after launch and then every 6 h. It downloads in the background if that option is enabled.
2. The download is validated against the SHA-512 hash published in `latest.yml`.
3. When the user clicks **Restart and update**:
   - Main calls `system.prepareUpdate`. The scheduler **pauses and waits for any in-progress send to finish** (up to about 2 min) and checkpoints the SQLite WAL.
   - The backend shuts down cleanly and the installer runs silently. The app reopens.
4. On the first launch of the new version, if there's a migration, the database is **copied to `backups/`**
   (the 5 most recent are kept) before it's changed.
5. If someone opens an **older** version with a newer database, the backend refuses (`db_too_new`) and
   doesn't touch the data. The home screen explains what to do.

## Code signing (recommended)

- **Windows:** without a signature, SmartScreen warns during installation, but automatic updates still work.
- **macOS:** the updater **requires** a signed and notarized app. Set `CSC_LINK` / `CSC_KEY_PASSWORD`
  (and the notarization credentials) as repository secrets and uncomment them in `release.yml`.
- **Linux:** the AppImage updates itself; the `.deb` has to be downloaded manually.

## Credits

The **"Desenvolvido por: Bypass-dev"** ("Developed by: Bypass-dev") credits appear in the LICENSE, the README, the app (sidebar,
Settings, tray, home screen) and the header of every source file. `release:check`
fails if they're removed from the main files.

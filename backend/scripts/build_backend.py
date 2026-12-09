# CalendarPosTG — Desenvolvido por: Bypass-dev · Licença MIT
"""Empacota o backend em um executável autônomo com PyInstaller (modo onedir).

Uso (dentro de backend/, com o venv ativo e requirements-dev instalados):
    python scripts/build_backend.py
Saída: backend/dist/calendarpos-backend/

Desenvolvido por: Bypass-dev
"""

import os
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def extra_binaries() -> list[str]:
    """DLLs de ABI estável que o PyInstaller ainda não detecta sozinho.

    Wheels abi3/abi3t (ex.: cryptography) importam python3.dll / python3t.dll; no Python 3.15
    para Windows o python3t.dll fica em ``abi3t-compat/``.
    """
    base = Path(sys.base_prefix)
    args: list[str] = []
    for dll in (base / "python3.dll", base / "abi3t-compat" / "python3t.dll"):
        if dll.is_file():
            args += ["--add-binary", f"{dll}{os.pathsep}."]
    return args


def main() -> int:
    cmd = [
        sys.executable, "-m", "PyInstaller",
        "--noconfirm", "--clean", "--onedir",
        "--name", "calendarpos-backend",
        "--console",  # stdio é o canal RPC; o Electron oculta a janela (windowsHide)
        "--collect-submodules", "telethon",
        "--exclude-module", "tkinter",
        *extra_binaries(),
        "--paths", str(ROOT),
        str(ROOT / "scripts" / "entry.py"),
    ]
    return subprocess.call(cmd, cwd=ROOT)


if __name__ == "__main__":
    raise SystemExit(main())

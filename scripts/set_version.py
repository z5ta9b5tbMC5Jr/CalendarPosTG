# CalendarPosTG — Desenvolvido por: Bypass-dev · Licença MIT
"""Define a versão do CalendarPosTG em todos os lugares de uma vez.

Desenvolvido por: Bypass-dev

Uso:  python scripts/set_version.py 0.2.0
Atualiza: desktop/package.json, backend/pyproject.toml e backend/calendarpos/__init__.py.
Depois: git commit, git tag v0.2.0 e git push --tags (o CI gera a Release).
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SEMVER = re.compile(r"^\d+\.\d+\.\d+$")


def main() -> int:
    if len(sys.argv) != 2 or not SEMVER.match(sys.argv[1]):
        print(__doc__)
        return 1
    version = sys.argv[1]

    pkg = ROOT / "desktop" / "package.json"
    data = json.loads(pkg.read_text(encoding="utf-8"))
    old = data["version"]
    data["version"] = version
    pkg.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    lock = ROOT / "desktop" / "package-lock.json"
    if lock.exists():
        ldata = json.loads(lock.read_text(encoding="utf-8"))
        ldata["version"] = version
        if "" in ldata.get("packages", {}):
            ldata["packages"][""]["version"] = version
        lock.write_text(json.dumps(ldata, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    for path, pattern, repl in (
        (ROOT / "backend" / "pyproject.toml", r'(?m)^version = "[^"]+"', f'version = "{version}"'),
        (ROOT / "backend" / "calendarpos" / "__init__.py", r'__version__ = "[^"]+"', f'__version__ = "{version}"'),
    ):
        text = path.read_text(encoding="utf-8")
        new, n = re.subn(pattern, repl, text, count=1)
        if n != 1:
            print(f"Versão não encontrada em {path}")
            return 1
        path.write_text(new, encoding="utf-8")

    print(f"Versão: {old} → {version}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

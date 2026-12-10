# CalendarPosTG — Desenvolvido por: Bypass-dev · Licença MIT
"""Confere as traduções do serviço interno: todo _("…") e n_(n, "…", "…") precisa
ter versão em inglês em backend/calendarpos/locales/en.py. Também alerta sobre
textos com acento que parecem ter ficado fora do _().

Uso: python scripts/i18n_check_backend.py
Desenvolvido por: Bypass-dev
"""

from __future__ import annotations

import ast
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent / "backend"
sys.path.insert(0, str(ROOT))
from calendarpos.locales.en import EN  # noqa: E402

ACCENT = re.compile(r"[ãõçáéíóúâêôà]", re.I)
used: dict[str, str] = {}
warns: list[str] = []

for path in sorted((ROOT / "calendarpos").rglob("*.py")):
    if "locales" in path.parts:
        continue
    rel = path.relative_to(ROOT)
    tree = ast.parse(path.read_text(encoding="utf-8"))
    marked: set[int] = set()
    for node in ast.walk(tree):
        if isinstance(node, ast.Call) and isinstance(node.func, ast.Name) and node.func.id in ("_", "n_"):
            args = node.args[:1] if node.func.id == "_" else node.args[1:3]
            for a in args:
                if isinstance(a, ast.Constant) and isinstance(a.value, str):
                    used.setdefault(a.value, f"{rel}:{node.lineno}")
                    marked.add(id(a))
    docstrings = set()
    for node in ast.walk(tree):
        if isinstance(node, ast.Module | ast.FunctionDef | ast.AsyncFunctionDef | ast.ClassDef) and node.body:
            first = node.body[0]
            if isinstance(first, ast.Expr) and isinstance(first.value, ast.Constant):
                docstrings.add(id(first.value))
    for node in ast.walk(tree):
        if (
            isinstance(node, ast.Constant)
            and isinstance(node.value, str)
            and id(node) not in marked
            and id(node) not in docstrings
            and ACCENT.search(node.value)
        ):
            warns.append(f"{rel}:{node.lineno}  {node.value[:100]!r}")
    for node in ast.walk(tree):
        if isinstance(node, ast.JoinedStr) and any(
            isinstance(v, ast.Constant) and ACCENT.search(str(v.value)) for v in node.values
        ):
            warns.append(f"{rel}:{node.lineno}  f-string com acento (use _(\"…{{x}}…\", x=…))")

missing = {k: v for k, v in used.items() if k not in EN}
print(f"Textos marcados: {len(used)} · traduzidos: {len(used) - len(missing)} · faltando: {len(missing)}")
for k, where in missing.items():
    print(f"  {k!r}   ({where})")
if warns:
    print(f"\nPossíveis textos fora do _() ({len(warns)}):")
    for w in warns:
        print("  " + w)
sys.exit(1 if missing else 0)

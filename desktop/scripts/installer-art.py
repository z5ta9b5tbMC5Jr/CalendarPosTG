# CalendarPosTG — Desenvolvido por: Bypass-dev · Licença MIT
"""Gera as artes do instalador com a identidade visual do app.

- resources/installerSidebar.bmp   (164x314) — boas-vindas e conclusão do instalador do Windows
- resources/uninstallerSidebar.bmp (164x314) — mesma arte no desinstalador
- resources/installerHeader.bmp    (150x57)  — topo das etapas do instalador
- resources/dmg-background.png / @2x (540x380) — janela do instalador do macOS

Desenhado em 4x e reduzido (bordas suaves). Requer Pillow e as fontes Segoe UI do Windows.
Uso: python scripts/installer-art.py

Desenvolvido por: Bypass-dev
"""

from __future__ import annotations

import random
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "resources"
FONTS = Path("C:/Windows/Fonts")

BG = (11, 10, 20)  # mesmo fundo da abertura do app (#0b0a14)
ACCENT = (139, 92, 246)  # violeta
ACCENT_2 = (99, 102, 241)  # índigo
PINK = (236, 72, 153)
CYAN = (56, 189, 248)
TEXT = (244, 242, 255)
MUTED = (170, 165, 205)


def font(name: str, size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(str(FONTS / name), size)


def lerp(a: tuple[int, ...], b: tuple[int, ...], t: float) -> tuple[int, ...]:
    return tuple(round(x + (y - x) * t) for x, y in zip(a, b, strict=True))


def aurora(w: int, h: int, blobs: list[tuple[float, float, float, tuple[int, int, int], int]]) -> Image.Image:
    """Fundo escuro com manchas de luz desfocadas (como a abertura do app)."""
    img = Image.new("RGB", (w, h), BG)
    glow = Image.new("RGB", (w, h), (0, 0, 0))
    d = ImageDraw.Draw(glow)
    for cx, cy, r, color, alpha in blobs:
        x, y, rr = cx * w, cy * h, r * max(w, h)
        c = tuple(round(v * alpha / 255) for v in color)
        d.ellipse((x - rr, y - rr, x + rr, y + rr), fill=c)
    glow = glow.filter(ImageFilter.GaussianBlur(max(w, h) * 0.12))
    return _screen(img, glow)


def _screen(a: Image.Image, b: Image.Image) -> Image.Image:
    pa, pb = a.load(), b.load()
    out = Image.new("RGB", a.size)
    po = out.load()
    for y in range(a.size[1]):
        for x in range(a.size[0]):
            ca, cb = pa[x, y], pb[x, y]
            po[x, y] = tuple(255 - (255 - p) * (255 - q) // 255 for p, q in zip(ca, cb, strict=True))
    return out


def stars(img: Image.Image, n: int, seed: int, scale: int) -> None:
    rnd = random.Random(seed)
    d = ImageDraw.Draw(img, "RGBA")
    w, h = img.size
    for _i in range(n):
        x, y = rnd.random() * w, rnd.random() * h
        r = rnd.choice((0.6, 0.8, 1.0, 1.3)) * scale
        a = rnd.randint(70, 200)
        d.ellipse((x - r, y - r, x + r, y + r), fill=(255, 255, 255, a))


def vignette(img: Image.Image, strength: float = 0.55) -> Image.Image:
    w, h = img.size
    mask = Image.new("L", (w, h), 0)
    d = ImageDraw.Draw(mask)
    steps = 40
    for i in range(steps):
        t = i / steps
        inset = t * min(w, h) * 0.5
        d.rectangle((inset, inset, w - inset, h - inset), fill=round(255 * (t**1.6) * 1.0))
    mask = mask.filter(ImageFilter.GaussianBlur(min(w, h) * 0.08))
    dark = Image.new("RGB", (w, h), (0, 0, 0))
    return Image.composite(img, Image.blend(img, dark, strength), mask)


def logo(size: int) -> Image.Image:
    """O ícone do app (mesmo desenho do LogoMark, viewBox 64)."""
    s = size / 64
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    grad = Image.new("RGBA", (size, size))
    gp = grad.load()
    for y in range(size):
        for x in range(size):
            t = (x + y) / (2 * size)
            gp[x, y] = (*lerp(ACCENT, ACCENT_2, t), 255)
    mask = Image.new("L", (size, size), 0)
    ImageDraw.Draw(mask).rounded_rectangle((2 * s, 2 * s, 62 * s, 62 * s), radius=17 * s, fill=255)
    img.paste(grad, (0, 0), mask)
    d = ImageDraw.Draw(img)
    pts = lambda *p: [(x * s, y * s) for x, y in p]  # noqa: E731
    d.polygon(pts((13, 31), (50, 17), (27, 36.5)), fill=(255, 255, 255, 255))
    d.polygon(pts((27, 36.5), (50, 17), (42, 47), (30.5, 39.5)), fill=(236, 232, 255, 255))
    d.polygon(pts((27, 36.5), (30.5, 39.5), (27, 45)), fill=(196, 188, 255, 255))
    return img


def glow_under(img: Image.Image, box: tuple[float, float, float, float], color: tuple[int, int, int], blur: float) -> None:
    layer = Image.new("RGBA", img.size, (0, 0, 0, 0))
    ImageDraw.Draw(layer).ellipse(box, fill=(*color, 150))
    layer = layer.filter(ImageFilter.GaussianBlur(blur))
    img.alpha_composite(layer)


def wordmark(d: ImageDraw.ImageDraw, cx: float, y: float, size: int) -> None:
    f = font("segoeuib.ttf", size)
    a, b = "CalendarPos", "TG"
    wa = d.textlength(a, font=f)
    wb = d.textlength(b, font=f)
    x = cx - (wa + wb) / 2
    d.text((x, y), a, font=f, fill=TEXT)
    d.text((x + wa, y), b, font=f, fill=(196, 181, 253))


def sidebar(path: Path) -> None:
    k = 4
    w, h = 164 * k, 314 * k
    bg = aurora(w // 4, h // 4, [
        (0.5, 0.30, 0.42, ACCENT, 255),
        (0.95, 0.72, 0.36, PINK, 150),
        (0.05, 0.85, 0.34, CYAN, 120),
    ]).resize((w, h), Image.LANCZOS)
    img = vignette(bg, 0.5).convert("RGBA")
    stars(img, 46, 7, k)
    # Ícone com brilho
    ls = 64 * k
    lx, ly = (w - ls) // 2, 66 * k
    glow_under(img, (lx - 20 * k, ly - 14 * k, lx + ls + 20 * k, ly + ls + 26 * k), ACCENT, 22 * k)
    img.alpha_composite(logo(ls), (lx, ly))
    d = ImageDraw.Draw(img)
    wordmark(d, w / 2, ly + ls + 16 * k, 17 * k)
    f = font("segoeui.ttf", 9 * k)
    for i, line in enumerate(("Telegram scheduler", "Agendador de posts")):
        tw = d.textlength(line, font=f)
        d.text(((w - tw) / 2, ly + ls + 42 * k + i * 13 * k), line, font=f, fill=MUTED)
    # Linha luminosa e créditos no rodapé
    lw = 40 * k
    d.rounded_rectangle(((w - lw) / 2, h - 46 * k, (w + lw) / 2, h - 45 * k), radius=k, fill=(*ACCENT, 230))
    fc = font("segoeui.ttf", 8 * k)
    credit = "Bypass-dev"
    tw = d.textlength(credit, font=fc)
    d.text(((w - tw) / 2, h - 36 * k), credit, font=fc, fill=(150, 146, 185))
    img.convert("RGB").resize((164, 314), Image.LANCZOS).save(path, format="BMP")


def header(path: Path) -> None:
    k = 4
    w, h = 150 * k, 57 * k
    bg = aurora(w // 4, h // 4, [(0.15, 0.5, 0.6, ACCENT, 200), (0.9, 0.2, 0.5, PINK, 90)]).resize((w, h), Image.LANCZOS)
    img = bg.convert("RGBA")
    stars(img, 14, 3, k)
    ls = 34 * k
    lx, ly = 12 * k, (h - ls) // 2
    glow_under(img, (lx - 8 * k, ly - 6 * k, lx + ls + 8 * k, ly + ls + 10 * k), ACCENT, 10 * k)
    img.alpha_composite(logo(ls), (lx, ly))
    d = ImageDraw.Draw(img)
    f = font("segoeuib.ttf", 13 * k)
    x = lx + ls + 9 * k
    d.text((x, h / 2 - 11 * k), "CalendarPos", font=f, fill=TEXT)
    d.text((x + d.textlength("CalendarPos", font=f), h / 2 - 11 * k), "TG", font=f, fill=(196, 181, 253))
    img.convert("RGB").resize((150, 57), Image.LANCZOS).save(path, format="BMP")


def dmg(path: Path, scale: int) -> None:
    k = 2 * scale
    w, h = 540 * k, 380 * k
    bg = aurora(w // 6, h // 6, [
        (0.5, 0.15, 0.45, ACCENT, 230),
        (0.95, 0.9, 0.4, PINK, 120),
        (0.05, 0.9, 0.4, CYAN, 110),
    ]).resize((w, h), Image.LANCZOS)
    img = vignette(bg, 0.45).convert("RGBA")
    stars(img, 70, 11, k)
    d = ImageDraw.Draw(img)
    wordmark(d, w / 2, 28 * k, 26 * k)
    f = font("segoeui.ttf", 12 * k)
    line = "Drag to Applications · Arraste para Aplicativos"
    d.text(((w - d.textlength(line, font=f)) / 2, 66 * k), line, font=f, fill=MUTED)
    # Seta entre o app (x=140) e a pasta Aplicativos (x=400), na altura dos ícones (y=210)
    y = 210 * k
    for i in range(3):
        x0 = (238 + i * 22) * k
        d.line((x0, y - 8 * k, x0 + 10 * k, y, x0, y + 8 * k), fill=(*ACCENT, 140 + i * 50), width=3 * k, joint="curve")
    fc = font("segoeui.ttf", 10 * k)
    credit = "Desenvolvido por / Developed by: Bypass-dev"
    d.text(((w - d.textlength(credit, font=fc)) / 2, h - 30 * k), credit, font=fc, fill=(140, 136, 175))
    img.convert("RGB").resize((540 * scale, 380 * scale), Image.LANCZOS).save(path, format="PNG")


if __name__ == "__main__":
    OUT.mkdir(exist_ok=True)
    sidebar(OUT / "installerSidebar.bmp")
    sidebar(OUT / "uninstallerSidebar.bmp")
    header(OUT / "installerHeader.bmp")
    dmg(OUT / "dmg-background.png", 1)
    dmg(OUT / "dmg-background@2x.png", 2)
    print("Artes geradas em", OUT)

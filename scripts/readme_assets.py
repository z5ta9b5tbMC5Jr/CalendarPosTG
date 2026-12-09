# CalendarPosTG — Desenvolvido por: Bypass-dev · Licença MIT
"""Gera as imagens do README a partir das capturas do modo demonstração.

Uso (requer Pillow):
    python scripts/readme_assets.py <pasta-com-capturas-png>

Saída em docs/assets/:
    banner.webp       capa com logo e telas em destaque
    tour.webp         tour animado pelas telas principais
    <tela>.webp       capturas individuais otimizadas

Desenvolvido por: Bypass-dev
"""

from __future__ import annotations

import sys
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "docs" / "assets"
ICON = ROOT / "desktop" / "resources" / "icon.png"

BG_TOP = (11, 11, 18)
BG_BOTTOM = (20, 14, 38)
ACCENT = (139, 92, 246)

FONT_CANDIDATES = {
    "bold": ["C:/Windows/Fonts/segoeuib.ttf", "/System/Library/Fonts/SFNS.ttf",
             "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"],
    "regular": ["C:/Windows/Fonts/segoeui.ttf", "/System/Library/Fonts/SFNS.ttf",
                "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"],
}


def font(kind: str, size: int) -> ImageFont.ImageFont:
    for path in FONT_CANDIDATES[kind]:
        if Path(path).is_file():
            return ImageFont.truetype(path, size)
    return ImageFont.load_default(size)


def background(w: int, h: int) -> Image.Image:
    grad = Image.linear_gradient("L").resize((w, h))
    img = Image.composite(Image.new("RGB", (w, h), BG_BOTTOM), Image.new("RGB", (w, h), BG_TOP), grad)
    glow = Image.new("RGB", (w, h), (0, 0, 0))
    d = ImageDraw.Draw(glow)
    d.ellipse((-w * 0.15, -h * 0.5, w * 0.45, h * 0.45), fill=(88, 40, 170))
    d.ellipse((w * 0.62, h * 0.35, w * 1.2, h * 1.3), fill=(40, 60, 170))
    glow = glow.filter(ImageFilter.GaussianBlur(w // 9))
    return ImageChops.add(img, glow.point(lambda v: int(v * 0.55)))


def rounded(img: Image.Image, radius: int) -> Image.Image:
    mask = Image.new("L", img.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, *img.size), radius, fill=255)
    out = img.convert("RGBA")
    out.putalpha(mask)
    return out


def paste_card(canvas: Image.Image, shot: Image.Image, box: tuple[int, int], width: int, radius: int = 16) -> None:
    """Cola a captura com cantos arredondados, borda sutil e sombra suave."""
    h = round(shot.height * width / shot.width)
    card = rounded(shot.resize((width, h), Image.Resampling.LANCZOS), radius)
    shadow = Image.new("RGBA", (width + 120, h + 120), (0, 0, 0, 0))
    ImageDraw.Draw(shadow).rounded_rectangle((60, 75, 60 + width, 75 + h), radius, fill=(0, 0, 0, 170))
    shadow = shadow.filter(ImageFilter.GaussianBlur(28))
    canvas.alpha_composite(shadow, (box[0] - 60, box[1] - 60))
    canvas.alpha_composite(card, box)
    ImageDraw.Draw(canvas).rounded_rectangle(
        (box[0], box[1], box[0] + width - 1, box[1] + h - 1), radius, outline=(255, 255, 255, 40), width=2
    )


def fade_bottom(canvas: Image.Image, start: int) -> None:
    w, h = canvas.size
    grad = Image.linear_gradient("L").resize((w, h - start))
    solid = Image.new("RGBA", (w, h - start), (*BG_BOTTOM, 255))
    solid.putalpha(grad)
    canvas.alpha_composite(solid, (0, start))


def banner(shots: dict[str, Image.Image]) -> Image.Image:
    W, H = 1600, 900
    canvas = background(W, H).convert("RGBA")
    d = ImageDraw.Draw(canvas)

    # Cabeçalho: ícone + nome + slogan
    icon = Image.open(ICON).convert("RGBA").resize((92, 92), Image.Resampling.LANCZOS)
    title_font, tag_font = font("bold", 64), font("regular", 27)
    name_a, name_b = "CalendarPos", "TG"
    wa = d.textlength(name_a, font=title_font)
    wb = d.textlength(name_b, font=title_font)
    total = 92 + 24 + wa + wb
    x0 = round((W - total) / 2)
    canvas.alpha_composite(icon, (x0, 52))
    d.text((x0 + 116, 58), name_a, font=title_font, fill=(245, 245, 250))
    d.text((x0 + 116 + wa, 58), name_b, font=title_font, fill=ACCENT)
    tag = "Agende posts nos seus canais e grupos do Telegram — com a sua conta, no seu PC."
    d.text(((W - d.textlength(tag, font=tag_font)) / 2, 168), tag, font=tag_font, fill=(190, 188, 210))

    # Telas em leque: duas atrás, uma na frente
    paste_card(canvas, shots["calendar"], (70, 300), 640)
    paste_card(canvas, shots["composer"], (890, 300), 640)
    paste_card(canvas, shots["dashboard"], (330, 250), 940, radius=18)
    fade_bottom(canvas, 700)
    return canvas.convert("RGB")


def tour(shots: dict[str, Image.Image], names: list[str], width: int = 1000) -> list[Image.Image]:
    frames: list[Image.Image] = []
    # Todos os quadros com o mesmo tamanho: recorta pela menor altura proporcional
    ratio = min(s.height / s.width for s in (shots[n] for n in names))
    size = (width, round(width * ratio))
    imgs = []
    for n in names:
        shot = shots[n]
        crop = shot.crop((0, 0, shot.width, round(shot.width * ratio)))
        imgs.append(crop.convert("RGB").resize(size, Image.Resampling.LANCZOS))
    for i, img in enumerate(imgs):
        frames.append(img)
        nxt = imgs[(i + 1) % len(imgs)]
        for t in (0.25, 0.5, 0.75):  # transição suave
            frames.append(Image.blend(img, nxt, t))
    return frames


def main() -> int:
    if len(sys.argv) != 2:
        print(__doc__)
        return 1
    src = Path(sys.argv[1])
    shots = {p.stem: Image.open(p).convert("RGB") for p in sorted(src.glob("*.png"))}
    if not shots:
        print(f"Nenhuma captura .png em {src}")
        return 1
    OUT.mkdir(parents=True, exist_ok=True)

    for name, img in shots.items():
        img.save(OUT / f"{name}.webp", quality=88, method=6)

    banner(shots).save(OUT / "banner.webp", quality=90, method=6)

    names = [n for n in ("dashboard", "composer", "confirm-review", "drafts", "calendar", "channels",
                         "dashboard-light") if n in shots]
    frames = tour(shots, names)
    durations = []
    for _ in names:
        durations += [2300, 70, 70, 70]
    frames[0].save(OUT / "tour.webp", save_all=True, append_images=frames[1:], duration=durations, loop=0,
                   quality=80, method=4)

    for p in sorted(OUT.glob("*.webp")):
        print(f"{p.name:28} {p.stat().st_size / 1024:7.0f} KB")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

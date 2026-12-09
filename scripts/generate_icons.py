# CalendarPosTG — Desenvolvido por: Bypass-dev · Licença MIT
"""Gera os ícones do app (PNG 1024 + ICO multi-tamanho) a partir de primitivas.

Uso: python scripts/generate_icons.py   (requer Pillow)

Desenvolvido por: Bypass-dev
"""

from pathlib import Path

from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parent.parent / "desktop" / "resources"
S = 1024
SS = 4  # supersampling para bordas suaves


def lerp(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


def build() -> Image.Image:
    size = S * SS
    grad = Image.new("RGB", (size, size))
    px = grad.load()
    c1, c2 = (139, 92, 246), (99, 102, 241)
    for y in range(size):
        for x in range(0, size, 4):
            col = lerp(c1, c2, (x + y) / (2 * size))
            for k in range(4):
                px[x + k, y] = col
    mask = Image.new("L", (size, size), 0)
    m = 56 * SS
    ImageDraw.Draw(mask).rounded_rectangle((m, m, size - m, size - m), radius=230 * SS, fill=255)
    icon = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    icon.paste(grad, (0, 0), mask)

    # brilho suave no canto superior esquerdo
    glow = Image.new("L", (size, size), 0)
    ImageDraw.Draw(glow).ellipse((-size * 0.3, -size * 0.45, size * 0.9, size * 0.55), fill=38)
    from PIL import ImageFilter

    glow = glow.filter(ImageFilter.GaussianBlur(size * 0.08))
    white = Image.new("RGBA", (size, size), (255, 255, 255, 0))
    white.putalpha(Image.composite(glow, Image.new("L", (size, size), 0), mask))
    icon = Image.alpha_composite(icon, white)

    # avião de papel: asa, corpo (dobra) e cauda — mesmo desenho do LogoMark
    k = size / 64
    d = ImageDraw.Draw(icon)
    shapes = [
        ([(13, 31), (50, 17), (27, 36.5)], (255, 255, 255, 255)),
        ([(27, 36.5), (50, 17), (42, 47), (30.5, 39.5)], (236, 232, 255, 255)),
        ([(27, 36.5), (30.5, 39.5), (27, 45)], (196, 188, 255, 255)),
    ]
    for pts, fill in shapes:
        d.polygon([(x * k, y * k) for x, y in pts], fill=fill)
    return icon.resize((S, S), Image.LANCZOS)


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    img = build()
    img.save(OUT / "icon.png")
    img.save(OUT / "icon.ico", sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])
    print("ícones gerados em", OUT)


if __name__ == "__main__":
    main()

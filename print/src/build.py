#!/usr/bin/env python3
"""
Build the PowerEdge print pieces.

    python3 print/src/build.py            # every piece
    python3 print/src/build.py door-hanger

For each piece in PIECES this writes, into print/:
  <name>.pdf             the file to send the printer (bleed included, no marks)
  <name>-proof.pdf       same, with trim (red), safe area (blue) and die cut
  <name>-<side>.png      a preview of each side

QR codes are generated here as vectors so they stay sharp at yard-sign size.
Each piece gets its own utm_source, so the site's analytics can tell a scan
from a door hanger apart from one off a yard sign.

The print PDF is PDF/X-3: CMYK, text as outlines, SWOP output intent, trim
and bleed boxes set. That conversion is the macOS Quartz filter in
pdfx3.qfilter driven by pdfx3.swift (compiled on first use, needs the Xcode
command line tools). Without it the build keeps Chrome's RGB PDF and says so;
every vendor converts RGB, it just takes one warning in their preflight.

Needs Google Chrome, Node 22+ and the Python packages qrcode and Pillow.
"""
import re
import shutil
import subprocess
import sys
from pathlib import Path

import qrcode
import qrcode.image.svg
from PIL import Image, ImageEnhance

SRC = Path(__file__).resolve().parent
OUT = SRC.parent
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
CLAIM = "https://poweredgetx.com/roof-claim-check?utm_medium=qr&utm_campaign=claim&utm_source="
# The door hanger books the inspection directly. /free-inspection posts the
# landing URL's utm_* with the booking (BookInspection -> /api/appointments),
# so a scan shows up as source doorhanger / medium qr / campaign hanger
# with no site change. utm_source matches the /kit QR codes.
HANGER = "https://poweredgetx.com/free-inspection?utm_source=doorhanger&utm_medium=qr&utm_campaign=hanger"

# file: (url, error correction, quiet zone in modules)
# The hanger carries its own 4-module quiet zone and level H (30% recoverable)
# because it is the smallest code in the set and gets handled; the sign and
# banner codes are large and sit inside white panels that are their quiet zone.
QRS = {
    "qr-doorhanger.svg": (HANGER, qrcode.constants.ERROR_CORRECT_H, 4),
    "qr-yardsign.svg": (CLAIM + "yardsign", qrcode.constants.ERROR_CORRECT_M, 0),
    "qr-banner.svg": (CLAIM + "banner", qrcode.constants.ERROR_CORRECT_M, 0),
}

# name: (page width in, page height in, side names, preview scale[, source html, html class])
# A piece with a source html is a size variant of another piece: the same
# file is rendered with that class on <html> and its @page size swapped.
PIECES = {
    "door-hanger": (4.5, 11.25, ["front", "back"], 3),
    "door-hanger-3.5x8.5": (3.75, 8.75, ["front", "back"], 3, "door-hanger", "small"),
    "appointment-card": (3.75, 2.25, ["front", "back"], 4),
    "yard-sign-24x18": (24.25, 18.25, ["front"], 1),
    "banner-72x36": (72.25, 36.25, ["front"], 0.4),
}


# The door hanger's back photo is composed here from photos/source/ladder.jpg
# (one of the generated photos from the November Instagram set): cropped,
# flipped so the ladder climbs the right edge and the hang hole punches sky,
# toned toward the ink palette, shaded at the top and faded into the ink at
# the bottom so the page itself carries no transparency (a soft mask on the
# page would break the PDF/X-3 conversion). Swap the source for a real job
# photo and re-run; PHOTO_CROP is left, top, right, bottom in source pixels
# and should keep the band's 1.36 : 1 shape.
PHOTO_SRC = OUT / "photos" / "source" / "ladder.jpg"
PHOTO_OUT = OUT / "photos" / "back.jpg"
PHOTO_CROP = (60, 480, 1080, 1228)
PHOTO_FLIP = True
INK = (11, 14, 19)
COOL = (16, 24, 38)


def _vmask(w, h, f):
    """A vertical 'L' mask: f(u) in 0..1 for u = y / h, top to bottom."""
    m = Image.new("L", (1, h))
    for y in range(h):
        m.putpixel((0, y), int(255 * min(1.0, max(0.0, f(y / (h - 1))))))
    return m.resize((w, h))


def _smooth(t):
    t = min(1.0, max(0.0, t))
    return t * t * (3 - 2 * t)


def compose_photo(src, crop, out, flip=False, fade=0.6, color=0.3, contrast=1.28,
                  brightness=0.72, cool=0.18, top=(0.72, 0.5)):
    """Crop, tone and fade a photo into the ink so it can bleed off the top of
    the back. fade: fraction of the height where the fade to ink begins.
    top: (amount, extent) of the shade that darkens the top edge."""
    im = Image.open(src).convert("RGB").crop(crop)
    if flip:
        im = im.transpose(Image.FLIP_LEFT_RIGHT)
    im = ImageEnhance.Color(im).enhance(color)
    im = ImageEnhance.Contrast(im).enhance(contrast)
    im = ImageEnhance.Brightness(im).enhance(brightness)
    im = Image.blend(im, Image.new("RGB", im.size, COOL), cool)
    w, h = im.size
    ink = Image.new("RGB", im.size, INK)
    amount, extent = top
    im = Image.composite(ink, im, _vmask(w, h, lambda u: amount * (1 - _smooth(u / extent))))
    im = Image.composite(ink, im, _vmask(w, h, lambda u: _smooth((u - fade) / (1 - fade))))
    out.parent.mkdir(exist_ok=True)
    im.save(out, quality=93, optimize=True, dpi=(round(w / 4.5),) * 2)
    return im


def make_back_photo(force=False):
    if not force and PHOTO_OUT.exists() and PHOTO_OUT.stat().st_mtime >= max(PHOTO_SRC.stat().st_mtime, Path(__file__).stat().st_mtime):
        return
    compose_photo(PHOTO_SRC, PHOTO_CROP, PHOTO_OUT, flip=PHOTO_FLIP)
    print(f"composed {PHOTO_OUT.name} from {PHOTO_SRC.name}")


def make_qrs():
    for name, (url, level, border) in QRS.items():
        qr = qrcode.QRCode(error_correction=level, border=border, box_size=10)
        qr.add_data(url)
        qr.make(fit=True)
        img = qr.make_image(image_factory=qrcode.image.svg.SvgPathImage)
        img.save(str(SRC / name))
    # The hanger's code as a plain PNG too, for sharing with the team: same
    # URL and attribution as the printed one, black on white, quiet zone kept.
    qr = qrcode.QRCode(error_correction=qrcode.constants.ERROR_CORRECT_H, border=4, box_size=24)
    qr.add_data(HANGER)
    qr.make(fit=True)
    qr.make_image(fill_color="black", back_color="white").save(str(OUT / "qr-doorhanger.png"))


PDFX_FILTER = SRC / "pdfx3.qfilter"
PDFX_SRC = SRC / "pdfx3.swift"
PDFX_BIN = SRC / "_pdfx3"
BLEED_PT = 9  # 0.125 in


def pdfx_tool():
    """The PDF/X-3 converter, compiled from pdfx3.swift once. None if it cannot be."""
    if PDFX_BIN.exists() and PDFX_BIN.stat().st_mtime >= PDFX_SRC.stat().st_mtime:
        return PDFX_BIN
    r = subprocess.run(["xcrun", "swiftc", "-O", "-o", str(PDFX_BIN), str(PDFX_SRC), "-framework", "Quartz"],
                       capture_output=True, text=True)
    if r.returncode != 0:
        print("pdfx3: not compiled (" + (r.stderr.strip().splitlines() or ["?"])[-1] + "), print PDFs stay RGB")
        return None
    return PDFX_BIN


def print_pdf(rgb, out):
    """Write the file for the printer from Chrome's RGB PDF. Returns what it is."""
    tool = pdfx_tool()
    if tool is not None:
        r = subprocess.run([str(tool), str(PDFX_FILTER), str(rgb), str(out), str(BLEED_PT)], capture_output=True, text=True)
        if r.returncode == 0 and out.exists():
            return "PDF/X-3 CMYK"
        print("pdfx3 failed: " + (r.stderr.strip().splitlines() or ["?"])[-1])
    shutil.copyfile(rgb, out)
    return "RGB (not converted)"


FONTS = [
    ("Archivo", "archivo.woff2", "100 900", "62% 125%"),
    ("Inter", "inter.woff2", "100 900", None),
    ("JetBrains Mono", "jetbrains-mono.woff2", "400 800", None),
]


def make_fonts_css():
    """Embed the fonts. Linked by file, Chrome captured the page before they
    loaded and printed the headline in a fallback face."""
    import base64
    rules = []
    for family, file, weight, stretch in FONTS:
        data = base64.b64encode((SRC / "fonts" / file).read_bytes()).decode()
        rules.append(
            f'@font-face {{ font-family: "{family}"; font-weight: {weight};'
            + (f" font-stretch: {stretch};" if stretch else "")
            + f' font-display: block; src: url(data:font/woff2;base64,{data}) format("woff2"); }}'
        )
    (SRC / "_fonts.css").write_text("\n".join(rules) + "\n")


def render(page, mode, out, *size):
    """Chrome via render.mjs, which waits for the fonts before capturing."""
    subprocess.run(["node", str(SRC / "render.mjs"), str(page), mode, str(out), *map(str, size)], check=True)


def source_of(name):
    """The html a piece is rendered from (its own, or the piece it is a size of)."""
    spec = PIECES[name]
    return SRC / f"{spec[4] if len(spec) > 4 else name}.html"


def build(name):
    w, h, sides, scale, *variant = PIECES[name]
    html = source_of(name).read_text()
    if variant:
        html = html.replace("<html lang=\"en\">", f"<html lang=\"en\" class=\"{variant[1]}\">", 1)
        html = re.sub(r"@page \{ size: [^;]+;", f"@page {{ size: {w}in {h}in;", html, count=1)
    # Rendered from a sibling file so relative paths (fonts, logos, QR) hold.
    page = SRC / f"_{name}.html"
    page.write_text(html)
    rgb = SRC / f"_{name}-rgb.pdf"
    render(page, "pdf", rgb)
    kind = print_pdf(rgb, OUT / f"{name}.pdf")
    rgb.unlink()
    # Proof: the same page with trim, safe area and die cut switched on.
    proof = SRC / f"_{name}-proof.html"
    proof.write_text(html.replace("<body>", '<body class="proof">', 1))
    render(proof, "pdf", OUT / f"{name}-proof.pdf")

    # Preview: sides sit in a row on screen (see _print.css), then get cut apart.
    gap, pad = 0.25, 0.25
    css_w = round((pad * 2 + w * len(sides) + gap * (len(sides) - 1)) * 96)
    css_h = round((pad * 2 + h) * 96)
    shot = SRC / f"_{name}-shot.png"
    render(page, "png", shot, css_w, css_h, scale)
    img = Image.open(shot)
    k = img.width / css_w
    for i, side in enumerate(sides):
        x = (pad + i * (w + gap)) * 96 * k
        y = pad * 96 * k
        img.crop((round(x), round(y), round(x + w * 96 * k), round(y + h * 96 * k))).save(
            OUT / f"{name}-{side}.png")
    shot.unlink()
    proof.unlink()
    page.unlink()
    print(f"built {name}: {name}.pdf ({kind}), {name}-proof.pdf, " + ", ".join(f"{name}-{s}.png" for s in sides))


if __name__ == "__main__":
    make_qrs()
    make_back_photo()
    make_fonts_css()
    for n in (sys.argv[1:] or PIECES):
        if n in PIECES and source_of(n).exists():
            build(n)
        else:
            print(f"skip {n}: no html for it yet")

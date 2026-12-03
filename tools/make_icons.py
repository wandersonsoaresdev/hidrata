import math
import os
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
from PIL import Image, ImageDraw, ImageFont, ImageChops

def gradient(size, top, bottom):
    w, h = size
    img = Image.new("RGB", size, top)
    d = ImageDraw.Draw(img)
    for y in range(h):
        t = y / (h - 1)
        c = tuple(int(top[i] + (bottom[i] - top[i]) * t) for i in range(3))
        d.line([(0, y), (w, y)], fill=c)
    return img

def drop_mask(S, cx, cy, R):
    m = Image.new("L", (S, S), 0)
    pts = []
    for i in range(721):
        t = 2 * math.pi * i / 720
        x = cx + R * 0.95 * math.sin(t) * math.sin(t / 2) ** 1.1
        y = cy - R * math.cos(t)
        pts.append((x, y))
    ImageDraw.Draw(m).polygon(pts, fill=255)
    return m

def icon(S=1024, scale=1.0, bg=True):
    big = S * 2
    base = gradient((big, big), (38, 198, 218), (21, 101, 192)) if bg else Image.new("RGBA", (big, big), (0, 0, 0, 0))
    base = base.convert("RGBA")
    R = int(big * 0.33 * scale)
    cx, cy = big // 2, int(big * 0.53)
    dm = drop_mask(big, cx, cy, R)
    white = Image.new("RGBA", (big, big), (255, 255, 255, 255))
    base.paste(white, (0, 0), dm)
    # wave inside drop
    wave = Image.new("L", (big, big), 0)
    wd = ImageDraw.Draw(wave)
    level = cy + R * 0.05
    pts = [(0, big)]
    for x in range(0, big + 1, 4):
        pts.append((x, level + math.sin(x / big * 2 * math.pi * 2.2) * R * 0.07))
    pts.append((big, big))
    wd.polygon(pts, fill=255)
    wmask = ImageChops.multiply(wave, dm)
    wcol = gradient((big, big), (79, 195, 247), (30, 136, 229)).convert("RGBA")
    base.paste(wcol, (0, 0), wmask)
    # highlight
    hl = Image.new("L", (big, big), 0)
    ImageDraw.Draw(hl).ellipse([cx - R * 0.45, cy - R * 0.35, cx - R * 0.25, cy - R * 0.05], fill=200)
    base.paste(Image.new("RGBA", (big, big), (255, 255, 255, 255)), (0, 0), ImageChops.multiply(hl, ImageChops.invert(wmask)))
    return base.resize((S, S), Image.LANCZOS)

master = icon(1024)
for name, s in [("apple-touch-icon.png", 180), ("icon-192.png", 192), ("icon-512.png", 512)]:
    master.resize((s, s), Image.LANCZOS).convert("RGB").save(f"icons/{name}")
icon(1024, scale=0.78).resize((512, 512), Image.LANCZOS).convert("RGB").save("icons/maskable-512.png")
master.resize((64, 64), Image.LANCZOS).save("icons/favicon.png")

# splash iPhone 12 Pro Max
W, H = 1284, 2778
sp = gradient((W, H), (7, 17, 31), (11, 33, 64)).convert("RGBA")
ic = icon(1024, bg=True).resize((300, 300), Image.LANCZOS)
rm = Image.new("L", (300, 300), 0)
ImageDraw.Draw(rm).rounded_rectangle([0, 0, 299, 299], radius=68, fill=255)
sp.paste(ic, ((W - 300) // 2, H // 2 - 260), rm)
try:
    f = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 96)
    d = ImageDraw.Draw(sp)
    tw = d.textlength("Hidrata", font=f)
    d.text(((W - tw) / 2, H // 2 + 90), "Hidrata", font=f, fill=(234, 242, 255))
except Exception as e:
    print("font", e)
sp.convert("RGB").save("icons/splash-1284x2778.png")
print("ok")

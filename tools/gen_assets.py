"""
추리게임: 향수 — 기본 비주얼 에셋 생성기 (외부 이미지 없이 직접 그림)
실행: python tools/gen_assets.py   (Pillow 필요: pip install pillow)
출력: client/public/assets/*.png
"""
import random
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

OUT = Path(__file__).resolve().parent.parent / "client" / "public" / "assets"
OUT.mkdir(parents=True, exist_ok=True)
rnd = random.Random(7)


def clamp(v):
    return max(0, min(255, int(v)))


def shade(c, d):
    return tuple(clamp(x + d) for x in c[:3]) + ((c[3],) if len(c) == 4 else ())


def noise(img, amount, seed=1):
    r = random.Random(seed)
    px = img.load()
    w, h = img.size
    for y in range(h):
        for x in range(w):
            p = px[x, y]
            d = r.randint(-amount, amount)
            px[x, y] = (clamp(p[0] + d), clamp(p[1] + d), clamp(p[2] + d), p[3])
    return img


# ───────────────────────── 바닥·벽 텍스처 (64x64, 이음매 없음) ─────────────────────────
S = 64


def tex_wood(base, name):
    im = Image.new("RGBA", (S, S), base + (255,))
    d = ImageDraw.Draw(im)
    for i, y in enumerate(range(0, S, 16)):
        tone = shade(base, (-10, 6, -4, 10)[i % 4])
        d.rectangle([0, y, S, y + 15], fill=tone + (255,))
        d.line([0, y + 15, S, y + 15], fill=shade(base, -45) + (255,))
        off = (i * 23) % S
        d.line([off, y, off, y + 15], fill=shade(base, -40) + (255,))
        for _ in range(3):
            gx = rnd.randint(0, S - 12)
            d.line([gx, y + rnd.randint(3, 12), gx + rnd.randint(6, 14), y + rnd.randint(3, 12)], fill=shade(tone, -14) + (255,))
    noise(im, 6, 2).save(OUT / f"{name}.png")


def tex_carpet(base, name):
    im = Image.new("RGBA", (S, S), base + (255,))
    noise(im, 9, hash(name) % 97)
    d = ImageDraw.Draw(im)
    for y in range(0, S, 8):
        for x in range(0, S, 8):
            if (x // 8 + y // 8) % 2 == 0:
                d.point([x + 4, y + 4], fill=shade(base, 18) + (255,))
    im.save(OUT / f"{name}.png")


def tex_tile(base, grout, name, cell=32):
    im = Image.new("RGBA", (S, S), grout + (255,))
    d = ImageDraw.Draw(im)
    for y in range(0, S, cell):
        for x in range(0, S, cell):
            tone = shade(base, rnd.randint(-8, 8))
            d.rectangle([x + 1, y + 1, x + cell - 2, y + cell - 2], fill=tone + (255,))
            d.line([x + 2, y + 2, x + cell - 4, y + 2], fill=shade(tone, 14) + (255,))
    noise(im, 4, 3).save(OUT / f"{name}.png")


def tex_noise(base, amount, name, specks=None):
    im = Image.new("RGBA", (S, S), base + (255,))
    noise(im, amount, hash(name) % 101)
    if specks:
        d = ImageDraw.Draw(im)
        for _ in range(specks[1]):
            x, y = rnd.randint(0, S - 1), rnd.randint(0, S - 1)
            d.point([x, y], fill=specks[0] + (255,))
    im.save(OUT / f"{name}.png")


def tex_grass(name):
    base = (52, 92, 48)
    im = Image.new("RGBA", (S, S), base + (255,))
    noise(im, 10, 5)
    d = ImageDraw.Draw(im)
    for _ in range(90):
        x, y = rnd.randint(0, S - 1), rnd.randint(0, S - 1)
        c = shade(base, rnd.randint(10, 35))
        d.line([x, y, x + rnd.randint(-1, 1), y - 3], fill=c + (255,))
    im.save(OUT / f"{name}.png")


def tex_cobble(name):
    base = (120, 116, 108)
    im = Image.new("RGBA", (S, S), shade(base, -50) + (255,))
    d = ImageDraw.Draw(im)
    for row, y in enumerate(range(0, S, 16)):
        off = 8 if row % 2 else 0
        for x in range(-16, S + 16, 16):
            tone = shade(base, rnd.randint(-14, 14))
            d.rounded_rectangle([x + off + 1, y + 1, x + off + 14, y + 14], 4, fill=tone + (255,))
    noise(im, 5, 9).save(OUT / f"{name}.png")


def tex_wall(name):
    base = (54, 58, 70)
    im = Image.new("RGBA", (S, S), base + (255,))
    d = ImageDraw.Draw(im)
    for row, y in enumerate(range(0, S, 16)):
        off = 16 if row % 2 else 0
        for x in range(-32, S + 32, 32):
            tone = shade(base, rnd.randint(-8, 8))
            d.rectangle([x + off + 1, y + 1, x + off + 30, y + 14], fill=tone + (255,))
            d.line([x + off + 1, y + 1, x + off + 30, y + 1], fill=shade(tone, 22) + (255,))
    noise(im, 5, 11).save(OUT / f"{name}.png")


def tex_door(name):
    base = (138, 86, 44)
    im = Image.new("RGBA", (S, S), base + (255,))
    d = ImageDraw.Draw(im)
    for x in range(0, S, 8):
        d.line([x, 0, x, S], fill=shade(base, -30) + (255,))
        d.line([x + 1, 0, x + 1, S], fill=shade(base, 15) + (255,))
    noise(im, 6, 13).save(OUT / f"{name}.png")


tex_wood((128, 88, 56), "floor_wood")
tex_wood((96, 66, 46), "floor_wood_dark")
tex_carpet((58, 64, 104), "floor_carpet_blue")
tex_carpet((104, 52, 58), "floor_carpet_red")
tex_carpet((56, 92, 74), "floor_carpet_green")
tex_carpet((86, 64, 110), "floor_carpet_purple")
tex_tile((206, 212, 218), (150, 156, 164), "floor_tile")
tex_tile((188, 222, 216), (128, 160, 156), "floor_tile_mint", 16)
tex_tile((170, 160, 146), (120, 112, 100), "floor_lobby")
tex_tile((92, 98, 112), (64, 68, 80), "floor_hall")
tex_noise((112, 112, 110), 10, "floor_concrete", ((80, 80, 78), 40))
tex_noise((50, 52, 56), 9, "floor_asphalt", ((90, 90, 92), 25))
tex_grass("floor_grass")
tex_cobble("floor_cobble")
tex_wall("wall")
tex_door("door")

# ───────────────────────── 캐릭터 (32x32, 4방향 x 3프레임) ─────────────────────────
# base: 피부·머리·신발·윤곽(색 고정) / cloth: 옷(흰색 계열 → 플레이어 색으로 tint)
F = 32
DIRS = ["down", "left", "right", "up"]
SKIN = (240, 200, 166, 255)
HAIR = (52, 38, 30, 255)
SHOE = (40, 40, 48, 255)
LINE = (20, 20, 26, 255)
CLOTH = (240, 240, 240, 255)
CLOTH_D = (190, 190, 196, 255)
PANTS = (150, 150, 158, 255)


def draw_char(dbase, dcloth, ox, oy, direction, frame):
    step = (0, -2, 2)[frame]
    # 그림자
    dbase.ellipse([ox + 9, oy + 27, ox + 23, oy + 31], fill=(0, 0, 0, 90))
    # 다리
    lx, rx = ox + 12, ox + 17
    if direction in ("left", "right"):
        dcloth.rectangle([ox + 13 + step, oy + 21, ox + 16 + step, oy + 27], fill=PANTS)
        dcloth.rectangle([ox + 15 - step, oy + 21, ox + 18 - step, oy + 27], fill=PANTS)
        dbase.rectangle([ox + 13 + step, oy + 27, ox + 17 + step, oy + 28], fill=SHOE)
        dbase.rectangle([ox + 15 - step, oy + 27, ox + 19 - step, oy + 28], fill=SHOE)
    else:
        dcloth.rectangle([lx, oy + 21, lx + 3, oy + 27 + min(step, 0)], fill=PANTS)
        dcloth.rectangle([rx, oy + 21, rx + 3, oy + 27 - max(step, 0)], fill=PANTS)
        dbase.rectangle([lx, oy + 27 + min(step, 0), lx + 3, oy + 28 + min(step, 0)], fill=SHOE)
        dbase.rectangle([rx, oy + 27 - max(step, 0), rx + 3, oy + 28 - max(step, 0)], fill=SHOE)
    # 몸통
    dcloth.rounded_rectangle([ox + 10, oy + 13, ox + 21, oy + 22], 3, fill=CLOTH, outline=LINE)
    dcloth.line([ox + 11, oy + 21, ox + 20, oy + 21], fill=CLOTH_D)
    # 팔
    swing = (0, 1, -1)[frame]
    if direction in ("down", "up"):
        dcloth.rectangle([ox + 8, oy + 14 + swing, ox + 10, oy + 20 + swing], fill=CLOTH_D)
        dcloth.rectangle([ox + 21, oy + 14 - swing, ox + 23, oy + 20 - swing], fill=CLOTH_D)
        dbase.rectangle([ox + 8, oy + 20 + swing, ox + 10, oy + 21 + swing], fill=SKIN)
        dbase.rectangle([ox + 21, oy + 20 - swing, ox + 23, oy + 21 - swing], fill=SKIN)
    else:
        ax = ox + 14 + (2 if direction == "right" else -1) + swing
        dcloth.rectangle([ax, oy + 14, ax + 3, oy + 20], fill=CLOTH_D)
        dbase.rectangle([ax, oy + 20, ax + 3, oy + 21], fill=SKIN)
    # 머리
    dbase.ellipse([ox + 8, oy + 1, ox + 23, oy + 15], fill=SKIN, outline=LINE)
    if direction == "up":
        dbase.ellipse([ox + 8, oy + 1, ox + 23, oy + 14], fill=HAIR, outline=LINE)
    elif direction == "down":
        dbase.chord([ox + 8, oy + 1, ox + 23, oy + 12], 180, 360, fill=HAIR)
        dbase.rectangle([ox + 8, oy + 5, ox + 10, oy + 9], fill=HAIR)
        dbase.rectangle([ox + 21, oy + 5, ox + 23, oy + 9], fill=HAIR)
        dbase.rectangle([ox + 12, oy + 8, ox + 13, oy + 10], fill=LINE)
        dbase.rectangle([ox + 18, oy + 8, ox + 19, oy + 10], fill=LINE)
    else:
        dbase.chord([ox + 8, oy + 1, ox + 23, oy + 12], 180, 360, fill=HAIR)
        back = ox + 17 if direction == "left" else ox + 8
        dbase.rectangle([back, oy + 4, back + 6, oy + 10], fill=HAIR)
        ex = ox + 11 if direction == "left" else ox + 19
        dbase.rectangle([ex, oy + 8, ex + 1, oy + 10], fill=LINE)


base = Image.new("RGBA", (F * 3, F * 4), (0, 0, 0, 0))
cloth = Image.new("RGBA", (F * 3, F * 4), (0, 0, 0, 0))
db, dc = ImageDraw.Draw(base), ImageDraw.Draw(cloth)
for row, direction in enumerate(DIRS):
    for frame in range(3):
        draw_char(db, dc, frame * F, row * F, direction, frame)
base.save(OUT / "char_base.png")
cloth.save(OUT / "char_cloth.png")

# 시체: 아래 방향 서있는 프레임을 눕히고 어둡게 (base/cloth 분리 유지)
for name, src in (("corpse_base", base), ("corpse_cloth", cloth)):
    frame = src.crop((0, 0, F, F)).rotate(90, expand=True)
    px = frame.load()
    for y in range(F):
        for x in range(F):
            r, g, b, a = px[x, y]
            if a:
                px[x, y] = (int(r * 0.7), int(g * 0.7), int(b * 0.75), a)
    frame.save(OUT / f"{name}.png")

# ───────────────────────── 소품 ─────────────────────────


def sprite(w, h, fn, name):
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    fn(ImageDraw.Draw(im), w, h)
    im.save(OUT / f"{name}.png")


def p_cabinet(d, w, h):
    d.rectangle([3, 4, w - 4, h - 3], fill=(120, 84, 52, 255), outline=LINE)
    d.line([w // 2, 6, w // 2, h - 5], fill=(70, 48, 30, 255))
    d.rectangle([w // 2 - 4, h // 2 - 1, w // 2 - 2, h // 2 + 1], fill=(230, 200, 90, 255))
    d.rectangle([w // 2 + 2, h // 2 - 1, w // 2 + 4, h // 2 + 1], fill=(230, 200, 90, 255))
    d.line([4, 5, w - 5, 5], fill=(160, 120, 80, 255))


def p_cabinet_empty(d, w, h):
    d.rectangle([3, 4, w - 4, h - 3], fill=(70, 66, 64, 255), outline=LINE)
    d.line([w // 2, 6, w // 2, h - 5], fill=(40, 40, 40, 255))


def p_trash(d, w, h):
    d.rounded_rectangle([7, 8, w - 8, h - 3], 3, fill=(46, 140, 96, 255), outline=LINE)
    d.rectangle([5, 5, w - 6, 9], fill=(30, 110, 74, 255), outline=LINE)
    for x in range(11, w - 10, 4):
        d.line([x, 12, x, h - 6], fill=(30, 100, 68, 255))


def p_washer(d, w, h):
    d.rounded_rectangle([3, 3, w - 4, h - 3], 4, fill=(226, 232, 240, 255), outline=LINE)
    d.ellipse([9, 11, w - 10, h - 6], fill=(70, 110, 160, 255), outline=(40, 50, 70, 255), width=2)
    d.rectangle([7, 5, 14, 8], fill=(120, 130, 140, 255))


def p_fuse(d, w, h):
    d.rectangle([4, 2, w - 5, h - 3], fill=(90, 96, 104, 255), outline=LINE)
    d.polygon([(w // 2 + 2, 7), (w // 2 - 4, h // 2 + 1), (w // 2 + 1, h // 2 + 1), (w // 2 - 2, h - 7), (w // 2 + 5, h // 2 - 2), (w // 2, h // 2 - 2)], fill=(250, 204, 21, 255))


def p_breaker(d, w, h):
    d.rectangle([4, 2, w - 5, h - 3], fill=(150, 156, 166, 255), outline=LINE)
    for i in range(3):
        x = 8 + i * 6
        d.rectangle([x, 9, x + 3, h - 9], fill=(40, 44, 50, 255))
        d.rectangle([x, 9, x + 3, 13], fill=(248, 113, 113, 255))


def p_table(d, w, h):
    d.rounded_rectangle([2, 4, w - 3, h - 3], 5, fill=(110, 72, 46, 255), outline=LINE)
    d.rounded_rectangle([5, 7, w - 6, h - 6], 4, fill=(56, 96, 64, 255))
    d.rectangle([w // 2 - 7, h // 2 - 5, w // 2 + 7, h // 2 + 5], fill=(240, 232, 210, 255), outline=(120, 110, 90, 255))
    d.line([w // 2 - 4, h // 2 - 2, w // 2 + 4, h // 2 - 2], fill=(90, 80, 70, 255))
    d.line([w // 2 - 4, h // 2 + 1, w // 2 + 2, h // 2 + 1], fill=(90, 80, 70, 255))


def p_elevator(d, w, h):
    d.rectangle([2, 2, w - 3, h - 3], fill=(150, 160, 176, 255), outline=LINE)
    d.rectangle([6, 8, w // 2 - 1, h - 5], fill=(190, 200, 214, 255), outline=(90, 96, 110, 255))
    d.rectangle([w // 2 + 1, 8, w - 7, h - 5], fill=(190, 200, 214, 255), outline=(90, 96, 110, 255))
    d.polygon([(w // 2, 3), (w // 2 - 3, 6), (w // 2 + 3, 6)], fill=(129, 140, 248, 255))


def p_stairs(d, w, h):
    d.rectangle([2, 2, w - 3, h - 3], fill=(120, 110, 96, 255), outline=LINE)
    for i, y in enumerate(range(6, h - 4, 6)):
        d.rectangle([5, y, w - 6, y + 4], fill=shade((176, 164, 140), -i * 8) + (255,))
    d.rectangle([w - 10, 4, w - 6, h - 5], fill=(250, 190, 40, 255))


def p_gate(d, w, h):
    d.rectangle([2, 8, w - 3, h - 3], fill=(60, 120, 90, 255), outline=LINE)
    d.rectangle([6, 12, w // 2 - 2, h - 6], fill=(140, 200, 220, 200))
    d.rectangle([w // 2 + 2, 12, w - 7, h - 6], fill=(140, 200, 220, 200))
    d.rectangle([4, 2, w - 5, 8], fill=(52, 211, 153, 255), outline=LINE)


def p_bomb(color):
    def fn(d, w, h):
        d.ellipse([2, 4, w - 3, h - 2], fill=(30, 30, 34, 255), outline=LINE)
        d.line([w // 2, 4, w // 2 + 3, 1], fill=(200, 160, 90, 255), width=2)
        d.rectangle([w // 2 - 2, h // 2, w // 2 + 2, h // 2 + 2], fill=color)
    return fn


sprite(32, 32, p_cabinet, "prop_cabinet")
sprite(32, 32, p_cabinet_empty, "prop_cabinet_empty")
sprite(32, 32, p_trash, "prop_trash")
sprite(36, 36, p_washer, "prop_washer")
sprite(30, 36, p_fuse, "prop_fuse")
sprite(30, 36, p_breaker, "prop_breaker")
sprite(56, 40, p_table, "prop_table")
sprite(44, 44, p_elevator, "prop_elevator")
sprite(40, 40, p_stairs, "prop_stairs")
sprite(44, 40, p_gate, "prop_gate")
sprite(16, 16, p_bomb((249, 115, 22, 255)), "prop_timebomb")
sprite(18, 18, p_bomb((239, 68, 68, 255)), "prop_remotebomb")

# 피웅덩이: 불규칙한 얼룩 (지름 96 = 반경 48px 판정과 일치)
blood = Image.new("RGBA", (96, 96), (0, 0, 0, 0))
d = ImageDraw.Draw(blood)
for _ in range(16):
    r = rnd.randint(14, 30)
    cx, cy = 48 + rnd.randint(-18, 18), 48 + rnd.randint(-18, 18)
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(120, 10, 16, 255))
d.ellipse([4, 4, 92, 92], outline=(0, 0, 0, 0))
blood = blood.filter(ImageFilter.GaussianBlur(1.2))
mask = Image.new("L", (96, 96), 0)
ImageDraw.Draw(mask).ellipse([0, 0, 95, 95], fill=255)
blood.putalpha(Image.composite(blood.getchannel("A"), Image.new("L", (96, 96), 0), mask).point(lambda a: int(a * 0.85)))
blood.save(OUT / "blood.png")

print("assets ->", OUT, len(list(OUT.glob("*.png"))), "files")


# ───────────────────────── 향수·사죄 맵 바닥 (맨 끝에 둬서 기존 그림의 난수 순서를 바꾸지 않는다) ─────────────────────────
rnd = random.Random(23)


def tex_water(name):
    base = (30, 78, 120)
    im = Image.new("RGBA", (S, S), base + (255,))
    noise(im, 6, 17)
    d = ImageDraw.Draw(im)
    for row, y in enumerate(range(4, S, 12)):
        off = (row * 11) % 16
        for x in range(-16 + off, S, 16):
            d.arc([x, y, x + 12, y + 6], 200, 340, fill=(120, 176, 214, 255), width=1)
    im.save(OUT / f"{name}.png")


def tex_deck(name):
    base = (122, 92, 62)
    im = Image.new("RGBA", (S, S), base + (255,))
    d = ImageDraw.Draw(im)
    for i, x in enumerate(range(0, S, 12)):
        tone = shade(base, (-8, 6, -2, 10, -12)[i % 5])
        d.rectangle([x, 0, x + 11, S], fill=tone + (255,))
        d.line([x + 11, 0, x + 11, S], fill=shade(base, -50) + (255,))
        for y in (rnd.randint(4, 28), rnd.randint(36, 60)):
            d.point([x + 3, y], fill=shade(base, -60) + (255,))
            d.point([x + 8, y], fill=shade(base, -60) + (255,))
    noise(im, 5, 19).save(OUT / f"{name}.png")


def tex_track(name):
    base = (150, 84, 62)
    im = Image.new("RGBA", (S, S), base + (255,))
    noise(im, 12, 29)
    d = ImageDraw.Draw(im)
    for _ in range(60):
        x, y = rnd.randint(0, S - 1), rnd.randint(0, S - 1)
        d.point([x, y], fill=shade(base, rnd.choice((-30, 25))) + (255,))
    im.save(OUT / f"{name}.png")


tex_noise((206, 184, 136), 9, "floor_sand", ((172, 150, 104), 60))
tex_water("floor_water")
tex_deck("floor_deck")
tex_tile((172, 178, 160), (140, 146, 128), "floor_linoleum", 64)
tex_track("floor_track")

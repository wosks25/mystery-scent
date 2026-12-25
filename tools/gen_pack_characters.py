"""
호러 팩 캐릭터로 게임 캐릭터를 만든다. 남자 = Andreas, 여자 = Lisa (같은 제작자 ManicPixelDreamGirl).
원본: art_src/Andreas.zip, art_src/Lisa.zip (재배포 금지, 저장소에 올리지 않음)
실행: python tools/gen_pack_characters.py
출력 (client/public/assets):
  char_m_base/cloth.png, char_f_base/cloth.png : 16x32 칸, 가로 7프레임 x 세로 4방향(아래·왼쪽·오른쪽·위)
  corpse_m_base/cloth.png, corpse_f_base/cloth.png : 32x16 (누운 모습)
cloth = 옷(Andreas 파란 재킷, Lisa 초록 원피스)을 밝은 회색으로 바꾼 층 → 게임에서 플레이어 색으로 물들인다.
"""
import io
import zipfile
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "art_src" / "Andreas.zip"
SRC_F = ROOT / "art_src" / "Lisa.zip"
_src = SRC
OUT = ROOT / "client" / "public" / "assets"
FW, FH, COLS = 16, 32, 7

HAIR = {(65, 47, 42), (51, 39, 37), (85, 63, 52)}
HAIR_F = {(65, 47, 42): (52, 30, 30), (51, 39, 37): (38, 22, 24), (85, 63, 52): (78, 46, 42)}
SKIN = {(226, 170, 156), (228, 190, 171), (210, 135, 131)}
PANTS = {(16, 11, 18), (41, 31, 40), (26, 20, 28)}
HAIR_MID, HAIR_DARK, HAIR_HI = (52, 30, 30), (38, 22, 24), (78, 46, 42)
EYE_SHUT = (60, 36, 34)


def load(name):
    with zipfile.ZipFile(_src) as z:
        path = next(n for n in z.namelist() if n.lower().endswith(name.lower()))
        return Image.open(io.BytesIO(z.read(path))).convert("RGBA")


def frames(name, count):
    im = load(name)
    return [im.crop((i * FW, 0, (i + 1) * FW, FH)) for i in range(count)]


def is_blue(p):
    r, g, b, a = p
    return a > 0 and b > 40 and b > r * 1.5 and b > g * 1.4


def is_green(p):
    r, g, b, a = p
    return a > 0 and g > r + 12 and g > b + 4


def split(frame, skirt_mask=None, cloth_test=None):
    """옷(재킷·원피스) → 회색 cloth 층, 나머지 → base 층"""
    test = cloth_test or is_blue
    base = frame.copy()
    cloth = Image.new("RGBA", frame.size, (0, 0, 0, 0))
    bp, cp = base.load(), cloth.load()
    for y in range(frame.height):
        for x in range(frame.width):
            p = bp[x, y]
            if test(p):
                # 어두운 옷일수록 어두운 회색 → 물들였을 때 명암이 살아 있게
                lum = (p[0] * 0.3 + p[1] * 0.9 + p[2] * 0.3) / 165 if test is is_green else (p[0] * 0.3 + p[1] * 0.3 + p[2] * 0.9) / 115
                v = int(150 + min(1, lum) * 105)
                cp[x, y] = (v, v, v, 255)
                bp[x, y] = (0, 0, 0, 0)
            elif skirt_mask and (x, y) in skirt_mask:
                cp[x, y] = skirt_mask[(x, y)]
                bp[x, y] = (0, 0, 0, 0)
    return base, cloth


def feminize(frame, direction):
    """긴 머리 + 치마. 치마 픽셀은 따로 돌려준다(옷 층에 넣음)."""
    f = frame.copy()
    px = f.load()
    W, H = f.size
    # 머리색을 조금 더 어둡고 붉게 (남자와 구분)
    for y in range(H):
        for x in range(W):
            p = px[x, y]
            if p[:3] in HAIR_F:
                px[x, y] = HAIR_F[p[:3]] + (255,)
    hair_rows = [y for y in range(14) if any(px[x, y][:3] in HAIR_F.values() for x in range(W))]
    if not hair_rows:
        return f, {}
    cols = [x for x in range(W) if any(px[x, y][:3] in HAIR_F.values() for y in hair_rows)]
    left, right = min(cols), max(cols)
    def put(x, y, c):
        if 0 <= x < W and 0 <= y < H and px[x, y][3] > 0 or (0 <= x < W and 0 <= y < H and c is not None and y < 20):
            px[x, y] = c + (255,)
    if direction == "up":
        # 뒤에서: 등을 덮는 긴 머리
        for y in range(10, 19):
            inset = 1 if y > 15 else 0
            for x in range(left + inset, right + 1 - inset):
                px[x, y] = (HAIR_DARK if (x - left) % 3 == 2 else HAIR_HI if (x - left) % 3 == 0 and y < 13 else HAIR_MID) + (255,)
    elif direction == "down":
        # 앞에서: 얼굴 양옆으로 어깨까지 내려오는 머리
        for y in range(6, 18):
            for x in (left, left + 1, right - 1, right):
                if y > 13 and x in (left + 1, right - 1):
                    continue
                px[x, y] = (HAIR_DARK if y > 14 else HAIR_MID) + (255,)
    else:
        # 옆모습: 뒤통수 쪽으로 늘어진 머리
        back = range(right - 2, right + 1) if direction == "left" else range(left, left + 3)
        for y in range(6, 18):
            for x in back:
                if y > 14 and x == (right - 2 if direction == "left" else left + 2):
                    continue
                px[x, y] = (HAIR_DARK if y > 14 else HAIR_MID) + (255,)
    # 치마: 바지 윗부분을 치마로, 아랫부분은 검은 스타킹으로 둔다
    pants_rows = [y for y in range(H) if any(px[x, y][:3] in PANTS for x in range(W))]
    skirt = {}
    if pants_rows:
        top = min(pants_rows)
        for i, y in enumerate(range(top - 1, top + 4)):
            xs = [x for x in range(W) if px[x, y][3] > 0]
            if not xs:
                continue
            spread = 1 if i >= 2 else 0
            for x in range(min(xs) - spread, max(xs) + 1 + spread):
                if 0 <= x < W:
                    shade = 175 if i < 4 else 150
                    if (x + i) % 3 == 0:
                        shade -= 18
                    skirt[(x, y)] = (shade, shade, shade, 255)
                    px[x, y] = (shade, shade, shade, 255)
    return f, skirt


def build(female):
    global _src
    _src = SRC_F if female else SRC
    test = is_green if female else is_blue
    if female:
        rows = [
            ("down", frames("Blonde Girl_greenDress_WalkingDownAnimation.png", 6)),
            ("left", frames("Blonde girl side left walk.png", 7)),
            ("right", frames("Blonde girl side right walk.png", 7)),
            ("up", frames("Blonde Girl back walk.png", 6)),
        ]
    else:
        rows = [
            ("down", frames("andreas walk down.png", 7)),
            ("left", frames("andreas left walk.png", 7)),
            ("right", frames("andreas right side walk.png", 7)),
            ("up", frames("Andreas walk back.png", 6)),
        ]
    base_sheet = Image.new("RGBA", (FW * COLS, FH * 4), (0, 0, 0, 0))
    cloth_sheet = base_sheet.copy()
    for r, (d, fs) in enumerate(rows):
        fs = fs + fs[: COLS - len(fs)]
        for c, fr in enumerate(fs):
            b, cl = split(fr, None, test)
            base_sheet.alpha_composite(b, (c * FW, r * FH))
            cloth_sheet.alpha_composite(cl, (c * FW, r * FH))
    tag = "f" if female else "m"
    base_sheet.save(OUT / f"char_{tag}_base.png")
    cloth_sheet.save(OUT / f"char_{tag}_cloth.png")
    # 시체: 정면 서 있는 그림을 눕히고(머리 왼쪽) 눈을 감긴다 (팩의 죽는 동작은 칸 밖으로 잘려 있다)
    stand = rows[0][1][0].copy()
    sp = stand.load()
    for y in range(4, 12):
        for x in range(16):
            p = sp[x, y]
            if p[3] and (p[:3] == (0, 77, 64) or (p[2] > p[0] + 40 and p[2] > 90 and y < 11)):
                sp[x, y] = EYE_SHUT + (255,)
    b, cl = split(stand, None, test)
    b = b.rotate(90, expand=True)
    cl = cl.rotate(90, expand=True)
    bp = b.load()
    for y in range(b.height):
        for x in range(b.width):
            p = bp[x, y]
            if p[3] and p[:3] in SKIN:
                bp[x, y] = (min(255, int(p[0] * 0.86 + 30)), min(255, int(p[1] * 0.9 + 28)), min(255, int(p[2] * 0.95 + 30)), 255)
    b.save(OUT / f"corpse_{tag}_base.png")
    cl.save(OUT / f"corpse_{tag}_cloth.png")


for female in (False, True):
    build(female)
print("pack characters ->", OUT)

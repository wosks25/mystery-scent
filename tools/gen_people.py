"""
추리게임: 향수 — 도트 사람 그림 생성기 (직접 디자인, 외부 그림 없음)
실행: python tools/gen_people.py
출력 (client/public/assets):
  people_players_base.png / people_players_cloth.png  플레이어 외모 (남 10 + 여 10)
  people_npcs_base.png                                NPC 역할 복장 (옷 색 고정)
  shared/src/people.json 이 아니라 client/src/game/peopleLooks.ts 에 외모 목록을 쓴다.
한 외모 = 세로 4줄(아래·왼쪽·오른쪽·위) x 가로 8칸(0 서기, 1~6 걷기, 7 눈 감은 정면 = 시체용), 칸 16x32.
cloth 층 = 플레이어 색으로 물들이는 옷(밝은 회색). 그 밖은 모두 base 층.
"""
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "client" / "public" / "assets"
TS_OUT = ROOT / "client" / "src" / "game" / "peopleLooks.ts"
W, H, COLS = 16, 32, 8
DIRS = ["down", "left", "right", "up"]
OUTLINE = (28, 20, 26)

# ───────────────────────── 색 ─────────────────────────
SKINS = {
    "light": [(252, 226, 204), (240, 200, 174), (214, 164, 140)],
    "mid": [(240, 202, 166), (222, 172, 134), (190, 136, 104)],
    "tan": [(206, 152, 112), (180, 124, 88), (146, 96, 66)],
}
HAIRS = {
    "black": [(70, 66, 82), (40, 36, 48), (24, 20, 30)],
    "dark": [(102, 70, 56), (70, 46, 38), (46, 30, 26)],
    "brown": [(150, 100, 64), (116, 74, 46), (82, 50, 32)],
    "chestnut": [(176, 92, 64), (138, 64, 44), (98, 42, 30)],
    "blonde": [(250, 222, 132), (226, 184, 86), (182, 134, 54)],
    "auburn": [(206, 96, 74), (168, 62, 50), (120, 40, 36)],
    "gray": [(214, 214, 222), (172, 172, 184), (128, 128, 142)],
    "navy": [(84, 98, 150), (54, 64, 110), (34, 40, 76)],
}
EYES = {"brown": (92, 58, 40), "dark": (40, 32, 40), "green": (48, 120, 80), "blue": (60, 100, 170), "gray": (110, 110, 120)}
TINT = [(246, 246, 248), (222, 222, 228), (172, 172, 184)]  # 물들일 옷


def tone(rgb):
    """한 색 → (밝음, 중간, 어두움)"""
    r, g, b = rgb
    return [(min(255, int(r * 1.15 + 12)), min(255, int(g * 1.15 + 12)), min(255, int(b * 1.15 + 12))), rgb, (int(r * 0.72), int(g * 0.72), int(b * 0.72))]


# ───────────────────────── 캔버스 ─────────────────────────
class Canvas:
    def __init__(self):
        self.px = {}  # (x,y) -> material

    def set(self, x, y, m):
        if 0 <= x < W and 0 <= y < H:
            self.px[(x, y)] = m

    def rect(self, x0, y0, x1, y1, m):
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                self.set(x, y, m)

    def row(self, y, x0, x1, m):
        self.rect(x0, y, x1, y, m)

    def get(self, x, y):
        return self.px.get((x, y))


class Look:
    def __init__(self, key, gender, skin="light", hair="brown", style="short", eyes="brown", outfit="jacket",
                 tint=True, colors=None, acc=(), label=""):
        self.key, self.gender, self.skin, self.hair, self.style = key, gender, skin, hair, style
        self.eyes, self.outfit, self.tint, self.acc, self.label = eyes, outfit, tint, acc, label
        self.colors = colors or {}


# ───────────────────────── 머리 모양 ─────────────────────────
# side: 옆머리가 내려오는 마지막 줄, back: 뒤에서 본 머리 끝 줄, tail: 묶은 머리
STYLES = {
    "short": dict(side=7, back=12, fringe="part", tail=None),
    "spiky": dict(side=7, back=12, fringe="spiky", tail=None),
    "buzz": dict(side=6, back=11, fringe="none", tail=None, thin=True),
    "slick": dict(side=7, back=12, fringe="none", tail=None),
    "messy": dict(side=10, back=13, fringe="full", tail=None),
    "bald": dict(side=8, back=10, fringe="bald", tail=None),
    "curly": dict(side=9, back=12, fringe="curly", tail=None),
    "long": dict(side=18, back=19, fringe="full", tail=None),
    "bob": dict(side=11, back=13, fringe="full", tail=None),
    "pony": dict(side=8, back=12, fringe="part", tail="pony"),
    "twin": dict(side=8, back=12, fringe="full", tail="twin"),
    "bun": dict(side=8, back=12, fringe="part", tail="bun"),
    "pixie": dict(side=9, back=12, fringe="part", tail=None),
    "braid": dict(side=9, back=12, fringe="part", tail="braid"),
    "wavy": dict(side=17, back=18, fringe="part", tail=None),
}


def hair_front(c, s, behind):
    """정면. behind=True 면 몸 뒤로 떨어지는 머리(먼저 그림)"""
    side, fr, tail = s["side"], s["fringe"], s["tail"]
    if behind:
        if side > 12:
            c.rect(3, 11, 12, side, "hair")
        if tail == "twin":
            for y in range(6, 16):
                c.set(1, y, "hair"); c.set(2, y, "hair"); c.set(13, y, "hair"); c.set(14, y, "hair")
        return
    if fr == "bald":
        c.rect(3, 6, 3, 8, "hair"); c.rect(12, 6, 12, 8, "hair")
        return
    top = 2 if s.get("thin") else 1
    c.row(top, 6, 9, "hair")
    c.row(top + 1, 4, 11, "hair")
    c.rect(3, top + 2, 12, 4, "hair")
    if fr == "spiky":
        for x in (5, 8, 11):
            c.set(x, 0, "hair")
        c.row(5, 4, 11, "hair"); c.set(5, 6, "hair"); c.set(8, 6, "hair"); c.set(10, 6, "hair")
    elif fr == "curly":
        for x in (4, 7, 10):
            c.set(x, 0, "hair"); c.set(x + 1, 0, "hair")
        c.row(5, 3, 12, "hair"); c.set(4, 6, "hair"); c.set(7, 6, "hair"); c.set(11, 6, "hair")
    elif fr == "full":
        c.row(5, 3, 12, "hair"); c.row(6, 4, 6, "hair"); c.row(6, 9, 11, "hair")
    elif fr == "part":
        c.row(5, 3, 12, "hair"); c.row(6, 3, 6, "hair"); c.set(12, 6, "hair")
    else:  # none
        c.row(5, 3, 4, "hair"); c.row(5, 11, 12, "hair")
    # 옆머리
    for y in range(5, min(side, 12) + 1):
        c.set(3, y, "hair"); c.set(12, y, "hair")
    if side > 12:
        for y in range(5, side + 1):
            c.set(2, y, "hair"); c.set(13, y, "hair")
        for y in range(11, side + 1):
            c.set(3, y, "hair"); c.set(12, y, "hair")
    elif side >= 10:
        for y in range(6, side + 1):
            c.set(2, y, "hair"); c.set(13, y, "hair")
    if tail == "bun":
        c.row(0, 6, 9, "hair2"); c.row(1, 6, 9, "hair2")
    elif tail == "pony":
        c.set(13, 4, "hair"); c.set(13, 5, "hair")
    elif tail == "braid":
        for y in range(11, 19):
            c.set(11 + (y % 2), y, "hair")


def hair_side(c, s, behind):
    """왼쪽을 보는 옆모습"""
    side, fr, tail = s["side"], s["fringe"], s["tail"]
    if behind:
        if side > 12:
            c.rect(9, 11, 12, side, "hair")
        if tail in ("pony", "twin"):
            for y in range(4, 13):
                c.set(13, y, "hair"); c.set(14, y, "hair" if y < 11 else None)
        if tail == "braid":
            for y in range(11, 18):
                c.set(11, y, "hair")
        return
    if fr == "bald":
        c.rect(10, 6, 12, 8, "hair")
        return
    top = 2 if s.get("thin") else 1
    c.row(top, 6, 10, "hair")
    c.row(top + 1, 5, 12, "hair")
    c.rect(4, top + 2, 12, 4, "hair")
    c.rect(9, 5, 12, min(side, 11), "hair")
    if fr in ("full", "part", "curly", "spiky"):
        c.row(5, 4, 8, "hair"); c.set(4, 6, "hair")
    if fr == "spiky":
        c.set(6, 0, "hair"); c.set(9, 0, "hair"); c.set(3, 4, "hair")
    if fr == "curly":
        c.set(5, 0, "hair"); c.set(8, 0, "hair"); c.set(11, 0, "hair")
    if side > 11:
        c.rect(10, 11, 12, side, "hair")
    if tail == "bun":
        c.rect(11, 0, 13, 2, "hair2")


def hair_back(c, s):
    side, back, fr, tail = s["side"], s["back"], s["fringe"], s["tail"]
    if fr == "bald":
        c.rect(3, 6, 12, 9, "hair")
        return
    top = 2 if s.get("thin") else 1
    c.row(top, 6, 9, "hair")
    c.row(top + 1, 4, 11, "hair")
    c.rect(3, top + 2, 12, min(back, 12), "hair")
    if back > 12:
        c.rect(3, 12, 12, back, "hair")
        c.set(3, back, None); c.set(12, back, None)
    if fr == "spiky":
        for x in (5, 8, 11):
            c.set(x, 0, "hair")
    if fr == "curly":
        for x in (4, 7, 10):
            c.set(x, 0, "hair")
    if tail == "pony":
        c.rect(7, 12, 8, 17, "hair2")
    elif tail == "twin":
        for y in range(6, 16):
            c.set(1, y, "hair"); c.set(2, y, "hair"); c.set(13, y, "hair"); c.set(14, y, "hair")
    elif tail == "bun":
        c.rect(6, 0, 9, 2, "hair2")
    elif tail == "braid":
        c.rect(7, 12, 8, 19, "hair2")


# ───────────────────────── 얼굴 ─────────────────────────
def skull(c, x0=4, x1=11):
    """정수리 (대머리·모자 밑에서 보이는 부분). 머리카락이 위에 덮는다."""
    c.row(1, x0 + 2, x1 - 2, "skin")
    c.row(2, x0, x1, "skin")
    c.rect(x0 - 1, 3, x1 + 1, 4, "skin")


def face_front(c, closed=False):
    skull(c)
    c.row(5, 4, 11, "skin")
    c.rect(4, 6, 11, 10, "skin")
    c.row(11, 5, 10, "skin")
    c.row(12, 6, 9, "skin")
    c.set(3, 8, "skin"); c.set(12, 8, "skin")  # 귀
    c.rect(7, 13, 8, 13, "skin")  # 목


def face_side(c):
    skull(c, 5, 11)
    c.row(5, 4, 9, "skin")
    c.rect(3, 6, 9, 10, "skin")
    c.row(11, 4, 9, "skin")
    c.row(12, 5, 8, "skin")
    c.set(9, 8, "skin")
    c.rect(7, 13, 8, 13, "skin")


def head_back(c):
    skull(c)
    c.rect(4, 5, 11, 11, "skin")
    c.rect(7, 12, 8, 13, "skin")


def eyes_front(img, look, closed):
    e = EYES[look.eyes]
    px = img.load()
    if closed:
        for x in (5, 6, 9, 10):
            px[x, 9] = (90, 60, 56, 255)
        return
    for x in (5, 9):
        px[x, 8] = OUTLINE + (255,)
        px[x + 1, 8] = OUTLINE + (255,)
        px[x, 9] = e + (255,)
        px[x + 1, 9] = OUTLINE + (255,)
    px[5, 8] = (255, 255, 255, 255)
    px[9, 8] = (255, 255, 255, 255)
    if look.gender == "f":
        px[4, 8] = OUTLINE + (255,)
        px[11, 8] = OUTLINE + (255,)
        px[7, 11] = (214, 112, 112, 255)
        px[8, 11] = (214, 112, 112, 255)
        px[4, 10] = (246, 168, 160, 255)
        px[11, 10] = (246, 168, 160, 255)
    else:
        px[7, 11] = (176, 110, 100, 255)


def eyes_side(img, look):
    e = EYES[look.eyes]
    px = img.load()
    px[4, 8] = OUTLINE + (255,)
    px[5, 8] = (255, 255, 255, 255)
    px[4, 9] = e + (255,)
    px[5, 9] = OUTLINE + (255,)
    px[4, 11] = (214, 112, 112, 255) if look.gender == "f" else (176, 110, 100, 255)


# ───────────────────────── 몸·옷 ─────────────────────────
def body_front(c, look, phase, back=False):
    """phase 0~5 걷기, -1 서기"""
    f = look.gender == "f"
    o = look.outfit
    lift_l = phase in (1, 2)
    lift_r = phase in (4, 5)
    swing = 0 if phase < 0 else (1 if phase in (1, 2) else -1 if phase in (4, 5) else 0)
    top, low = "top", "pants"
    dress = o in ("dress", "nurse", "teacher_f")
    skirt = o in ("blouse_skirt", "student_f", "apron_f") or dress
    # 다리
    lx, rx = (6, 9) if f else (5, 8)
    lw = 2 if f else 3
    leg_mat = "legs" if skirt else low
    for x0, lift in ((lx, lift_l), (rx, lift_r)):
        bottom = 28 - lift
        c.rect(x0, 22, x0 + lw - 1, bottom, leg_mat)
        c.rect(x0 - (0 if f else 0), bottom + 1, x0 + lw - 1, bottom + 2, "shoes")
    # 몸통
    sh0, sh1 = (5, 10) if f else (4, 11)
    c.row(14, sh0, sh1, top)
    c.rect(5, 15, 10, 21, top)
    if f:
        c.set(5, 19, "top"); c.set(10, 19, "top")
    # 팔
    ax0, ax1 = (4, 11) if f else (3, 12)
    aw = 1 if f else 2
    for x, s in ((ax0 - (aw - 1), swing), (ax1, -swing)):
        c.rect(x, 15 + max(0, s), x + aw - 1, 20 + max(0, s), "sleeve")
        c.rect(x, 21 + max(0, s), x + aw - 1, 21 + max(0, s), "skin")
    # 치마·원피스
    if skirt:
        c.row(21, 5, 10, "skirt" if not dress else top)
        c.row(22, 4, 11, "skirt" if not dress else top)
        c.row(23, 4, 11, "skirt" if not dress else top)
        c.row(24, 4, 11, "skirt" if not dress else top)
        if o in ("nurse", "teacher_f", "dress"):
            c.row(25, 4, 11, top)
    # 옷 장식 (앞모습만)
    if back:
        if o == "hoodie":
            c.rect(5, 13, 10, 15, "top2")
        return
    if o in ("jacket", "suit", "teacher_m", "student_m", "student_f"):
        c.rect(7, 14, 8, 19, "inner")  # 안쪽 셔츠
        if o in ("suit", "teacher_m", "student_m", "student_f"):
            c.rect(7, 15, 7, 18, "tie"); c.rect(8, 15, 8, 18, "tie")
            c.set(7, 14, "inner"); c.set(8, 14, "inner")
    elif o == "shirt":
        c.set(6, 14, "top2"); c.set(9, 14, "top2"); c.rect(7, 15, 8, 15, "top2")
        c.set(8, 17, "top2"); c.set(8, 19, "top2")
    elif o == "hoodie":
        c.row(14, 6, 9, "top2"); c.set(6, 15, "top2"); c.set(9, 15, "top2")
        c.rect(6, 19, 9, 20, "top2")
    elif o in ("blouse_skirt",):
        c.row(14, 6, 9, "top2")
    elif o in ("nurse",):
        c.rect(7, 16, 8, 16, "cross"); c.set(7, 15, "cross"); c.set(7, 17, "cross")
    elif o == "guard":
        c.set(6, 16, "badge"); c.rect(5, 21, 10, 21, "belt")
        c.set(9, 15, "top2"); c.set(9, 16, "top2")
    elif o in ("chef", "apron_f", "apron_m"):
        c.rect(6, 16, 9, 23 if o != "chef" else 21, "apron")
        c.rect(6, 15, 9, 15, "apron")
    elif o == "janitor":
        c.rect(6, 15, 9, 21, "top2"); c.set(6, 14, "top2"); c.set(9, 14, "top2")
    elif o == "sailor":
        c.row(14, 5, 10, "top2"); c.rect(6, 15, 9, 15, "top2"); c.rect(7, 16, 8, 16, "tie")
    elif o == "track":
        c.rect(7, 14, 8, 21, "top2"); c.set(5, 15, "top2"); c.set(10, 15, "top2")
    elif o == "fisher":
        c.rect(5, 16, 10, 16, "top2"); c.set(6, 18, "top2"); c.set(9, 18, "top2")
    elif o == "cardigan":
        c.rect(7, 14, 8, 21, "inner"); c.set(6, 17, "top2"); c.set(6, 19, "top2")


def body_side(c, look, phase):
    f = look.gender == "f"
    o = look.outfit
    dress = o in ("dress", "nurse", "teacher_f")
    skirt = o in ("blouse_skirt", "student_f", "apron_f") or dress
    stride = [0, 1, 2, 1, -1, -2, -1][phase + 1] if phase >= -1 else 0
    if phase < 0:
        stride = 0
    leg_mat = "legs" if skirt else "pants"
    lw = 2
    base = 7
    # 뒷다리 → 앞다리 순서
    for s, mat_shade in ((-stride, True), (stride, False)):
        x0 = base + s
        c.rect(x0, 22, x0 + lw - 1, 28, leg_mat + ("_back" if mat_shade else ""))
        c.rect(x0 - 1, 29, x0 + lw - 1, 30, "shoes")
    c.rect(6, 14, 10, 21, "top")
    if skirt:
        c.rect(5, 21, 11, 24, "skirt" if not dress else "top")
        if dress:
            c.row(25, 5, 11, "top")
    arm = [0, 1, 1, 0, -1, -1, 0][phase + 1] if phase >= 0 else 0
    c.rect(7 + arm, 15, 8 + arm, 20, "sleeve")
    c.rect(7 + arm, 21, 8 + arm, 21, "skin")
    if o in ("chef", "apron_f", "apron_m"):
        c.rect(5, 16, 6, 23 if o != "chef" else 21, "apron")
    if o == "guard":
        c.rect(6, 21, 10, 21, "belt")


def hats(c, look, d):
    a = look.acc
    if "nurse_cap" in a:
        if d == "up":
            c.rect(5, 0, 10, 1, "cap")
        else:
            c.rect(5, 0, 10, 1, "cap"); c.set(7, 0, "cross"); c.set(8, 0, "cross")
    if "guard_cap" in a or "cap" in a:
        mat = "cap"
        c.rect(3, 1, 12, 3, mat)
        c.row(0, 5, 10, mat)
        if d == "down":
            c.row(4, 3, 12, "brim")
            if "guard_cap" in a:
                c.set(7, 2, "badge"); c.set(8, 2, "badge")
        elif d == "left":
            c.rect(1, 4, 6, 4, "brim")
        elif d == "right":
            c.rect(9, 4, 14, 4, "brim")
    if "chef_hat" in a:
        c.rect(4, 0, 11, 2, "chefhat"); c.row(3, 3, 12, "chefhat")
    if "sailor_hat" in a:
        c.rect(4, 1, 11, 2, "chefhat"); c.row(3, 3, 12, "brim")
    if "bucket_hat" in a:
        c.rect(4, 0, 11, 2, "cap"); c.row(3, 2, 13, "cap")


def glasses(img, look, d):
    if "glasses" not in look.acc or d == "up":
        return
    px = img.load()
    g = (40, 40, 52, 255)
    if d == "down":
        for x in (4, 7, 8, 11):
            px[x, 9] = g
        for x in range(4, 12):
            px[x, 7 + 1] = px[x, 8] if px[x, 8][3] else g
        for x in (4, 5, 6, 7):
            px[x, 10] = g if x in (4, 7) else px[x, 10]
    else:
        x = 3 if d == "left" else 12
        for y in (8, 9):
            px[x, y] = g
        for xx in range(x, x + (4 if d == "left" else -4), 1 if d == "left" else -1):
            px[xx, 8] = g if xx in (x, x + (3 if d == "left" else -3)) else px[xx, 8]


# ───────────────────────── 색칠 ─────────────────────────
def palette(look):
    p = {
        "skin": SKINS[look.skin],
        "hair": HAIRS[look.hair],
        "hair2": [tuple(max(0, v - 18) for v in c) for c in HAIRS[look.hair]],
        "shoes": tone(look.colors.get("shoes", (52, 40, 40))),
        "pants": tone(look.colors.get("pants", (46, 50, 70))),
        "pants_back": [tuple(int(v * 0.8) for v in c) for c in tone(look.colors.get("pants", (46, 50, 70)))],
        "legs": tone(look.colors.get("legs", SKINS[look.skin][1])),
        "legs_back": [tuple(int(v * 0.85) for v in c) for c in tone(look.colors.get("legs", SKINS[look.skin][1]))],
        "inner": tone(look.colors.get("inner", (240, 240, 236))),
        "tie": tone(look.colors.get("tie", (150, 40, 50))),
        "top2": tone(look.colors.get("top2", (236, 236, 232))),
        "cross": tone((210, 40, 50)),
        "badge": tone((236, 196, 80)),
        "belt": tone((40, 32, 30)),
        "apron": tone(look.colors.get("apron", (244, 244, 240))),
        "cap": tone(look.colors.get("cap", look.colors.get("top", (60, 70, 120)))),
        "brim": tone(tuple(int(v * 0.75) for v in look.colors.get("cap", look.colors.get("top", (60, 70, 120))))),
        "chefhat": tone((250, 250, 250)),
    }
    if look.tint:
        p["top"] = TINT
        p["sleeve"] = TINT
        p["skirt"] = [tuple(int(v * 0.8) for v in c) for c in TINT]
    else:
        top = look.colors.get("top", (90, 90, 100))
        p["top"] = tone(top)
        p["sleeve"] = tone(look.colors.get("sleeve", top))
        p["skirt"] = tone(look.colors.get("skirt", tuple(int(v * 0.8) for v in top)))
    return p


CLOTH_MATS = {"top", "sleeve", "skirt"}


def render(c, look, layer):
    """layer: 'base' 또는 'cloth'"""
    pal = palette(look)
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    px = img.load()
    for (x, y), m in c.px.items():
        if m is None:
            continue
        in_cloth = look.tint and m in CLOTH_MATS
        if (layer == "cloth") != in_cloth:
            continue
        t = pal[m]
        right, left, below = c.get(x + 1, y), c.get(x - 1, y), c.get(x, y + 1)
        if right != m or below != m and m in ("hair", "hair2"):
            col = t[2]
        elif left != m or c.get(x, y - 1) != m and m in ("hair", "hair2", "top", "skin"):
            col = t[0]
        else:
            col = t[1]
        px[x, y] = col + (255,)
    if layer == "base":
        filled = {k for k, v in c.px.items() if v is not None}
        for y in range(H):
            for x in range(W):
                if (x, y) in filled:
                    continue
                if any((x + dx, y + dy) in filled for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                    px[x, y] = OUTLINE + (255,)
    return img


def frame(look, d, phase, closed=False):
    s = STYLES[look.style]
    c = Canvas()
    side = d in ("left", "right")
    if d == "up":
        body_front(c, look, phase, back=True)
        head_back(c)
        hair_back(c, s)
    elif side:
        hair_side(c, s, behind=True)
        body_side(c, look, phase)
        face_side(c)
        hair_side(c, s, behind=False)
    else:
        hair_front(c, s, behind=True)
        body_front(c, look, phase)
        face_front(c)
        hair_front(c, s, behind=False)
    hats(c, look, "left" if d == "right" else d)
    base = render(c, look, "base")
    cloth = render(c, look, "cloth")
    if d == "down":
        eyes_front(base, look, closed)
    elif side:
        eyes_side(base, look)
    glasses(base, look, "left" if d == "right" else d)
    if d == "right":
        base = base.transpose(Image.FLIP_LEFT_RIGHT)
        cloth = cloth.transpose(Image.FLIP_LEFT_RIGHT)
    return base, cloth


def sheet(looks, with_cloth):
    base = Image.new("RGBA", (W * COLS, H * 4 * len(looks)), (0, 0, 0, 0))
    cloth = base.copy()
    for li, look in enumerate(looks):
        for di, d in enumerate(DIRS):
            for col in range(COLS):
                if col == 7:
                    b, cl = frame(look, "down", -1, closed=True) if d == "down" else frame(look, d, -1)
                else:
                    b, cl = frame(look, d, -1 if col == 0 else col - 1)
                y = (li * 4 + di) * H
                base.alpha_composite(b, (col * W, y))
                cloth.alpha_composite(cl, (col * W, y))
    return base, cloth


# ───────────────────────── 외모 목록 ─────────────────────────
PLAYERS = [
    Look("pm0", "m", "light", "black", "short", "dark", "jacket"),
    Look("pm1", "m", "mid", "brown", "spiky", "brown", "hoodie"),
    Look("pm2", "m", "light", "blonde", "messy", "blue", "shirt"),
    Look("pm3", "m", "tan", "black", "buzz", "dark", "jacket"),
    Look("pm4", "m", "light", "dark", "slick", "brown", "shirt", acc=("glasses",)),
    Look("pm5", "m", "mid", "chestnut", "curly", "brown", "hoodie"),
    Look("pm6", "m", "light", "gray", "bald", "gray", "cardigan", colors={"inner": (220, 210, 180)}),
    Look("pm7", "m", "mid", "navy", "messy", "dark", "jacket"),
    Look("pm8", "m", "light", "brown", "short", "green", "shirt", acc=("cap",), colors={"cap": (40, 40, 48)}),
    Look("pm9", "m", "tan", "auburn", "spiky", "brown", "hoodie"),
    Look("pf0", "f", "light", "black", "long", "dark", "blouse_skirt", colors={"legs": (40, 36, 48)}),
    Look("pf1", "f", "light", "blonde", "pony", "blue", "dress"),
    Look("pf2", "f", "mid", "brown", "bob", "brown", "blouse_skirt"),
    Look("pf3", "f", "light", "auburn", "twin", "green", "dress", colors={"legs": (240, 240, 244)}),
    Look("pf4", "f", "light", "dark", "bun", "brown", "blouse_skirt", acc=("glasses",)),
    Look("pf5", "f", "tan", "black", "braid", "dark", "dress"),
    Look("pf6", "f", "light", "chestnut", "wavy", "brown", "blouse_skirt", colors={"legs": (40, 36, 48)}),
    Look("pf7", "f", "mid", "black", "pixie", "dark", "hoodie"),
    Look("pf8", "f", "light", "gray", "bun", "gray", "cardigan", colors={"inner": (230, 220, 200)}),
    Look("pf9", "f", "light", "navy", "long", "blue", "dress"),
]

NAVY, WHITE = (50, 58, 96), (240, 240, 238)
NPCS = [
    Look("nurse", "f", "light", "dark", "bun", "brown", "nurse", False, {"top": WHITE, "legs": (244, 236, 230), "shoes": (230, 230, 230)}, ("nurse_cap",), "간호·양호"),
    Look("guard", "m", "mid", "black", "short", "dark", "guard", False, {"top": (46, 56, 90), "pants": (34, 40, 66), "cap": (40, 48, 80), "top2": (200, 200, 210)}, ("guard_cap",), "경비·순찰"),
    Look("guard_f", "f", "light", "black", "pony", "dark", "guard", False, {"top": (46, 56, 90), "pants": (34, 40, 66), "cap": (40, 48, 80), "top2": (200, 200, 210)}, ("guard_cap",), "경비(여)"),
    Look("chef", "m", "light", "brown", "short", "brown", "chef", False, {"top": WHITE, "pants": (50, 50, 56)}, ("chef_hat",), "요리사"),
    Look("canteen", "f", "mid", "brown", "bun", "brown", "apron_f", False, {"top": (200, 120, 110), "apron": (244, 236, 200), "skirt": (90, 70, 60), "legs": (90, 70, 60)}, (), "매점·식당 아주머니"),
    Look("janitor", "m", "tan", "gray", "short", "brown", "janitor", False, {"top": (90, 120, 100), "top2": (70, 96, 80), "pants": (80, 106, 88)}, ("cap",), "청소부"),
    Look("janitor_f", "f", "mid", "brown", "pony", "brown", "janitor", False, {"top": (90, 120, 100), "top2": (70, 96, 80), "pants": (80, 106, 88)}, (), "청소부(여)"),
    Look("student_m", "m", "light", "black", "short", "dark", "student_m", False, {"top": (40, 48, 86), "pants": (90, 90, 100), "tie": (150, 40, 50)}, (), "남학생"),
    Look("student_f", "f", "light", "black", "long", "dark", "student_f", False, {"top": (40, 48, 86), "skirt": (130, 50, 60), "tie": (150, 40, 50), "legs": (240, 240, 244)}, (), "여학생"),
    Look("student_f2", "f", "light", "brown", "twin", "brown", "student_f", False, {"top": (40, 48, 86), "skirt": (130, 50, 60), "tie": (150, 40, 50)}, (), "여학생2"),
    Look("teacher_m", "m", "light", "dark", "slick", "brown", "teacher_m", False, {"top": (110, 84, 60), "pants": (90, 70, 54), "tie": (60, 70, 120)}, ("glasses",), "남교사"),
    Look("teacher_f", "f", "light", "dark", "bob", "brown", "teacher_f", False, {"top": (120, 140, 130), "inner": WHITE}, (), "여교사"),
    Look("principal", "m", "light", "gray", "bald", "gray", "suit", False, {"top": (40, 40, 46), "pants": (36, 36, 40), "tie": (120, 30, 40)}, ("glasses",), "교장·관리자"),
    Look("pe", "m", "tan", "black", "buzz", "dark", "track", False, {"top": (40, 80, 160), "top2": WHITE, "pants": (40, 80, 160)}, (), "체육 교사"),
    Look("manager", "m", "light", "black", "slick", "dark", "suit", False, {"top": (36, 38, 48), "pants": (30, 32, 40), "tie": (40, 60, 120)}, (), "매니저·정장"),
    Look("manager_f", "f", "light", "black", "bun", "dark", "student_f", False, {"top": (36, 38, 48), "skirt": (36, 38, 48), "tie": (180, 180, 190), "legs": (40, 36, 48)}, (), "정장(여)"),
    Look("sailor", "m", "tan", "dark", "short", "brown", "sailor", False, {"top": WHITE, "top2": NAVY, "tie": (180, 40, 50), "pants": NAVY}, ("sailor_hat",), "선원"),
    Look("fisher", "m", "tan", "gray", "messy", "brown", "fisher", False, {"top": (110, 120, 70), "top2": (90, 98, 56), "pants": (70, 64, 56), "cap": (150, 140, 90)}, ("bucket_hat",), "낚시꾼"),
    Look("guest_m", "m", "light", "brown", "short", "brown", "shirt", False, {"top": (170, 110, 80), "top2": (240, 230, 210)}, (), "손님(남)"),
    Look("guest_m2", "m", "mid", "black", "messy", "dark", "hoodie", False, {"top": (90, 90, 100), "top2": (60, 60, 70)}, (), "손님(남)2"),
    Look("guest_f", "f", "light", "chestnut", "wavy", "brown", "dress", False, {"top": (170, 70, 90)}, (), "손님(여)"),
    Look("guest_f2", "f", "light", "blonde", "pony", "blue", "blouse_skirt", False, {"top": (240, 230, 200), "top2": WHITE, "skirt": (70, 90, 140)}, (), "손님(여)2"),
    Look("elder_m", "m", "light", "gray", "bald", "gray", "cardigan", False, {"top": (130, 100, 70), "inner": (220, 210, 190)}, ("glasses",), "노인(남)"),
    Look("elder_f", "f", "light", "gray", "bun", "gray", "cardigan", False, {"top": (150, 110, 140), "inner": (230, 220, 210), "pants": (80, 70, 80)}, (), "노인(여)"),
    Look("music_f", "f", "light", "black", "wavy", "dark", "dress", False, {"top": (60, 40, 80)}, (), "음악 교사"),
]


def write_ts():
    def entries(looks):
        return ",\n".join(f'  {{ key: "{l.key}", gender: "{"FEMALE" if l.gender == "f" else "MALE"}" }}' for l in looks)
    TS_OUT.write_text(
        "// tools/gen_people.py 가 만든 파일. 직접 고치지 말 것.\n"
        "/** 시트 한 외모 = 4줄(아래·왼쪽·오른쪽·위) x 8칸, 칸 16x32. 7번 칸 = 눈 감은 정면(시체). */\n"
        "export const PEOPLE_COLS = 8;\n"
        f"export const PLAYER_LOOKS = [\n{entries(PLAYERS)},\n] as const;\n"
        f"export const NPC_LOOKS = [\n{entries(NPCS)},\n] as const;\n",
        encoding="utf-8",
    )


if __name__ == "__main__":
    b, cl = sheet(PLAYERS, True)
    b.save(OUT / "people_players_base.png")
    cl.save(OUT / "people_players_cloth.png")
    b, _ = sheet(NPCS, False)
    b.save(OUT / "people_npcs_base.png")
    write_ts()
    print("people ->", OUT, len(PLAYERS), "players,", len(NPCS), "npcs")

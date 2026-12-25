"""
추리게임: 향수 — 캐릭터·시체 그림 생성기 (남/여, 매끈한 선)
실행: python tools/gen_characters.py   (pip install cairocffi)
출력 (client/public/assets):
  char_m_base.png / char_m_cloth.png, char_f_base.png / char_f_cloth.png
      64x64 칸, 가로 3프레임(서기·걸음1·걸음2) x 세로 4방향(아래·왼쪽·오른쪽·위)
  corpse_m_base.png / corpse_m_cloth.png, corpse_f_base.png / corpse_f_cloth.png  (64x64)
base 는 피부·머리·바지·신발(색 고정), cloth 는 옷(밝은 회색 → 게임에서 플레이어 색으로 물들임)
"""
import math
from pathlib import Path

import cairocffi as cairo

OUT = Path(__file__).resolve().parent.parent / "client" / "public" / "assets"
F = 64
DIRS = ["down", "left", "right", "up"]


def rgb(*c):
    return tuple(v / 255 for v in c)


LINE = rgb(28, 24, 30)
SKIN = rgb(244, 208, 178)
SKIN_D = rgb(222, 178, 146)
PALE = rgb(214, 206, 198)  # 시체 피부
PALE_D = rgb(186, 176, 170)
HAIR_M = rgb(40, 32, 28)
HAIR_F = rgb(58, 38, 30)
HAIR_HI = rgb(96, 72, 58)
JEANS = rgb(56, 70, 100)
JEANS_D = rgb(40, 50, 76)
SHOE = rgb(34, 32, 38)
CLOTH = rgb(242, 242, 244)
CLOTH_D = rgb(204, 204, 212)
CLOTH_DD = rgb(170, 170, 182)
EYE = rgb(30, 24, 26)
LIP_F = rgb(206, 120, 120)
BLUSH = (0.95, 0.55, 0.55, 0.28)


def shape(ctx, fill, outline=True, width=1.3):
    ctx.set_source_rgb(*fill) if len(fill) == 3 else ctx.set_source_rgba(*fill)
    if outline:
        ctx.fill_preserve()
        ctx.set_source_rgb(*LINE)
        ctx.set_line_width(width)
        ctx.stroke()
    else:
        ctx.fill()


def rrect(ctx, x, y, w, h, r):
    r = min(r, w / 2, h / 2)
    ctx.new_sub_path()
    ctx.arc(x + w - r, y + r, r, -math.pi / 2, 0)
    ctx.arc(x + w - r, y + h - r, r, 0, math.pi / 2)
    ctx.arc(x + r, y + h - r, r, math.pi / 2, math.pi)
    ctx.arc(x + r, y + r, r, math.pi, 3 * math.pi / 2)
    ctx.close_path()


def ellipse(ctx, cx, cy, rx, ry):
    ctx.save()
    ctx.translate(cx, cy)
    ctx.scale(rx, ry)
    ctx.arc(0, 0, 1, 0, 2 * math.pi)
    ctx.restore()


def poly(ctx, pts):
    ctx.move_to(*pts[0])
    for p in pts[1:]:
        ctx.line_to(*p)
    ctx.close_path()


# ───────────────────────── 서 있는 캐릭터 ─────────────────────────
def legs(b, c, d, frame, female):
    step = (0, -3, 3)[frame]
    if d in ("left", "right"):
        # 옆모습: 두 다리가 앞뒤로 벌어짐
        for off, shade in ((step, 0), (-step, 1)):
            x = 29 + off
            if female:
                rrect(b, x, 47, 5, 9, 2)
                shape(b, SKIN_D if shade else SKIN)
            else:
                rrect(b, x - 1, 42, 7, 13, 2.5)
                shape(b, JEANS_D if shade else JEANS)
            rrect(b, x - 1 + (2 if d == "right" else -2), 54, 8, 4, 2)
            shape(b, SHOE)
        if female:  # 치마
            poly(c, [(24, 39), (40, 39), (43, 50), (21, 50)])
            shape(c, CLOTH_D)
        return
    lift_l, lift_r = max(-step, 0), max(step, 0)
    for x, lift in ((25.5, lift_l), (33.5, lift_r)):
        if female:
            rrect(b, x + 1, 47, 4.5, 9 - lift, 2)
            shape(b, SKIN)
        else:
            rrect(b, x, 42, 6.5, 13 - lift, 2.5)
            shape(b, JEANS)
        rrect(b, x - 0.5, 54 - lift, 7.5, 4, 2)
        shape(b, SHOE)
    if female:
        poly(c, [(23, 39), (41, 39), (44, 50), (20, 50)])
        shape(c, CLOTH_D)
        c.set_source_rgb(*CLOTH_DD)
        c.set_line_width(0.8)
        for x in (27, 32, 37):
            c.move_to(x, 41)
            c.line_to(x + (x - 32) * 0.25, 49)
        c.stroke()


def torso(c, d, female):
    if d in ("left", "right"):
        rrect(c, 25, 26, 14, 16, 5)
        shape(c, CLOTH)
        return
    if female:
        poly(c, [(23, 29), (41, 29), (39, 41), (25, 41)])
        c.close_path()
        shape(c, CLOTH)
        if d == "down":  # 둥근 깃
            c.set_source_rgb(*CLOTH_D)
            c.arc(32, 28, 4.5, 0, math.pi)
            c.fill()
    else:
        rrect(c, 21, 26, 22, 18, 5)
        shape(c, CLOTH)
        if d == "down":  # 셔츠 깃·단추
            c.set_source_rgb(*CLOTH_D)
            poly(c, [(27, 26), (32, 32), (37, 26), (35, 26), (32, 29.5), (29, 26)])
            c.fill()
            c.set_source_rgb(*CLOTH_DD)
            for y in (34, 38):
                c.arc(32, y, 0.9, 0, 2 * math.pi)
                c.fill()
            c.set_source_rgb(*CLOTH_DD)
            c.set_line_width(1)
            c.move_to(22, 42)
            c.line_to(42, 42)
            c.stroke()


def arms(b, c, d, frame, female):
    swing = (0, 2.5, -2.5)[frame]
    if d in ("left", "right"):
        sx = 30 + (1 if d == "right" else -1) * 0 + swing
        rrect(c, sx, 27, 6, 13, 3)
        shape(c, CLOTH_D)
        b.arc(sx + 3, 41, 2.6, 0, 2 * math.pi)
        shape(b, SKIN)
        return
    w = 5 if female else 6
    lx = 18.5 if not female else 19.5
    rx = 39.5 if not female else 39.5
    for x, s in ((lx, swing), (rx, -swing)):
        rrect(c, x, 27 + s * 0.4, w, 13, 2.8)
        shape(c, CLOTH_D)
        b.arc(x + w / 2, 41.5 + s * 0.4, 2.6, 0, 2 * math.pi)
        shape(b, SKIN)


def hair_back(b, d, female):
    """머리 뒤쪽 (얼굴보다 먼저 그림)"""
    if not female:
        return
    if d == "down":
        rrect(b, 18.5, 9, 27, 25, 9)
        shape(b, HAIR_F)
    elif d == "up":
        return  # 위 방향은 머리 위에 한꺼번에 그린다
    else:
        bx = 27 if d == "left" else 20
        rrect(b, bx, 9, 17, 26, 8)
        shape(b, HAIR_F)


def head(b, d, female, skin=SKIN):
    hair = HAIR_F if female else HAIR_M
    if d == "up":
        if female:
            rrect(b, 19, 5, 26, 32, 11)
            shape(b, hair)
            b.set_source_rgb(*HAIR_HI)
            b.set_line_width(1)
            for x in (26, 32, 38):
                b.move_to(x, 9)
                b.curve_to(x - 1, 18, x + 1, 26, x, 34)
            b.stroke()
        else:
            b.arc(32, 17, 12.3, 0, 2 * math.pi)
            shape(b, hair)
            b.set_source_rgb(*HAIR_HI)
            b.set_line_width(1)
            b.arc(32, 14, 6, math.pi * 1.1, math.pi * 1.9)
            b.stroke()
        return
    side = 0 if d == "down" else (-1 if d == "left" else 1)
    # 얼굴
    b.arc(32, 17, 12, 0, 2 * math.pi)
    b.set_source_rgb(*skin)
    b.fill()
    # 머리카락: 머리 원 안쪽만 칠한다 (윗부분 + 옆모습이면 뒤통수 쪽)
    b.save()
    b.arc(32, 17, 12.3, 0, 2 * math.pi)
    b.clip()
    b.new_path()
    if side == 0:
        b.move_to(18, 22 if not female else 26)
        b.line_to(18, 3)
        b.line_to(46, 3)
        b.line_to(46, 22 if not female else 26)
        if female:  # 가운데 가르마 앞머리
            b.line_to(43, 22)
            b.curve_to(42, 14, 37, 10, 32.5, 10.5)
            b.line_to(31.5, 10.5)
            b.curve_to(27, 10, 22, 14, 21, 22)
        else:  # 옆 가르마 짧은 앞머리
            b.line_to(43.5, 19)
            b.curve_to(43, 14, 40, 12.5, 36, 12)
            b.curve_to(31, 11.5, 27, 13.5, 24, 12.5)
            b.curve_to(22, 14, 21, 16, 20.5, 19)
        b.close_path()
    else:
        back = 32 - side * 12.5
        front = 32 + side * 12.5
        b.move_to(back, 3)
        b.line_to(front, 3)
        b.line_to(front, 10)
        b.curve_to(32 + side * 6, 9.5, 32 + side * 2, 11, 32 - side * 1, 14)
        tail = 30 if female else 23
        b.curve_to(32 - side * 2, 18, 32 - side * 3, 21, 32 - side * 4, tail)
        b.line_to(back, tail)
        b.close_path()
    b.set_source_rgb(*hair)
    b.fill()
    b.set_source_rgb(*HAIR_HI)
    b.set_line_width(1)
    b.move_to(26, 7)
    b.curve_to(29, 5.5, 35, 5.5, 38, 7)
    b.stroke()
    b.restore()
    # 윤곽
    b.arc(32, 17, 12, 0, 2 * math.pi)
    b.set_source_rgb(*LINE)
    b.set_line_width(1.3)
    b.stroke()
    if side == 0:
        face_front(b, female, skin is PALE)
        return
    ex = 32 + 7 * side
    ellipse(b, ex, 19, 1.4, 1.9)
    b.set_source_rgb(*EYE)
    b.fill()
    b.set_source_rgb(1, 1, 1)
    b.arc(ex + 0.5 * side, 18.3, 0.5, 0, 2 * math.pi)
    b.fill()
    b.set_source_rgb(*(HAIR_F if female else HAIR_M))
    b.set_line_width(1.1)
    b.move_to(ex - 2 * side, 15.6)
    b.line_to(ex + 2 * side, 15.4)
    b.stroke()
    if not female:  # 귀
        ellipse(b, 32 - 1.5 * side, 19.5, 1.3, 2.0)
        b.set_source_rgb(*SKIN_D)
        b.fill()
    else:
        b.set_source_rgba(*BLUSH)
        b.arc(ex - 1 * side, 22.5, 1.8, 0, 2 * math.pi)
        b.fill()
    b.set_source_rgb(*(LIP_F if female else rgb(150, 100, 96)))
    b.set_line_width(1)
    b.move_to(32 + 8.5 * side, 24)
    b.line_to(32 + 10 * side, 23.8)
    b.stroke()


def face_front(b, female, dead=False):
    for ex in (27.2, 36.8):
        if dead:  # 감은 눈
            b.set_source_rgb(*EYE)
            b.set_line_width(1.1)
            b.move_to(ex - 1.8, 19.5)
            b.curve_to(ex - 0.6, 20.6, ex + 0.6, 20.6, ex + 1.8, 19.5)
            b.stroke()
            continue
        ellipse(b, ex, 19.2, 1.5, 2.0)
        b.set_source_rgb(*EYE)
        b.fill()
        b.set_source_rgb(1, 1, 1)
        b.arc(ex + 0.5, 18.5, 0.55, 0, 2 * math.pi)
        b.fill()
        # 눈썹
        b.set_source_rgb(*(HAIR_F if female else HAIR_M))
        b.set_line_width(1.0 if female else 1.3)
        b.move_to(ex - 2.2, 15.6)
        b.line_to(ex + 2.2, 15.2 if ex < 32 else 15.6)
        b.stroke()
    if female and not dead:
        b.set_source_rgba(*BLUSH)
        for ex in (25.5, 38.5):
            b.arc(ex, 22.5, 2, 0, 2 * math.pi)
            b.fill()
    b.set_source_rgb(*(LIP_F if female and not dead else rgb(150, 100, 96)))
    b.set_line_width(1.1)
    b.move_to(30.5, 24.2)
    b.curve_to(31.5, 25, 32.5, 25, 33.5, 24.2)
    b.stroke()


def draw_frame(b, c, d, frame, female):
    # 그림자
    ellipse(b, 32, 57.5, 12.5, 3.8)
    b.set_source_rgba(0, 0, 0, 0.32)
    b.fill()
    legs(b, c, d, frame, female)
    torso(c, d, female)
    if d == "up":
        head(b, d, female)
        arms(b, c, d, frame, female)
        return
    arms(b, c, d, frame, female)
    hair_back(b, d, female)
    head(b, d, female)


def sheet(female):
    tag = "f" if female else "m"
    surf_b = cairo.ImageSurface(cairo.FORMAT_ARGB32, F * 3, F * 4)
    surf_c = cairo.ImageSurface(cairo.FORMAT_ARGB32, F * 3, F * 4)
    for row, d in enumerate(DIRS):
        for frame in range(3):
            for surf in (surf_b, surf_c):
                pass
            b = cairo.Context(surf_b)
            c = cairo.Context(surf_c)
            for ctx in (b, c):
                ctx.translate(frame * F, row * F)
                ctx.set_line_join(cairo.LINE_JOIN_ROUND)
                ctx.set_line_cap(cairo.LINE_CAP_ROUND)
            draw_frame(b, c, d, frame, female)
    surf_b.write_to_png(str(OUT / f"char_{tag}_base.png"))
    surf_c.write_to_png(str(OUT / f"char_{tag}_cloth.png"))


# ───────────────────────── 시체 (위에서 본 누운 모습) ─────────────────────────
def corpse(female):
    tag = "f" if female else "m"
    sb = cairo.ImageSurface(cairo.FORMAT_ARGB32, F, F)
    sc = cairo.ImageSurface(cairo.FORMAT_ARGB32, F, F)
    b, c = cairo.Context(sb), cairo.Context(sc)
    for ctx in (b, c):
        ctx.set_line_join(cairo.LINE_JOIN_ROUND)
        ctx.set_line_cap(cairo.LINE_CAP_ROUND)
        # 비스듬히 쓰러진 모습: 머리 왼쪽 위, 다리 오른쪽 아래
        ctx.translate(32, 32)
        ctx.rotate(math.radians(-18))
        ctx.translate(-32, -32)
    ellipse(b, 33, 35, 26, 9)
    b.set_source_rgba(0, 0, 0, 0.25)
    b.fill()
    # 다리 (오른쪽으로 뻗음, 살짝 벌어짐)
    for y, ang in ((29, -6), (37, 8)):
        b.save()
        b.translate(41, y)
        b.rotate(math.radians(ang))
        if female:
            rrect(b, 0, -2.3, 15, 4.6, 2.2)
            shape(b, PALE)
        else:
            rrect(b, 0, -3.2, 15, 6.4, 2.8)
            shape(b, JEANS)
        rrect(b, 14, -3.5, 4.5, 7, 2)
        shape(b, SHOE)
        b.restore()
    if female:  # 치마
        poly(c, [(35, 25), (35, 41), (46, 44), (46, 22)])
        shape(c, CLOTH_D)
    # 팔 (위아래로 벌어짐)
    for sy, ang in ((-1, -55), (1, 40)):
        c.save()
        c.translate(29, 33 + sy * 7)
        c.rotate(math.radians(ang) * sy * -1 if sy < 0 else math.radians(ang))
        rrect(c, -2.8, 0 if sy > 0 else -13, 5.6, 13, 2.8)
        shape(c, CLOTH_D)
        c.restore()
        b.save()
        b.translate(29, 33 + sy * 7)
        b.rotate(math.radians(ang) * sy * -1 if sy < 0 else math.radians(ang))
        b.arc(0, 14 if sy > 0 else -14, 2.6, 0, 2 * math.pi)
        shape(b, PALE)
        b.restore()
    # 몸통 (가로로 누움)
    rrect(c, 22, 25, 16, 16, 5)
    shape(c, CLOTH)
    if not female:
        c.set_source_rgb(*CLOTH_D)
        poly(c, [(22, 29), (27, 33), (22, 37)])
        c.fill()
    # 머리 (왼쪽, 고개가 옆으로 꺾임)
    if female:  # 바닥에 퍼진 긴 머리
        b.move_to(17, 20)
        b.curve_to(4, 18, 2, 36, 8, 44)
        b.curve_to(12, 48, 20, 46, 22, 42)
        b.curve_to(24, 34, 24, 24, 17, 20)
        b.close_path()
        shape(b, HAIR_F)
    b.save()
    b.translate(13, 33)
    b.rotate(math.radians(-90))
    b.translate(-32, -17)
    head(b, "down", female, skin=PALE)
    b.restore()
    sb.write_to_png(str(OUT / f"corpse_{tag}_base.png"))
    sc.write_to_png(str(OUT / f"corpse_{tag}_cloth.png"))


for female in (False, True):
    sheet(female)
    corpse(female)
print("characters ->", OUT)

"""
추리게임: 향수 — 집 안 가구 그림 생성기 (앞에서 비스듬히 본 도트, 외부 이미지 없음)
실행: python tools/gen_house.py   (Pillow 필요)
출력: client/public/assets/house/<종류>.png, 옆모습은 <종류>_side.png
도트 1칸 = 게임 2px. 너비는 shared/src/furniture.ts 의 차지하는 칸 너비와 같아 게임에서 줄이거나 늘리지 않는다.
빛은 왼쪽 위에서 온다. 색 단계(ramp)는 어두운 색 → 밝은 색 5단계.
"""
import random
from pathlib import Path

from PIL import Image

OUT = Path(__file__).resolve().parent.parent / "client" / "public" / "assets" / "house"
OUT.mkdir(parents=True, exist_ok=True)
S = 2


def ramp(*hexes):
    return [tuple(int(h[i:i + 2], 16) for i in (0, 2, 4)) + (255,) for h in hexes]


INK = (24, 18, 26, 255)
WALNUT = ramp("2e1c1c", "4a2c25", "6b4231", "8a5a3e", "ab7a52")
OAK = ramp("4a3022", "6e4a30", "946a43", "b58a5a", "d3ae7a")
IVORY = ramp("6f6a72", "9c958f", "c5bcaa", "e2dac6", "f6f0e0")
GREEN = ramp("14262a", "1f3d3c", "2f5a50", "47796a", "6b9c86")
NAVY = ramp("171c33", "242d4d", "35436c", "4d5f8c", "7286ad")
WINE = ramp("2b1220", "471b2c", "66293a", "86404a", "a9625f")
STEEL = ramp("2b303c", "485062", "6b7587", "95a0ae", "c3ccd3")
BRASS = ramp("4d3518", "7c5a22", "ad8534", "d6b255", "f3df95")
LEAF = ramp("12291f", "1f4530", "33663c", "56894a", "86ac5c")
CLAY = ramp("4b231d", "713629", "97503a", "b87052", "d39673")
GLASS = ramp("1a2430", "2a3a4a", "42586a", "688394", "a9c2c8")


class Art:
    def __init__(self, w, h):
        self.w, self.h = w, h
        self.im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
        self.px = self.im.load()

    def dot(self, x, y, c):
        if 0 <= x < self.w and 0 <= y < self.h:
            self.px[x, y] = c

    def rect(self, x, y, w, h, c):
        for j in range(y, y + h):
            for i in range(x, x + w):
                self.dot(i, j, c)

    def oval(self, cx, cy, rx, ry, c):
        for j in range(int(cy - ry) - 1, int(cy + ry) + 2):
            for i in range(int(cx - rx) - 1, int(cx + rx) + 2):
                if ((i - cx) / rx) ** 2 + ((j - cy) / ry) ** 2 <= 1:
                    self.dot(i, j, c(i, j) if callable(c) else c)

    def slab(self, x, y, w, h, r, base=2):
        """튀어나온 판: 위·왼쪽 모서리는 밝고 아래·오른쪽은 어둡다"""
        self.rect(x, y, w, h, r[base])
        self.rect(x, y + h - 1, w, 1, r[base - 1])
        self.rect(x + w - 1, y, 1, h, r[base - 1])
        self.rect(x, y, w, 1, r[base + 1])
        self.rect(x, y, 1, h - 1, r[base + 1])

    def inset(self, x, y, w, h, r, base=2):
        """파인 판: 빛이 반대로 든다"""
        self.rect(x, y, w, h, r[base])
        self.rect(x, y, w, 1, r[base - 1])
        self.rect(x, y, 1, h, r[base - 1])
        self.rect(x, y + h - 1, w, 1, r[base + 1])

    def grain(self, x, y, w, h, r, base, seed, rate=0.14):
        """가로 나뭇결: 2~6칸짜리 짧은 줄"""
        rnd = random.Random(seed)
        for j in range(y, y + h):
            i = x + rnd.randrange(5)
            while i < x + w - 1:
                n = rnd.randint(2, 6)
                if rnd.random() < rate:
                    self.rect(i, j, min(n, x + w - i), 1, r[base + rnd.choice((-1, 1))])
                i += n + 2

    def outline(self, c=INK):
        src = self.im.copy().load()
        for y in range(self.h):
            for x in range(self.w):
                if src[x, y][3]:
                    continue
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    a, b = x + dx, y + dy
                    if 0 <= a < self.w and 0 <= b < self.h and src[a, b][3]:
                        self.px[x, y] = c
                        break

    def save(self, name, outline=True):
        if outline:
            self.outline()
        self.im.resize((self.w * S, self.h * S), Image.NEAREST).save(OUT / f"{name}.png", optimize=True)


def knob(a, x, y):
    a.dot(x, y, BRASS[3])
    a.dot(x, y + 1, BRASS[1])


def pull(a, x, y, w=4):
    a.rect(x, y, w, 1, BRASS[3])
    a.dot(x, y, BRASS[4])
    a.rect(x, y + 1, w, 1, BRASS[0])


def bed():
    """남색 누비이불 침대. 위쪽이 머리판, 아래가 발판"""
    a = Art(36, 55)
    # 머리판: 가운데가 둥글게 솟은 판자
    for x in range(1, 35):
        top = 1 + round(((x - 17.5) / 17) ** 2 * 4)
        a.rect(x, top, 1, 13 - top, WALNUT[2])
        a.dot(x, top, WALNUT[4])
        a.dot(x, top + 1, WALNUT[3])
    a.grain(4, 5, 28, 5, WALNUT, 2, 1)
    for x in (1, 32):
        a.slab(x, 4, 3, 48, WALNUT, 2)
        a.rect(x, 3, 3, 1, BRASS[3])
    # 매트리스와 베개
    a.rect(4, 10, 28, 40, IVORY[3])
    a.rect(4, 10, 28, 1, IVORY[1])
    for x in (5, 19):
        a.slab(x, 11, 12, 7, IVORY, 3)
        a.rect(x + 3, 14, 5, 1, IVORY[2])
        a.dot(x + 8, 13, IVORY[2])
        for cx, cy in ((x, 11), (x + 11, 11), (x, 17), (x + 11, 17)):
            a.dot(cx, cy, IVORY[2])
    a.rect(4, 18, 28, 2, IVORY[2])
    # 접힌 이불깃
    a.rect(3, 20, 30, 4, IVORY[4])
    a.rect(3, 23, 30, 1, IVORY[2])
    a.rect(3, 21, 30, 1, NAVY[3])
    # 누비이불: 마름모 바느질
    for y in range(24, 50):
        for x in range(3, 33):
            u, v = x - 3, y - 24
            seam = (u + v) % 10 == 0 or (u - v) % 10 == 0
            lit = (u + v) % 10 == 1 or (u - v) % 10 == 9
            a.dot(x, y, NAVY[1] if seam else NAVY[3] if lit else NAVY[2])
    a.rect(3, 24, 30, 1, NAVY[1])
    a.rect(3, 24, 1, 26, NAVY[3])
    a.rect(32, 24, 1, 26, NAVY[1])
    # 발판
    a.slab(1, 48, 34, 5, WALNUT, 2)
    a.grain(3, 49, 30, 3, WALNUT, 2, 2)
    a.rect(1, 48, 34, 1, WALNUT[4])
    a.rect(2, 53, 3, 1, WALNUT[0])
    a.rect(31, 53, 3, 1, WALNUT[0])
    a.save("bed")


def sofa():
    """단추 박힌 짙은 초록 가죽 소파"""
    a = Art(60, 28)
    a.slab(5, 1, 50, 14, GREEN, 2)
    for x in (4, 55):  # 등받이 끝을 둥글게
        a.rect(x, 3, 1, 12, GREEN[1])
    a.rect(6, 1, 48, 2, GREEN[4])
    a.rect(6, 3, 48, 1, GREEN[3])
    for j, y in enumerate((6, 10)):
        for x in range(10 + j * 4, 52, 8):
            a.dot(x, y, GREEN[0])
            for dx, dy in ((-1, -1), (1, -1), (-1, 1), (1, 1)):
                a.dot(x + dx, y + dy, GREEN[1])
            a.dot(x, y + 1, GREEN[3])
    for i in range(3):  # 방석 셋
        x = 9 + i * 14
        a.slab(x, 14, 14, 6, GREEN, 3)
        a.rect(x + 1, 14, 12, 1, GREEN[4])
        a.rect(x, 19, 14, 1, GREEN[1])
    a.slab(8, 20, 44, 4, GREEN, 2)
    for x in (1, 51):  # 말린 팔걸이
        a.slab(x, 10, 8, 14, GREEN, 2)
        a.oval(x + 3.5, 11.5, 3.6, 2.6, GREEN[3])
        a.oval(x + 3.5, 11.5, 1.6, 1, GREEN[1])
        a.rect(x + 1, 9, 5, 1, GREEN[4])
        for y in range(16, 23, 2):
            a.dot(x + 1, y, BRASS[3])
    for x in (3, 54):
        a.rect(x, 24, 3, 3, WALNUT[2])
        a.rect(x, 26, 3, 1, WALNUT[0])
    a.save("sofa")


def sofa_side():
    """오른쪽 벽에 붙은 소파 (왼쪽을 본다). 왼쪽 벽이면 게임이 뒤집는다"""
    a = Art(24, 62)
    a.slab(14, 3, 9, 50, GREEN, 2)
    a.rect(14, 3, 3, 50, GREEN[3])
    a.rect(18, 2, 5, 52, GREEN[2])
    a.rect(18, 2, 1, 52, GREEN[4])
    for y in range(12, 50, 7):
        a.dot(15, y, GREEN[0])
        a.dot(15, y + 1, GREEN[4])
    for i in range(3):
        y = 11 + i * 12
        a.slab(3, y, 11, 12, GREEN, 3)
        a.rect(3, y + 11, 11, 1, GREEN[1])
    a.rect(1, 11, 2, 38, GREEN[1])
    for y, h in ((2, 9), (46, 12)):
        a.slab(1, y, 20, h, GREEN, 2)
        a.rect(2, y, 18, 3, GREEN[4 if y < 9 else 3])
        a.rect(2, y + 3, 18, 1, GREEN[1])
    for x in range(3, 20, 3):
        a.dot(x, 55, BRASS[3])
    for x in (2, 18):
        a.rect(x, 58, 3, 3, WALNUT[1])
    a.save("sofa_side")


def bookshelf():
    """두 칸짜리 책장. 책마다 폭·높이·색이 다르다"""
    rnd = random.Random(7)
    a = Art(60, 44)
    a.slab(1, 1, 58, 42, WALNUT, 2)
    a.rect(0, 1, 60, 3, WALNUT[3])
    a.rect(0, 1, 60, 1, WALNUT[4])
    a.rect(0, 4, 60, 1, WALNUT[0])
    a.grain(2, 2, 56, 2, WALNUT, 3, 3)
    colors = [WINE, NAVY, GREEN, OAK, CLAY, IVORY, STEEL]
    for bay in (3, 31):
        for row in range(3):
            y = 6 + row * 11
            a.rect(bay, y, 26, 9, WALNUT[0])
            a.rect(bay, y, 26, 1, INK)
            x = bay + rnd.randrange(2)
            while x < bay + 24:
                kind = rnd.random()
                if kind < 0.1:
                    x += 2
                    continue
                if kind < 0.2 and x < bay + 18:  # 눕혀 쌓은 책
                    for k in range(rnd.randint(2, 3)):
                        r = rnd.choice(colors)
                        a.rect(x, y + 8 - k * 2 - 1, 6 - k, 2, r[2])
                        a.rect(x, y + 8 - k * 2 - 1, 6 - k, 1, r[3])
                    x += 7
                    continue
                w, h, r = rnd.randint(1, 3), rnd.randint(6, 8), rnd.choice(colors)
                w = min(w, bay + 26 - x)
                a.rect(x, y + 9 - h, w, h, r[2])
                a.rect(x, y + 9 - h, 1, h, r[3])
                if w > 1:
                    a.rect(x, y + 9 - h + 2, w, 1, BRASS[3] if rnd.random() < 0.4 else r[1])
                x += w
            a.rect(bay - 1, y + 9, 28, 1, WALNUT[4])
            a.rect(bay - 1, y + 10, 28, 1, WALNUT[1])
    a.rect(1, 39, 58, 3, WALNUT[1])
    a.rect(1, 39, 58, 1, WALNUT[3])
    a.save("bookshelf")


def tv():
    """다리 달린 장식장 위의 옛날 브라운관 TV"""
    a = Art(40, 36)
    for i in range(3):  # 낮게 눕힌 토끼 귀 안테나
        a.rect(17 - i * 2, 3 - i, 2, 1, STEEL[3])
        a.rect(21 + i * 2, 3 - i, 2, 1, STEEL[4])
    a.slab(5, 4, 30, 19, OAK, 2)
    a.rect(5, 4, 30, 1, OAK[4])
    a.grain(6, 5, 28, 1, OAK, 3, 4)
    a.rect(7, 6, 20, 15, INK)
    for y in range(7, 20):
        for x in range(8, 26):
            corner = (x in (8, 25)) and (y in (7, 19))
            a.dot(x, y, INK if corner else GLASS[1] if y % 2 else GLASS[0])
    for k in range(5):
        a.rect(10 + k, 13 - k, 2, 1, GLASS[3])
    a.rect(10, 9, 2, 1, GLASS[4])
    for y in (7, 12):  # 채널 손잡이
        a.oval(30.5, y + 1.5, 1.8, 1.8, BRASS[2])
        a.dot(30, y + 1, BRASS[4])
    for y in range(16, 21, 2):
        a.rect(29, y, 4, 1, OAK[0])
    a.slab(1, 23, 38, 9, WALNUT, 2)
    a.rect(1, 23, 38, 2, WALNUT[4])
    a.rect(1, 25, 38, 1, WALNUT[1])
    for x in (3, 21):
        a.inset(x, 27, 16, 4, WALNUT, 2)
        pull(a, x + 6, 28)
    for x in (3, 34):
        a.rect(x, 32, 2, 3, WALNUT[1])
    a.save("tv")


def wardrobe():
    """문 둘에 거울 하나 달린 옷장"""
    a = Art(48, 42)
    for x in range(1, 47):  # 물결 모양 윗장식
        top = 1 + (abs(x - 23.5) > 7) + (abs(x - 23.5) > 13)
        a.rect(x, top, 1, 6 - top, WALNUT[3])
        a.dot(x, top, WALNUT[4])
    a.rect(1, 5, 46, 1, WALNUT[1])
    a.dot(23, 3, BRASS[3])
    a.dot(24, 3, BRASS[3])
    a.slab(2, 6, 44, 30, WALNUT, 2)
    a.grain(3, 7, 42, 28, WALNUT, 2, 5, 0.06)
    for x in (4, 34):
        a.inset(x, 9, 10, 12, WALNUT, 2)
        a.slab(x + 2, 11, 6, 8, WALNUT, 2)
        a.inset(x, 23, 10, 10, WALNUT, 2)
        a.slab(x + 2, 25, 6, 6, WALNUT, 2)
    a.rect(16, 8, 16, 26, WALNUT[0])  # 거울
    for y in range(9, 33):
        for x in range(17, 31):
            t = (x - 17) + (y - 9) // 2
            a.dot(x, y, GLASS[3] if t in (5, 6, 7) else GLASS[4] if t == 9 else GLASS[2] if y < 24 else GLASS[1])
    a.rect(16, 8, 16, 1, BRASS[3])
    a.rect(16, 33, 16, 1, BRASS[1])
    knob(a, 14, 21)
    knob(a, 33, 21)
    a.slab(1, 35, 46, 4, WALNUT, 2)
    for x in (2, 43):
        a.rect(x, 39, 3, 2, WALNUT[0])
    a.save("wardrobe")


def dresser():
    """서랍 여섯 칸 서랍장, 위에 향수병 셋"""
    a = Art(36, 36)
    for x, r, h in ((8, WINE, 4), (12, BRASS, 5), (16, GLASS, 3)):
        a.rect(x, 7 - h, 3, h, r[3])
        a.dot(x, 7 - h, r[4])
        a.dot(x + 1, 6 - h, BRASS[2])
    a.rect(24, 5, 8, 2, IVORY[3])
    a.rect(1, 7, 34, 4, OAK[3])
    a.rect(1, 7, 34, 1, OAK[4])
    a.grain(2, 8, 32, 3, OAK, 3, 6)
    a.slab(2, 11, 32, 21, OAK, 2)
    a.rect(2, 11, 32, 1, OAK[0])
    for j in range(3):
        for i in range(2):
            x, y = 4 + i * 15, 13 + j * 6
            a.slab(x, y, 13, 5, OAK, 2)
            a.rect(x, y + 5, 13, 1, OAK[0])
            pull(a, x + 5, y + 2, 3)
    for x in (3, 30):
        a.rect(x, 32, 3, 3, OAK[0])
    a.save("dresser")


def nightstand():
    """갓등이 놓인 협탁"""
    a = Art(17, 30)
    for y in range(1, 9):
        half = 2 + y // 2
        a.rect(8 - half, y, half * 2 + 1, 1, IVORY[3])
        a.dot(8 - half, y, IVORY[4])
        a.dot(8 + half, y, BRASS[3])
    a.rect(2, 8, 13, 1, BRASS[2])
    a.rect(8, 9, 1, 4, BRASS[2])
    a.rect(6, 13, 5, 2, BRASS[1])
    a.rect(6, 13, 4, 1, BRASS[3])
    a.rect(1, 15, 15, 4, WALNUT[3])
    a.rect(1, 15, 15, 1, WALNUT[4])
    a.rect(4, 15, 9, 1, BRASS[4])  # 등불이 닿은 자리
    a.slab(2, 19, 13, 8, WALNUT, 2)
    a.rect(2, 19, 13, 1, WALNUT[0])
    a.inset(4, 21, 9, 5, WALNUT, 2)
    knob(a, 8, 23)
    for x in (2, 13):
        a.rect(x, 27, 2, 2, WALNUT[0])
    a.save("nightstand")


def table():
    """체크무늬 식탁보를 덮은 식탁과 찻잔 둘"""
    a = Art(42, 28)
    for x in (4, 35):
        a.rect(x, 20, 3, 7, WALNUT[1])
        a.rect(x, 20, 1, 7, WALNUT[3])
    a.slab(1, 1, 40, 18, OAK, 3)
    a.grain(2, 2, 38, 16, OAK, 3, 8, 0.08)
    a.rect(1, 18, 40, 3, OAK[1])
    a.rect(1, 18, 40, 1, OAK[2])
    for y in range(1, 23):  # 가운데를 가로지르는 천
        for x in range(12, 30):
            band = ((x - 12) // 3 % 2) + (y // 3 % 2)
            c = (IVORY[4], WINE[4], WINE[3])[band]
            if y > 18:
                c = (IVORY[2], WINE[3], WINE[2])[band]
            a.dot(x, y, c)
    for x in range(12, 30, 2):
        a.dot(x, 23, IVORY[2])
    for cx, cy in ((7, 10), (35, 8)):
        a.oval(cx, cy + 1, 3.6, 2.4, IVORY[2])
        a.oval(cx, cy, 3.4, 2.2, IVORY[4])
        a.rect(cx - 1, cy - 1, 3, 2, CLAY[1])
        a.rect(cx + 3, cy, 2, 1, IVORY[3])
    a.oval(20.5, 9.5, 3.6, 3.2, GLASS[2])  # 꽃병
    a.oval(20, 9, 1.8, 1.6, GLASS[4])
    for x, y, c in ((18, 7, WINE[2]), (21, 5, BRASS[3]), (23, 8, WINE[2]), (20, 8, LEAF[2])):
        a.rect(x, y, 2, 2, c)
    a.save("table")


def plant():
    """넓은 잎 고무나무 화분"""
    a = Art(16, 30)
    a.rect(7, 10, 2, 11, WALNUT[2])
    a.rect(7, 10, 1, 11, WALNUT[3])
    leaves = [(4, 15, 3.4, 1.8), (12, 14, 3.2, 1.8), (3.5, 10, 3, 2.2), (12, 9, 3, 2.4), (8, 11, 2.6, 2), (5, 5, 2.6, 2.6), (10.5, 4.5, 2.6, 2.6), (8, 3, 1.8, 2)]
    for i, (x, y, rx, ry) in enumerate(leaves):
        a.oval(x, y + 1, rx, ry, LEAF[0])
        a.oval(x, y, rx, ry, lambda i_, j, x=x, y=y: LEAF[3] if (i_ - x) + (j - y) * 2 < -1 else LEAF[2])
        a.rect(int(x - rx * 0.4), int(y), max(2, int(rx)), 1, LEAF[4] if i % 2 else LEAF[1])
    a.rect(3, 20, 10, 2, CLAY[4])
    a.rect(3, 21, 10, 1, CLAY[2])
    for y in range(22, 29):
        cut = (y - 22) // 3
        a.rect(4 + cut, y, 8 - cut * 2, 1, CLAY[2])
        a.dot(4 + cut, y, CLAY[4])
        a.dot(11 - cut, y, CLAY[1])
    a.rect(4, 24, 8, 1, CLAY[3])
    a.save("plant")


def rug():
    """가로로 긴 무늬 양탄자. 가운데 마름모와 양끝 술"""
    a = Art(60, 40)
    a.rect(2, 0, 56, 40, NAVY[1])
    a.rect(4, 2, 52, 36, BRASS[2])
    a.rect(5, 3, 50, 34, WINE[2])
    a.rect(8, 6, 44, 28, BRASS[2])
    a.rect(9, 7, 42, 26, NAVY[2])
    for i in range(6, 54, 4):  # 테두리 꽃
        for y in (4, 35):
            a.rect(i, y, 2, 1, BRASS[3])
    for j in range(8, 34, 4):
        for x in (6, 53):
            a.rect(x, j, 1, 2, BRASS[3])
    for y in range(7, 33):
        for x in range(9, 51):
            d = abs(x - 29.5) / 1.6 + abs(y - 19.5)
            if d < 12:
                a.dot(x, y, BRASS[3] if d > 11 else WINE[2] if d > 7 else BRASS[2] if d > 6 else NAVY[1] if d > 3 else IVORY[2])
            elif min(x - 9, 50 - x) + min(y - 7, 32 - y) < 6:
                a.dot(x, y, WINE[3])
            elif (x + y) % 6 == 0 and (x - y) % 6 == 0:
                a.dot(x, y, NAVY[3])
    for y in range(0, 40, 2):  # 술
        a.rect(0, y, 2, 1, IVORY[2])
        a.rect(58, y, 2, 1, IVORY[2])
    a.save("rug", outline=False)


def toilet():
    a = Art(18, 28)
    a.slab(2, 1, 14, 10, IVORY, 3)
    a.rect(1, 1, 16, 2, IVORY[4])
    a.rect(1, 3, 16, 1, IVORY[1])
    a.rect(3, 5, 3, 1, BRASS[3])
    a.oval(8.5, 16, 7, 6, IVORY[1])
    a.oval(8.5, 15, 7, 5.6, IVORY[4])
    a.oval(8.5, 15.4, 4.6, 3.6, IVORY[1])
    a.oval(8.5, 16, 3.8, 2.6, GLASS[3])
    a.rect(6, 15, 2, 1, GLASS[4])
    for y in range(21, 27):
        cut = 1 if y < 25 else 0
        a.rect(5 + cut, y, 8 - cut * 2, 1, IVORY[2])
        a.dot(5 + cut, y, IVORY[4])
        a.dot(12 - cut, y, IVORY[1])
    a.save("toilet")


def basin():
    """거울 달린 세면대"""
    a = Art(18, 38)
    a.oval(8.5, 7, 6.5, 6.5, BRASS[2])
    a.oval(8.5, 7, 5.4, 5.4, lambda x, y: GLASS[4] if x + y in (12, 13) else GLASS[3] if y < 8 else GLASS[2])
    a.rect(8, 15, 2, 4, STEEL[3])
    a.rect(8, 15, 1, 4, STEEL[4])
    for x in (5, 12):
        a.rect(x, 17, 2, 2, BRASS[3])
    a.rect(1, 19, 16, 7, IVORY[3])
    a.rect(1, 19, 16, 1, IVORY[4])
    a.oval(8.5, 21.6, 6, 2, IVORY[1])
    a.oval(8.5, 22, 5, 1.4, GLASS[3])
    a.dot(8, 22, INK)
    a.rect(2, 25, 14, 2, IVORY[2])
    a.rect(4, 27, 10, 1, IVORY[1])
    a.rect(6, 28, 6, 8, IVORY[3])
    a.rect(6, 28, 1, 8, IVORY[4])
    a.rect(10, 28, 2, 8, IVORY[1])
    a.rect(4, 35, 10, 2, IVORY[2])
    a.save("basin")


def fridge():
    """모서리가 둥근 크림색 냉장고"""
    a = Art(24, 44)
    a.slab(1, 1, 22, 40, IVORY, 3)
    for x, y in ((1, 1), (22, 1)):
        a.px[x, y] = (0, 0, 0, 0)
    a.rect(2, 1, 20, 2, IVORY[4])
    a.rect(19, 3, 3, 37, IVORY[2])
    a.rect(1, 14, 22, 1, IVORY[0])
    a.rect(1, 15, 22, 1, IVORY[4])
    for y, h in ((7, 5), (18, 9)):
        a.rect(4, y, 2, h, STEEL[3])
        a.rect(4, y, 1, h, STEEL[4])
        a.rect(4, y + h, 2, 1, IVORY[1])
    a.rect(10, 6, 7, 2, BRASS[2])
    a.rect(11, 19, 6, 7, IVORY[4])  # 메모와 자석
    a.rect(12, 21, 4, 1, STEEL[2])
    a.rect(12, 23, 3, 1, STEEL[2])
    a.dot(13, 19, WINE[3])
    a.dot(9, 30, NAVY[3])
    a.rect(2, 41, 20, 2, STEEL[0])
    a.save("fridge")


def counter():
    """돌 상판 조리대: 개수대, 도마, 서랍과 문"""
    a = Art(80, 34)
    a.rect(1, 6, 78, 9, STEEL[3])
    a.rect(1, 6, 78, 1, STEEL[4])
    rnd = random.Random(9)
    for _ in range(26):  # 대리석 결
        x, y = rnd.randrange(3, 74), rnd.randrange(8, 14)
        a.rect(x, y, rnd.randint(2, 4), 1, STEEL[4] if rnd.random() < 0.6 else STEEL[2])
    a.rect(1, 15, 78, 2, STEEL[2])
    a.rect(1, 17, 78, 1, INK)
    a.rect(10, 8, 18, 6, STEEL[1])  # 개수대
    a.rect(11, 9, 16, 5, STEEL[2])
    a.rect(11, 13, 16, 1, STEEL[3])
    a.rect(18, 3, 2, 6, STEEL[4])
    a.rect(18, 3, 5, 1, STEEL[4])
    a.rect(22, 4, 1, 2, STEEL[3])
    a.rect(40, 8, 13, 5, OAK[3])  # 도마와 빵칼
    a.rect(40, 12, 13, 1, OAK[1])
    a.rect(43, 10, 7, 1, STEEL[4])
    a.rect(50, 10, 2, 1, INK)
    for x, r in ((62, CLAY), (67, IVORY), (72, GREEN)):  # 양념통
        a.rect(x, 4, 4, 6, r[2])
        a.rect(x, 4, 1, 6, r[4])
        a.rect(x, 3, 4, 1, OAK[2])
    a.slab(2, 18, 76, 13, GREEN, 2)
    for i in range(5):
        x = 3 + i * 15
        if i == 2:
            for y in (19, 23, 27):
                a.slab(x, y, 14, 3, GREEN, 2)
                pull(a, x + 5, y + 1)
        else:
            a.slab(x, 19, 14, 11, GREEN, 2)
            a.inset(x + 2, 21, 10, 7, GREEN, 2)
            knob(a, x + (12 if i % 2 == 0 else 1), 24)
    a.rect(3, 31, 74, 2, GREEN[0])
    a.save("counter")


def stove():
    """화구 넷 달린 무쇠 가스레인지"""
    a = Art(28, 34)
    a.slab(2, 1, 24, 4, STEEL, 2)
    a.rect(1, 5, 26, 9, STEEL[1])
    a.rect(1, 5, 26, 1, STEEL[3])
    for x in (7.5, 19.5):
        for y in (7.5, 11.5):
            a.oval(x, y, 4, 1.7, INK)
            a.oval(x, y, 2, 0.8, STEEL[2])
    a.rect(17, 1, 6, 6, WINE[3])  # 주전자
    a.rect(17, 1, 1, 6, WINE[4])
    a.rect(23, 3, 2, 1, WINE[3])
    a.rect(18, 0, 4, 1, STEEL[4])
    a.slab(1, 14, 26, 17, STEEL, 2)
    a.rect(1, 14, 26, 4, STEEL[3])
    for x in range(4, 25, 5):
        a.rect(x, 15, 2, 2, INK)
        a.dot(x, 15, BRASS[3])
    a.rect(4, 19, 20, 1, STEEL[4])
    a.rect(4, 21, 20, 8, INK)
    a.rect(5, 22, 18, 6, GLASS[0])
    a.rect(6, 26, 16, 1, CLAY[2])
    a.rect(6, 23, 5, 1, GLASS[3])
    for x in (2, 23):
        a.rect(x, 31, 3, 2, STEEL[0])
    a.save("stove")


def washer():
    """둥근 문 세탁기"""
    a = Art(30, 36)
    a.rect(1, 1, 28, 6, STEEL[4])
    a.rect(1, 1, 28, 1, IVORY[4])
    a.slab(1, 7, 28, 26, STEEL, 3)
    a.rect(1, 7, 28, 6, STEEL[2])
    a.rect(1, 12, 28, 1, STEEL[1])
    a.rect(3, 9, 8, 2, STEEL[4])
    a.oval(15.5, 9.5, 1.8, 1.8, BRASS[3])
    a.rect(20, 9, 4, 2, GLASS[0])
    a.dot(21, 9, LEAF[4])
    a.dot(26, 9, WINE[4])
    a.oval(14.5, 22, 9, 9, STEEL[1])
    a.oval(14.5, 22, 8, 8, STEEL[4])
    a.oval(14.5, 22, 6.4, 6.4, GLASS[1])
    a.oval(14.5, 24.5, 5.4, 3.4, lambda x, y: IVORY[3] if (x + y) % 7 < 3 else NAVY[3])
    for k in range(4):
        a.rect(10 + k, 20 - k, 2, 1, GLASS[4])
    a.rect(23, 21, 2, 4, STEEL[1])
    for x in (2, 25):
        a.rect(x, 33, 3, 2, STEEL[0])
    a.save("washer")


def cabinet():
    """유리문 안에 그릇이 보이는 장식장"""
    a = Art(32, 39)
    a.rect(1, 1, 30, 3, OAK[3])
    a.rect(1, 1, 30, 1, OAK[4])
    a.rect(1, 4, 30, 1, OAK[0])
    a.slab(2, 5, 28, 30, OAK, 2)
    a.grain(3, 6, 26, 28, OAK, 2, 11, 0.05)
    for x in (4, 17):
        a.rect(x, 7, 11, 16, OAK[0])
        a.rect(x + 1, 8, 9, 14, GLASS[1])
        for y in (13, 19):
            a.rect(x + 1, y, 9, 1, OAK[1])
        for k in range(3):
            a.oval(x + 2.5 + k * 3, 11, 1.4, 1.8, (IVORY[3], NAVY[4], IVORY[4])[k])
        a.rect(x + 2, 16, 3, 3, (CLAY[3], BRASS[2])[x > 9])
        a.rect(x + 6, 15, 3, 4, (IVORY[3], GREEN[4])[x > 9])
        for k in range(5):
            a.dot(x + 4 + k, 18 - k, GLASS[4])
            a.dot(x + 5 + k, 18 - k, GLASS[3])
        a.slab(x, 25, 11, 9, OAK, 2)
        a.inset(x + 2, 27, 7, 5, OAK, 2)
    knob(a, 14, 15)
    knob(a, 17, 15)
    knob(a, 13, 29)
    knob(a, 18, 29)
    a.rect(2, 24, 28, 1, OAK[4])
    a.slab(1, 34, 30, 3, OAK, 2)
    a.save("cabinet")


def cabinet_side():
    """오른쪽 벽에 붙은 장식장의 옆판 (왼쪽을 본다). 왼쪽 벽이면 게임이 뒤집는다"""
    a = Art(18, 56)
    a.rect(1, 1, 16, 20, OAK[3])  # 윗면
    a.rect(1, 1, 16, 1, OAK[4])
    a.rect(1, 1, 1, 20, OAK[4])
    a.grain(2, 3, 14, 17, OAK, 3, 12, 0.12)
    a.rect(1, 20, 16, 1, OAK[1])
    a.slab(2, 21, 15, 32, OAK, 2)
    a.grain(3, 23, 13, 28, OAK, 2, 13, 0.08)
    a.inset(5, 24, 9, 11, OAK, 2)
    a.inset(5, 38, 9, 11, OAK, 2)
    a.rect(2, 21, 1, 32, OAK[4])
    a.slab(1, 52, 16, 3, OAK, 2)
    a.save("cabinet_side")


def chair():
    """붉은 방석 나무 의자 (앞모습)"""
    a = Art(14, 22)
    a.rect(2, 1, 10, 2, WALNUT[4])
    a.rect(2, 2, 10, 1, WALNUT[3])
    for x in (2, 11):
        a.rect(x, 2, 1, 10, WALNUT[3])
    for x in (4, 6, 7, 9):
        a.rect(x, 3, 1, 8, WALNUT[2])
    a.rect(2, 7, 10, 1, WALNUT[3])
    a.rect(1, 11, 12, 4, WINE[3])
    a.rect(1, 11, 12, 1, WINE[4])
    a.rect(1, 14, 12, 1, WINE[2])
    a.rect(1, 15, 12, 1, WALNUT[2])
    for x in (1, 11):
        a.rect(x, 16, 2, 5, WALNUT[2])
        a.rect(x, 16, 1, 5, WALNUT[3])
    a.rect(3, 18, 8, 1, WALNUT[1])
    a.save("chair")


def elevator():
    """황동 장식 엘리베이터 문"""
    a = Art(44, 40)
    a.slab(0, 0, 44, 40, BRASS, 1)
    a.rect(3, 3, 38, 37, INK)
    for x in (4, 22):
        a.slab(x, 4, 18, 36, STEEL, 2)
        for k in range(5):  # 부챗살 무늬
            for y in range(6, 36):
                if x == 4:
                    i = 21 - round((y - 6) * k * 0.13) - 1
                else:
                    i = 22 + round((y - 6) * k * 0.13)
                if x < i < x + 17:
                    a.dot(i, y, BRASS[3] if k % 2 == 0 else STEEL[3])
        a.rect(x + 2, 36, 14, 1, BRASS[2])
    a.rect(21, 4, 1, 36, INK)
    a.rect(22, 4, 1, 36, INK)
    a.save("elevator", outline=False)


for draw in (bed, sofa, sofa_side, bookshelf, tv, wardrobe, dresser, nightstand, table, plant, rug, toilet, basin,
             fridge, counter, stove, washer, cabinet, cabinet_side, chair, elevator):
    draw()
print("저장:", OUT)

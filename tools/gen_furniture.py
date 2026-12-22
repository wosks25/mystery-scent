"""
추리게임: 향수 — 가구 그림 생성기 (위에서 내려다본 픽셀 아트, 외부 이미지 없음)
실행: python tools/gen_furniture.py   (Pillow 필요)
출력: client/public/assets/furn_<종류>.png
크기는 shared/src/furniture.ts 의 FURNITURE_KINDS(w, h, 회전 0 기준)와 같아야 한다.
회전 0 = 등이 위쪽 벽에 붙고 앞이 아래쪽을 본다.
"""
import random
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

OUT = Path(__file__).resolve().parent.parent / "client" / "public" / "assets"
OUT.mkdir(parents=True, exist_ok=True)
rnd = random.Random(11)
LINE = (18, 16, 22, 255)


def c(rgb, a=255):
    return tuple(rgb) + (a,)


def sh(rgb, d):
    return tuple(max(0, min(255, v + d)) for v in rgb[:3])


def box(d, x0, y0, x1, y1, base, outline=True, bevel=True):
    d.rectangle([x0, y0, x1, y1], fill=c(base), outline=LINE if outline else None)
    if bevel and x1 - x0 > 4 and y1 - y0 > 4:
        d.line([x0 + 1, y0 + 1, x1 - 1, y0 + 1], fill=c(sh(base, 28)))
        d.line([x0 + 1, y0 + 1, x0 + 1, y1 - 1], fill=c(sh(base, 16)))
        d.line([x0 + 1, y1 - 1, x1 - 1, y1 - 1], fill=c(sh(base, -30)))


def save(name, w, h, fn):
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    fn(ImageDraw.Draw(im), w, h)
    im.save(OUT / f"furn_{name}.png")


WOOD = (126, 84, 52)
WOOD_D = (92, 60, 38)
METAL = (130, 138, 150)
WHITE = (222, 226, 232)


def bed(d, w, h, frame=WOOD, sheet=(206, 196, 226), blanket=(76, 98, 150)):
    box(d, 0, 0, w - 1, h - 1, frame)
    box(d, 3, 4, w - 4, h - 4, sheet, bevel=False)
    box(d, 8, 8, w - 9, 26, WHITE)  # 베개
    box(d, 3, 34, w - 4, h - 4, blanket, bevel=False)
    for y in range(42, h - 6, 10):
        d.line([5, y, w - 6, y], fill=c(sh(blanket, -18)))
    d.line([3, 34, w - 4, 34], fill=c(sh(blanket, 30)))


def nightstand(d, w, h):
    box(d, 0, 0, w - 1, h - 1, WOOD)
    d.ellipse([w // 2 - 8, 6, w // 2 + 8, 22], fill=c((250, 224, 140)), outline=LINE)
    d.ellipse([w // 2 - 3, 11, w // 2 + 3, 17], fill=c((255, 246, 200)))


def wardrobe(d, w, h):
    box(d, 0, 0, w - 1, h - 1, WOOD_D)
    d.line([w // 2, 2, w // 2, h - 3], fill=LINE)
    for x in (w // 2 - 6, w // 2 + 4):
        d.rectangle([x, h // 2 - 4, x + 2, h // 2 + 4], fill=c((220, 190, 110)))


def dresser(d, w, h):
    box(d, 0, 0, w - 1, h - 1, WOOD)
    for x in range(6, w - 6, (w - 12) // 3):
        d.rectangle([x, h - 10, x + 12, h - 7], fill=c((220, 190, 110)))
    d.rectangle([6, 5, 20, 14], fill=c((180, 200, 220)), outline=LINE)  # 거울 액자


def desk(d, w, h):
    box(d, 0, 0, w - 1, h - 1, WOOD)
    box(d, 8, 6, 34, 22, (40, 44, 56))  # 노트북/모니터
    d.rectangle([11, 9, 31, 19], fill=c((90, 140, 190)))
    box(d, 44, 10, 70, 30, WHITE, bevel=False)  # 종이
    for y in (14, 18, 22, 26):
        d.line([47, y, 66, y], fill=c((150, 150, 160)))
    d.line([w - 18, 8, w - 8, 18], fill=c((30, 30, 40)), width=2)  # 펜


def chair(d, w, h):
    box(d, 2, 2, w - 3, h - 3, WOOD_D)
    box(d, 2, 2, w - 3, 8, sh(WOOD_D, -14))


def tv(d, w, h):
    box(d, 0, 0, w - 1, h - 1, (30, 30, 36))
    d.rectangle([4, 4, w - 5, h - 6], fill=c((52, 70, 96)))
    d.line([6, 6, w // 3, 6], fill=c((120, 150, 190)))


def sofa(d, w, h, col=(124, 52, 60)):
    box(d, 0, 0, w - 1, h - 1, sh(col, -20))
    box(d, 0, 0, w - 1, 14, sh(col, -36))  # 등받이
    box(d, 0, 0, 12, h - 1, sh(col, -30))
    box(d, w - 13, 0, w - 1, h - 1, sh(col, -30))
    for i in range(3):
        x0 = 14 + i * (w - 28) // 3
        box(d, x0, 16, x0 + (w - 28) // 3 - 2, h - 4, col)


def table(d, w, h):
    box(d, 0, 0, w - 1, h - 1, WOOD)
    d.ellipse([w // 2 - 18, h // 2 - 8, w // 2 - 6, h // 2 + 4], fill=c(WHITE), outline=LINE)
    d.ellipse([w // 2 + 6, h // 2 - 4, w // 2 + 18, h // 2 + 8], fill=c(WHITE), outline=LINE)


def round_table(d, w, h):
    d.ellipse([0, 0, w - 1, h - 1], fill=c(WOOD), outline=LINE)
    d.ellipse([4, 4, w - 5, h - 5], outline=c(sh(WOOD, 24)))
    d.ellipse([w // 2 - 8, h // 2 - 8, w // 2 + 8, h // 2 + 8], fill=c(WHITE), outline=LINE)


def bookshelf(d, w, h):
    box(d, 0, 0, w - 1, h - 1, WOOD_D)
    x = 3
    while x < w - 4:
        bw = rnd.randint(4, 8)
        col = rnd.choice([(150, 50, 50), (60, 90, 150), (60, 120, 80), (180, 150, 70), (110, 70, 140), (200, 200, 190)])
        d.rectangle([x, 3, x + bw - 1, h - 4], fill=c(col))
        d.line([x, 3, x, h - 4], fill=c(sh(col, -40)))
        x += bw + rnd.randint(0, 1)


def fridge(d, w, h):
    box(d, 0, 0, w - 1, h - 1, WHITE)
    d.line([2, h // 3, w - 3, h // 3], fill=LINE)
    d.rectangle([w - 9, 6, w - 6, h // 3 - 4], fill=c(METAL))


def counter(d, w, h):
    box(d, 0, 0, w - 1, h - 1, (170, 170, 176))
    d.rectangle([2, 2, w - 3, 10], fill=c((140, 140, 148)))
    box(d, 12, 14, 52, h - 8, (210, 200, 170), bevel=False)  # 도마
    for i in range(4):
        d.line([18 + i * 8, 18, 22 + i * 8, h - 12], fill=c((150, 130, 100)))


def stove(d, w, h):
    box(d, 0, 0, w - 1, h - 1, (60, 62, 70))
    for cx, cy in ((14, 13), (w - 15, 13), (14, h - 13), (w - 15, h - 13)):
        d.ellipse([cx - 8, cy - 8, cx + 8, cy + 8], outline=c((150, 150, 160)), width=2)


def toilet(d, w, h):
    box(d, 4, 0, w - 5, 12, WHITE)
    d.ellipse([3, 10, w - 4, h - 1], fill=c(WHITE), outline=LINE)
    d.ellipse([9, 16, w - 10, h - 7], fill=c((170, 200, 220)))


def partition(d, w, h):
    box(d, 0, 0, w - 1, h - 1, (150, 160, 176), bevel=False)


def basin(d, w, h):
    box(d, 0, 0, w - 1, h - 1, (200, 206, 214))
    d.rectangle([4, 0, w - 5, 4], fill=c((150, 190, 220)))  # 거울 가장자리
    d.ellipse([10, 9, w - 11, h - 5], fill=c((160, 190, 210)), outline=LINE)
    d.rectangle([w // 2 - 2, 4, w // 2 + 2, 12], fill=c(METAL))


def shelf(d, w, h):
    box(d, 0, 0, w - 1, h - 1, (98, 104, 116))
    x = 4
    while x < w - 10:
        bw = rnd.randint(10, 22)
        col = rnd.choice([(150, 120, 80), (170, 140, 90), (120, 100, 70), (90, 120, 140)])
        box(d, x, 4, x + bw, h - 6, col, bevel=False)
        x += bw + rnd.randint(2, 6)


def crate(d, w, h):
    box(d, 0, 0, w - 1, h - 1, (160, 118, 70))
    d.line([2, 2, w - 3, h - 3], fill=c((110, 78, 44)), width=2)
    d.line([w - 3, 2, 2, h - 3], fill=c((110, 78, 44)), width=2)
    d.rectangle([3, 3, w - 4, h - 4], outline=c((120, 86, 50)))


def cabinet(d, w, h):
    box(d, 0, 0, w - 1, h - 1, METAL)
    for x in range(4, w - 4, 20):
        box(d, x, 4, x + 16, h - 6, sh(METAL, 10), bevel=False)
        d.rectangle([x + 6, h - 12, x + 10, h - 9], fill=c((60, 60, 70)))


def med_cabinet(d, w, h):
    box(d, 0, 0, w - 1, h - 1, WHITE)
    d.line([w // 2, 2, w // 2, h - 3], fill=LINE)
    d.rectangle([w // 4 - 2, 7, w // 4 + 2, h - 8], fill=c((210, 40, 50)))
    d.rectangle([w // 4 - 7, h // 2 - 2, w // 4 + 7, h // 2 + 2], fill=c((210, 40, 50)))


def hospital_bed(d, w, h):
    bed(d, w, h, frame=METAL, sheet=(236, 240, 246), blanket=(150, 196, 200))


def safe(d, w, h):
    box(d, 0, 0, w - 1, h - 1, (64, 68, 78))
    d.ellipse([w // 2 - 9, h // 2 - 9, w // 2 + 9, h // 2 + 9], fill=c((150, 150, 160)), outline=LINE)
    d.line([w // 2, h // 2, w // 2 + 6, h // 2 - 5], fill=LINE, width=2)


def plant(d, w, h):
    d.ellipse([4, 4, w - 5, h - 5], fill=c((150, 90, 60)), outline=LINE)
    for _ in range(9):
        x, y = rnd.randint(4, w - 10), rnd.randint(2, h - 10)
        d.ellipse([x, y, x + 9, y + 9], fill=c(rnd.choice([(60, 140, 70), (40, 110, 60), (90, 170, 90)])))


def car(d, w, h):
    col = rnd.choice([(170, 50, 50), (60, 90, 160), (200, 200, 205), (40, 40, 46)])
    d.rounded_rectangle([0, 0, w - 1, h - 1], 14, fill=c(col), outline=LINE)
    d.rounded_rectangle([8, 30, w - 9, 60], 6, fill=c((60, 80, 110)), outline=LINE)  # 앞유리
    d.rounded_rectangle([8, h - 44, w - 9, h - 26], 6, fill=c((60, 80, 110)), outline=LINE)
    d.rectangle([10, 62, w - 11, h - 46], fill=c(sh(col, 18)))
    for y in (6, h - 9):
        d.rectangle([6, y, 16, y + 3], fill=c((250, 230, 150)))
        d.rectangle([w - 17, y, w - 7, y + 3], fill=c((250, 230, 150)))


def fountain(d, w, h):
    d.ellipse([0, 0, w - 1, h - 1], fill=c((150, 146, 140)), outline=LINE)
    d.ellipse([12, 12, w - 13, h - 13], fill=c((70, 130, 170)))
    for r in (60, 40):
        d.ellipse([w // 2 - r, h // 2 - r, w // 2 + r, h // 2 + r], outline=c((140, 190, 220)))
    d.ellipse([w // 2 - 18, h // 2 - 18, w // 2 + 18, h // 2 + 18], fill=c((170, 166, 160)), outline=LINE)
    d.ellipse([w // 2 - 7, h // 2 - 7, w // 2 + 7, h // 2 + 7], fill=c((200, 230, 250)))


def bench(d, w, h):
    box(d, 0, 0, w - 1, h - 1, (120, 80, 50))
    for y in (6, 13, 20):
        d.line([3, y, w - 4, y], fill=c((90, 58, 34)))


def vending(d, w, h):
    box(d, 0, 0, w - 1, h - 1, (180, 40, 50))
    d.rectangle([4, 4, w - 18, h - 8], fill=c((200, 220, 230)))
    for i in range(3):
        for j in range(3):
            d.rectangle([7 + i * 9, 7 + j * 8, 12 + i * 9, 11 + j * 8], fill=c(rnd.choice([(230, 120, 40), (60, 120, 200), (90, 180, 90)])))
    d.rectangle([w - 14, 8, w - 6, 14], fill=c((30, 30, 30)))


def reception(d, w, h):
    box(d, 0, 0, w - 1, h - 1, (110, 76, 54))
    box(d, 0, 0, w - 1, 12, (150, 110, 80))
    box(d, 20, 16, 50, 36, (40, 44, 56))
    d.rectangle([23, 19, 47, 31], fill=c((90, 140, 190)))
    d.ellipse([w - 34, 18, w - 22, 30], fill=c((220, 190, 110)), outline=LINE)  # 호출벨
    box(d, 70, 18, 110, 38, WHITE, bevel=False)


def locker(d, w, h):
    box(d, 0, 0, w - 1, h - 1, (80, 110, 130))
    for x in range(3, w - 3, 23):
        box(d, x, 3, x + 20, h - 5, (96, 128, 150), bevel=False)
        d.line([x + 4, h - 12, x + 4, h - 8], fill=LINE)


def cctv(d, w, h):
    box(d, 0, 0, w - 1, h - 1, (60, 60, 70))
    for i in range(3):
        x = 6 + i * 38
        box(d, x, 4, x + 32, 26, (30, 32, 40))
        d.rectangle([x + 3, 7, x + 29, 23], fill=c(rnd.choice([(50, 90, 70), (40, 60, 90), (20, 22, 26)])))
    box(d, 30, 30, 90, 40, (90, 90, 100), bevel=False)


def toolbox(d, w, h):
    box(d, 0, 0, w - 1, h - 1, (190, 50, 40))
    d.rectangle([w // 2 - 14, 4, w // 2 + 14, 9], fill=c((40, 40, 46)))
    d.line([4, h // 2, w - 5, h // 2], fill=c((140, 30, 24)))


def suitcase(d, w, h):
    d.rounded_rectangle([0, 0, w - 1, h - 1], 5, fill=c((70, 60, 110)), outline=LINE)
    d.rectangle([w // 2 - 8, 0, w // 2 + 8, 4], fill=c((30, 30, 36)))
    d.rectangle([6, h // 2 - 1, w - 7, h // 2 + 1], fill=c((200, 170, 90)))


def dryer(d, w, h):
    box(d, 0, 0, w - 1, h - 1, WHITE)
    d.rectangle([3, 3, w - 4, 10], fill=c((180, 186, 196)))
    d.ellipse([10, 14, w - 11, h - 7], fill=c((120, 130, 146)), outline=LINE, width=2)
    d.ellipse([18, 22, w - 19, h - 15], fill=c((170, 190, 210)))


def washer(d, w, h):
    dryer(d, w, h)
    d.ellipse([22, 26, w - 23, h - 19], fill=c((90, 140, 200)))


def breaker_box(d, w, h):
    box(d, 0, 0, w - 1, h - 1, (70, 74, 84))
    for x in range(5, w - 5, 8):
        d.rectangle([x, 6, x + 4, h - 7], fill=c((230, 200, 60)))


def fuse_box(d, w, h):
    box(d, 0, 0, w - 1, h - 1, (90, 60, 60))
    for x in range(5, w - 5, 9):
        d.rectangle([x, 5, x + 5, h - 6], fill=c((240, 80, 60)))


def mailbox(d, w, h):
    box(d, 0, 0, w - 1, h - 1, (140, 120, 80))
    for x in range(4, w - 4, 14):
        box(d, x, 4, x + 11, h - 6, (170, 150, 100), bevel=False)
        d.line([x + 2, h - 10, x + 8, h - 10], fill=LINE)


def water_tank(d, w, h):
    d.ellipse([0, 0, w - 1, h - 1], fill=c((120, 150, 170)), outline=LINE)
    for r in range(20, w // 2, 18):
        d.ellipse([w // 2 - r, h // 2 - r, w // 2 + r, h // 2 + r], outline=c((100, 130, 150)))
    d.rectangle([w // 2 - 6, 0, w // 2 + 6, h // 2], fill=c((90, 96, 104)))


def ac_unit(d, w, h):
    box(d, 0, 0, w - 1, h - 1, (190, 194, 200))
    d.ellipse([10, 6, w - 11, h - 7], fill=c((80, 86, 96)), outline=LINE)
    d.line([w // 2, 8, w // 2, h - 9], fill=c((150, 156, 166)), width=2)
    d.line([12, h // 2, w - 13, h // 2], fill=c((150, 156, 166)), width=2)


def panel(d, w, h):
    box(d, 0, 0, w - 1, h - 1, (120, 120, 90))
    d.polygon([(w // 2, 5), (w // 2 - 7, h - 6), (w // 2 + 7, h - 6)], fill=c((240, 200, 40)), outline=LINE)


def coffee_machine(d, w, h):
    box(d, 0, 0, w - 1, h - 1, (50, 46, 46))
    d.rectangle([6, 6, w - 7, 14], fill=c((150, 150, 160)))
    d.ellipse([w // 2 - 6, h - 16, w // 2 + 6, h - 4], fill=c(WHITE), outline=LINE)


def rug(d, w, h):
    d.rectangle([0, 0, w - 1, h - 1], fill=c((130, 70, 70), 170))
    d.rectangle([6, 6, w - 7, h - 7], outline=c((210, 170, 110), 190), width=2)
    d.rectangle([16, 16, w - 17, h - 17], outline=c((210, 170, 110), 120))


KINDS = {
    "bed": (72, 110, bed), "nightstand": (34, 32, nightstand), "wardrobe": (96, 40, wardrobe), "dresser": (72, 36, dresser),
    "desk": (96, 48, desk), "chair": (28, 28, chair), "tv": (80, 22, tv), "sofa": (120, 48, sofa), "table": (84, 56, table),
    "round_table": (60, 60, round_table), "bookshelf": (120, 32, bookshelf), "fridge": (48, 44, fridge), "counter": (160, 44, counter),
    "stove": (56, 44, stove), "toilet": (36, 44, toilet), "partition": (8, 96, partition), "basin": (56, 36, basin),
    "shelf": (120, 36, shelf), "crate": (44, 44, crate), "cabinet": (64, 36, cabinet), "med_cabinet": (80, 30, med_cabinet),
    "hospital_bed": (64, 110, hospital_bed), "safe": (46, 40, safe), "plant": (28, 28, plant), "car": (76, 150, car),
    "fountain": (200, 200, fountain), "bench": (100, 28, bench), "vending": (56, 40, vending), "reception": (180, 48, reception),
    "locker": (120, 36, locker), "cctv": (120, 44, cctv), "toolbox": (72, 40, toolbox), "suitcase": (56, 36, suitcase),
    "dryer": (56, 56, dryer), "mailbox": (120, 28, mailbox), "water_tank": (150, 150, water_tank), "ac_unit": (72, 56, ac_unit),
    "panel": (80, 28, panel), "coffee_machine": (48, 36, coffee_machine), "rug": (120, 80, rug),
    "washer": (60, 56, washer), "breaker_box": (44, 24, breaker_box), "fuse_box": (48, 24, fuse_box),
}


# ───── 향수·사죄 맵 가구 ─────
def school_desk(d, w, h):
    box(d, 0, 0, w - 1, h - 14, (170, 130, 86))
    d.rectangle([4, 4, w // 2, h - 20], fill=c((236, 232, 220)), outline=LINE)  # 공책
    box(d, 8, h - 12, w - 9, h - 1, METAL)  # 의자


def lectern(d, w, h):
    box(d, 0, 0, w - 1, h - 1, WOOD_D)
    box(d, 6, 5, w - 7, h - 12, WOOD)
    d.rectangle([w // 2 - 14, 9, w // 2 + 14, h - 16], fill=c((230, 226, 210)), outline=LINE)


def blackboard(d, w, h):
    box(d, 0, 0, w - 1, h - 1, (40, 72, 56), bevel=False)
    d.rectangle([0, 0, w - 1, h - 1], outline=c((150, 110, 70)), width=2)
    for x in range(14, w - 20, 34):
        d.line([x, 5, x + 16, 6], fill=c((220, 230, 220), 160))


def computer_desk(d, w, h):
    box(d, 0, 0, w - 1, h - 1, (160, 160, 168))
    box(d, w // 2 - 20, 3, w // 2 + 20, 16, (30, 34, 44))
    d.rectangle([w // 2 - 17, 5, w // 2 + 17, 14], fill=c((70, 140, 190)))
    box(d, w // 2 - 22, 22, w // 2 + 22, 30, (210, 212, 216), bevel=False)
    d.ellipse([w // 2 + 28, 22, w // 2 + 36, 32], fill=c(WHITE), outline=LINE)


def water_cooler(d, w, h):
    box(d, 2, 2, w - 3, h - 3, WHITE)
    d.ellipse([7, 5, w - 8, h - 8], fill=c((120, 180, 230), 220), outline=LINE)
    d.ellipse([12, 10, w - 13, h - 13], fill=c((180, 220, 250), 220))


def piano(d, w, h):
    box(d, 0, 0, w - 1, h - 1, (26, 22, 28))
    d.rectangle([4, h - 18, w - 5, h - 5], fill=c(WHITE), outline=LINE)
    for x in range(8, w - 6, 7):
        d.line([x, h - 18, x, h - 5], fill=LINE)
        if (x // 7) % 7 not in (2, 6):
            d.rectangle([x - 2, h - 18, x + 2, h - 11], fill=LINE)


def lab_table(d, w, h):
    box(d, 0, 0, w - 1, h - 1, (52, 58, 64))
    box(d, w // 2 - 14, h // 2 - 9, w // 2 + 14, h // 2 + 9, (180, 186, 196))  # 개수대
    for x, col in ((16, (120, 210, 140)), (30, (230, 120, 120)), (w - 26, (140, 160, 240))):
        d.ellipse([x, 10, x + 9, 19], fill=c(col, 220), outline=LINE)


def tree(d, w, h):
    d.ellipse([2, 2, w - 3, h - 3], fill=c((36, 84, 40)), outline=LINE)
    for _ in range(14):
        x, y = rnd.randint(8, w - 20), rnd.randint(8, h - 20)
        d.ellipse([x, y, x + 12, y + 12], fill=c((56 + rnd.randint(0, 30), 118, 52)))
    d.ellipse([w // 2 - 5, h // 2 - 5, w // 2 + 5, h // 2 + 5], fill=c((90, 62, 40)))


def stage(d, w, h):
    box(d, 0, 0, w - 1, h - 1, (110, 74, 46))
    for x in range(0, w, 20):
        d.line([x, 0, x, h], fill=c(sh((110, 74, 46), -24)))
    d.rectangle([0, 0, w - 1, 12], fill=c((140, 30, 40)), outline=LINE)
    for x in range(0, w, 12):
        d.line([x, 0, x + 6, 12], fill=c((100, 20, 30)))


def parasol(d, w, h):
    cx, cy, r = w // 2, h // 2, w // 2 - 2
    for i in range(8):
        col = (230, 80, 70) if i % 2 == 0 else (245, 240, 230)
        d.pieslice([cx - r, cy - r, cx + r, cy + r], i * 45, i * 45 + 45, fill=c(col), outline=LINE)
    d.ellipse([cx - 3, cy - 3, cx + 3, cy + 3], fill=c((60, 60, 60)))


def powder_keg(d, w, h):
    d.ellipse([2, 2, w - 3, h - 3], fill=c((112, 74, 44)), outline=LINE)
    d.ellipse([8, 8, w - 9, h - 9], outline=c((60, 60, 66)), width=3)
    d.ellipse([w // 2 - 7, h // 2 - 7, w // 2 + 7, h // 2 + 7], fill=c((40, 36, 34)))
    d.line([w // 2, h // 2, w // 2 + 12, h // 2 - 12], fill=c((220, 200, 160)), width=2)


def lifebuoy(d, w, h):
    d.ellipse([2, 2, w - 3, h - 3], fill=c((240, 100, 60)), outline=LINE)
    for a in (0, 90, 180, 270):
        d.pieslice([2, 2, w - 3, h - 3], a + 25, a + 65, fill=c(WHITE))
    d.ellipse([12, 12, w - 13, h - 13], fill=(0, 0, 0, 0), outline=LINE)


KINDS.update({
    "school_desk": (44, 38, school_desk), "lectern": (84, 40, lectern), "blackboard": (200, 14, blackboard),
    "computer_desk": (96, 44, computer_desk), "water_cooler": (36, 36, water_cooler), "piano": (110, 56, piano),
    "lab_table": (140, 56, lab_table), "tree": (64, 64, tree), "stage": (300, 90, stage), "parasol": (64, 64, parasol),
    "powder_keg": (48, 48, powder_keg), "lifebuoy": (40, 40, lifebuoy),
})


def mark_search(d, w, h, col=(250, 214, 90)):
    """파밍 지점 표시: 반짝이는 돋보기"""
    d.ellipse([1, 1, 12, 12], fill=c(col, 90), outline=c(col), width=2)
    d.line([10, 10, w - 2, h - 2], fill=c(col), width=3)


def mark_empty(d, w, h):
    mark_search(d, w, h, (120, 126, 140))


# ───── 폭발 연출 ─────
def fx_scorch():
    """그을린 바닥·벽지: 검은 재와 갈색 탄 자국, 잔불 점 (64x64 반복 무늬)"""
    S = 64
    im = Image.new("RGBA", (S, S), (14, 11, 10, 215))
    d = ImageDraw.Draw(im)
    r = random.Random(5)
    for _ in range(55):
        x, y, rr = r.randint(0, S), r.randint(0, S), r.randint(3, 10)
        col = r.choice([(30, 22, 17, 120), (6, 5, 5, 200), (22, 18, 16, 150), (36, 26, 18, 90)])
        for ox in (-S, 0, S):
            for oy in (-S, 0, S):
                d.ellipse([x + ox - rr, y + oy - rr, x + ox + rr, y + oy + rr], fill=col)
    im = im.filter(ImageFilter.GaussianBlur(1.6))
    d = ImageDraw.Draw(im)
    for _ in range(10):
        x, y = r.randint(0, S - 1), r.randint(0, S - 1)
        d.point([x, y], fill=(255, 120, 40, 210))
    for _ in range(25):
        x, y = r.randint(0, S - 1), r.randint(0, S - 1)
        d.point([x, y], fill=(120, 114, 108, 160))  # 흰 재
    im.save(OUT / "fx_scorch.png")


def fx_burn():
    """가구 위 탄 자국 (불규칙한 검은 얼룩)"""
    S = 48
    im = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    r = random.Random(9)
    for _ in range(18):
        rr = r.randint(5, 13)
        x, y = S // 2 + r.randint(-12, 12), S // 2 + r.randint(-12, 12)
        d.ellipse([x - rr, y - rr, x + rr, y + rr], fill=(10, 8, 8, r.randint(150, 230)))
    im.save(OUT / "fx_burn.png")


def fx_fire():
    """불길 3프레임 (각 20x28) 가로로 이어 붙인 스프라이트 시트"""
    W, H = 20, 28
    im = Image.new("RGBA", (W * 3, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    for f in range(3):
        ox = f * W
        sway = (-2, 0, 2)[f]
        d.polygon([(ox + 2, H - 2), (ox + W // 2 + sway, 2 + f), (ox + W - 2, H - 2)], fill=(230, 70, 20, 235))
        d.polygon([(ox + 5, H - 3), (ox + W // 2 + sway, 9 + f), (ox + W - 5, H - 3)], fill=(255, 170, 40, 245))
        d.polygon([(ox + 8, H - 3), (ox + W // 2 + sway // 2, 16), (ox + W - 8, H - 3)], fill=(255, 240, 150, 255))
    im.save(OUT / "fx_fire.png")


def fx_smoke():
    S = 32
    im = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    for rr, a in ((15, 70), (11, 110), (7, 140)):
        d.ellipse([S // 2 - rr, S // 2 - rr, S // 2 + rr, S // 2 + rr], fill=(70, 70, 74, a))
    im.save(OUT / "fx_smoke.png")


if __name__ == "__main__":
    fx_scorch()
    fx_burn()
    fx_fire()
    fx_smoke()
    for name, (w, h, fn) in KINDS.items():
        save(name, w, h, fn)
    for name, fn in (("mark_search", mark_search), ("mark_empty", mark_empty)):
        im = Image.new("RGBA", (18, 18), (0, 0, 0, 0))
        fn(ImageDraw.Draw(im), 18, 18)
        im.save(OUT / f"{name}.png")
    print("furniture ->", OUT, len(KINDS), "kinds")

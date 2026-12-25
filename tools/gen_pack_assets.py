"""
구매한 'Modern House Tile Set - With a horror twist' (ManicPixelDreamGirl) 팩에서 게임용 그림을 잘라 만든다.
원본 zip 은 art_src/ 에 두고 저장소에 올리지 않는다(재배포 금지). 잘라 만든 그림만 client/public/assets/pack/ 에 저장.
실행: python tools/gen_pack_assets.py
"""
import io
import zipfile
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "art_src" / "Modern_House_with_a_Horror_Twist_2.0.zip"
OUT = ROOT / "client" / "public" / "assets" / "pack"
OUT.mkdir(parents=True, exist_ok=True)
S = 2  # 16px 타일 → 게임 32px

_sheets = {}


def sheet(name):
    if name not in _sheets:
        with zipfile.ZipFile(SRC) as z:
            path = next(n for n in z.namelist() if n.endswith("/" + name) or n == name)
            _sheets[name] = Image.open(io.BytesIO(z.read(path))).convert("RGBA")
    return _sheets[name]


LIVING, BED, BATH, KITCHEN, CORR, BLOOD = (
    "Modern House Living Room 2.0.png",
    "Modern House Bedroom 2.0.png",
    "Modern House Bathroom 2.0.png",
    "Modern House Kitchen 2.0.png",
    "Corridor.png",
    "Blood spatter.png",
)


def cut(name, tx, ty, tw, th, trim=True):
    """타일 좌표(16px)로 잘라 투명 여백을 걷어낸다"""
    im = sheet(name).crop((tx * 16, ty * 16, (tx + tw) * 16, (ty + th) * 16))
    if trim and im.getbbox():
        im = im.crop(im.getbbox())
    return im


def up(im, s=S):
    return im.resize((im.width * s, im.height * s), Image.NEAREST)


# ───── 가구: 앞에서 본 그림 (회전하지 않고 세워서 그린다) ─────
# kind: (앞모습, 옆모습 또는 None, 가로로 이어 붙일지)
FURN = {
    "bed": (cut(BED, 3, 0, 3, 3), None, False),
    "sofa": (cut(LIVING, 0, 7, 3, 2), cut(LIVING, 6, 6, 1, 3), False),
    "bookshelf": (cut(LIVING, 18, 4, 3, 3), None, True),
    "tv": (cut(LIVING, 6, 15, 3, 3), None, False),
    "wardrobe": (cut(BED, 0, 6, 3, 3), None, False),
    "dresser": (cut(BED, 0, 9, 3, 3), None, False),
    "nightstand": (cut(BED, 0, 4, 2, 1), None, False),
    "table": (cut(KITCHEN, 6, 1, 3, 2), None, False),
    "plant": (cut(LIVING, 19, 1, 1, 2), None, False),
    "rug": (cut(LIVING, 15, 9, 3, 4), None, False),
    "toilet": (cut(BATH, 0, 3, 2, 2), cut(BATH, 1, 6, 2, 3), False),
    "basin": (cut(BATH, 3, 3, 2, 3), None, False),
    "fridge": (cut(KITCHEN, 0, 0, 2, 3), None, False),
    "counter": (cut(KITCHEN, 3, 1, 3, 2), None, True),
    "stove": (cut(KITCHEN, 2, 1, 1, 2), None, False),
    "washer": (cut(BATH, 9, 0, 2, 2), None, False),
    "cabinet": (cut(LIVING, 0, 14, 3, 4), None, False),
    "chair": (cut(KITCHEN, 9, 1, 1, 2), None, False),
}

for kind, (front, side, tile) in FURN.items():
    up(front).save(OUT / f"{kind}.png")
    if side is not None:
        up(side).save(OUT / f"{kind}_side.png")

# ───── 바닥: 가운데 한 칸(16px)을 2배로 → 반복 무늬 ─────
FLOORS = {
    "floor_wood": (LIVING, 0, 0, 3, 3),
    "floor_carpet_red": (LIVING, 4, 1, 1, 1),
    "floor_carpet_blue": (BED, 13, 13, 1, 1),
    "floor_tile": (BATH, 0, 0, 2, 2),
    "floor_tile_mint": (BATH, 0, 15, 2, 2),
    "floor_concrete": (CORR, 4, 5, 2, 2),
    "floor_hall": (CORR, 7, 5, 2, 2),
    "floor_wood_dark": (KITCHEN, 3, 6, 3, 3),
}
for key, (name, tx, ty, tw, th) in FLOORS.items():
    up(cut(name, tx, ty, tw, th, trim=False)).save(OUT / f"{key}.png")

# ───── 기타 ─────
# 깨끗한 유리 엘리베이터 문 (옆의 피 묻은 문이 아니라)
elev = sheet(CORR).crop((124, 128, 148, 176))
up(elev.crop(elev.getbbox())).save(OUT / "prop_elevator.png")
print("pack ->", OUT)

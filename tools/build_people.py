"""사용자가 그린 캐릭터 시트(art_src/people/*.png, 2304x1728)를 게임용 스프라이트로 만든다.

시트 한 장: 4줄(정면·왼쪽·오른쪽·뒤) x 4칸(서기·걷기·서기·걷기) + 아래 눕힌 시체.
출력(client/public/assets/):
  people_base.png   사람 그림. 칸 40x56, 사람마다 4줄 x 4칸 덩어리, 한 줄에 8명
  people_cloth.png  플레이어 색으로 물들일 옷(회색). 같은 배치. 플레이어용 외모만 있음
  people_corpse.png 시체 64x32, 사람마다 1칸, 한 줄에 8명 (+ people_corpse_cloth.png)
  client/src/game/peopleLooks.ts
실행: python3 tools/build_people.py
"""
import os, sys, json
import cv2, numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(__file__))
from people_slice import slice_sheet, FW, FH, CW, CH

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "art_src", "people")
# 한 줄에 사람 8명 (그림이 너무 길어지면 휴대폰에서 못 읽으므로 가로로 나눠 담는다)
PER_ROW = 8
OUT = os.path.join(ROOT, "client", "public", "assets")

# key, 성별, 플레이어 나이대(None=NPC 전용), 옷 설정
#   pt: 정면 서기 칸에서 옷 색을 뽑을 점(x,y) 또는 lab: 옷 색(OpenCV Lab) 직접 지정
#   hem: 옷 아래 한계 줄, thr: 색(a,b) 허용치, dl: 밝기 허용치, hair: 머리카락이 내려오는 마지막 줄
LOOKS = [
    # 플레이어 (연령별)
    ("m_hoodie",       "MALE",   0, dict(lab=(94, 121, 139), hem=40, thr=12, dl=55, hair=24)),
    ("m_jacket_blue",  "MALE",   0, dict(pt=(14, 30), hem=38, thr=16, hair=24)),
    ("m_jacket_black", "MALE",   1, dict(pt=(13, 30), hem=36, thr=10, hair=24)),
    ("m_trench",       "MALE",   1, dict(lab=(110, 135, 145), hem=47, thr=14, dl=55, hair=24)),
    ("m_middle_black", "MALE",   2, dict(pt=(13, 30), hem=37, thr=10, hair=24)),
    ("m_middle_teal",  "MALE",   2, dict(pt=(14, 30), hem=38, thr=16, hair=24)),
    ("m_elder",        "MALE",   3, dict(pt=(16, 32), hem=38, thr=14, hair=24)),
    ("f_sweater",      "FEMALE", 0, dict(pt=(15, 32), hem=39, thr=9, dl=45, hair=34)),
    ("f_bun_dress",    "FEMALE", 0, dict(pt=(15, 32), hem=46, thr=16, hair=26)),
    ("f_jacket_teal",  "FEMALE", 1, dict(pt=(13, 31), hem=38, thr=16, hair=33)),
    ("f_coat",         "FEMALE", 1, dict(lab=(107, 137, 136), hem=46, thr=9, dl=40, hair=32)),
    ("f_glasses_vest", "FEMALE", 2, dict(lab=(59, 152, 132), hem=38, thr=13, dl=50, hair=32)),
    ("f_elder",        "FEMALE", 3, dict(lab=(83, 139, 125), hem=40, thr=11, dl=45, hair=32)),
    ("m_cap",          "MALE",   0, dict(lab=(95, 153, 155), hem=36, thr=12, dl=50, hair=24)),
    ("m_red_hoodie",   "MALE",   0, dict(lab=(93, 164, 152), hem=38, thr=18, dl=60, hair=24)),
    ("m_denim",        "MALE",   0, dict(pt=(13, 31), hem=38, thr=16, hair=24)),
    ("m_green_jacket", "MALE",   1, dict(pt=(13, 31), hem=38, thr=16, hair=24)),
    ("m_brown_jacket", "MALE",   2, dict(pt=(13, 31), hem=38, thr=16, hair=24)),
    ("m_teal_gray",    "MALE",   3, dict(pt=(13, 31), hem=38, thr=16, hair=24)),
    ("m_elder2",       "MALE",   3, dict(pt=(14, 32), hem=38, thr=14, hair=24)),
    ("f_yellow_sweater", "FEMALE", 0, dict(lab=(140, 142, 175), hem=38, thr=14, dl=60, hair=33)),
    ("f_pink",         "FEMALE", 0, dict(lab=(135, 158, 150), hem=38, thr=12, dl=60, hair=33)),
    ("f_purple",       "FEMALE", 1, dict(pt=(13, 31), hem=38, thr=14, hair=33)),
    ("f_blazer",       "FEMALE", 2, dict(pt=(13, 31), hem=38, thr=14, hair=32)),
    ("f_vest_beige",   "FEMALE", 3, dict(lab=(195, 130, 146), hem=38, thr=8, dl=45, hair=32)),
    # NPC 전용 (직업 복장)
    ("police_m",       "MALE",   None, None),
    ("doctor_f",       "FEMALE", None, None),
    ("worker_cap_m",   "MALE",   None, None),
    ("apron_f",        "FEMALE", None, None),
    ("nurse_f",        "FEMALE", None, None),
    ("chef_m",         "MALE",   None, None),
    ("barista_m",      "MALE",   None, None),
    ("janitor_f",      "FEMALE", None, None),
]

def lab(rgb):
    return cv2.cvtColor(rgb[None].astype(np.uint8) if rgb.ndim == 2 else rgb.astype(np.uint8), cv2.COLOR_RGB2LAB).astype(np.float32)

def hair_region(img, hair, last_row):
    """머리 꼭대기에서 머리카락 색을 따라 번져 나간 영역 (last_row 줄까지만)"""
    L = lab(img[..., :3])
    dh = np.sqrt(((L - hair) * [0.7, 1, 1]) ** 2).sum(-1) if False else np.sqrt((((L - hair) * np.array([0.7, 1, 1])) ** 2).sum(-1))
    ok = (img[..., 3] > 0) & (dh < 22)
    ok[last_row:] = False
    seed = ok.copy(); seed[15:] = False
    reg = seed.copy()
    while True:
        g = reg.copy()
        g[1:] |= reg[:-1]; g[:-1] |= reg[1:]; g[:, 1:] |= reg[:, :-1]; g[:, :-1] |= reg[:, 1:]
        g &= ok
        if (g == reg).all():
            return reg
        reg = g

def cloth_of(img, ref, thr, dl, row_lo, row_hi, col_lo=0, col_hi=999, exclude=None, skin=None):
    """기준 옷 색과 비슷한 픽셀만 회색으로 뽑는다 (명암은 남김)"""
    L = lab(img[..., :3])
    d_ab = np.hypot(L[..., 1] - ref[1], L[..., 2] - ref[2])
    d_l = np.abs(L[..., 0] - ref[0])
    m = (img[..., 3] > 0) & (d_ab < thr) & (d_l < dl)
    h, w = m.shape
    rr, cc = np.mgrid[0:h, 0:w]
    m &= (rr >= row_lo) & (rr < row_hi) & (cc >= col_lo) & (cc < col_hi)
    if skin is not None:
        # 피부(얼굴에서 뽑은 색)에 더 가까운 픽셀은 제외
        d_skin = np.sqrt((L[..., 1] - skin[1]) ** 2 + (L[..., 2] - skin[2]) ** 2 + ((L[..., 0] - skin[0]) * 0.6) ** 2)
        m &= np.sqrt(d_ab ** 2 + (d_l * 0.6) ** 2) < d_skin
    if exclude is not None:
        m &= ~exclude
    # 외톨이 픽셀 정리
    k = m.astype(np.uint8)
    nb = cv2.filter2D(k, -1, np.ones((3, 3), np.float32), borderType=cv2.BORDER_CONSTANT)
    m &= nb >= 3
    out = np.zeros_like(img)
    v = np.clip(215 + (L[..., 0] - ref[0]) * 0.9, 70, 255).astype(np.uint8)
    out[..., 0] = out[..., 1] = out[..., 2] = v
    out[..., 3] = np.where(m, 255, 0)
    return out

def main():
    n = len(LOOKS)
    rows = (n + PER_ROW - 1) // PER_ROW
    base = np.zeros((rows * 4 * FH, PER_ROW * 4 * FW, 4), np.uint8)
    cloth = np.zeros_like(base)
    corpse = np.zeros((rows * CH, PER_ROW * CW, 4), np.uint8)
    corpse_cloth = np.zeros_like(corpse)
    for i, (key, gender, band, cfg) in enumerate(LOOKS):
        frames, cor = slice_sheet(os.path.join(SRC, key + ".png"))
        if cfg:
            f0 = frames[0, 0]
            if "lab" in cfg:
                ref = np.array(cfg["lab"], np.float32)
            else:
                x, y = cfg["pt"]
                ref = lab(f0[y - 1:y + 2, x - 1:x + 2, :3].reshape(1, -1, 3))[0].mean(0)
            hair = lab(f0[8:12, 17:23, :3].reshape(1, -1, 3))[0].mean(0)
            # 얼굴 피부색: 정면 칸 눈 아래 볼
            face = f0[16:21, 14:26, :3].reshape(-1, 3)
            fr_, fg_, fb_ = face[:, 0].astype(int), face[:, 1].astype(int), face[:, 2].astype(int)
            sk = face[(fr_ > 150) & (fr_ > fb_ + 25)]
            skin = lab((sk if len(sk) else face).reshape(1, -1, 3))[0].mean(0)
            thr, dl, hem = cfg["thr"], cfg.get("dl", 70), cfg["hem"]
        for r in range(4):
            for c in range(4):
                y, x = ((i // PER_ROW) * 4 + r) * FH, ((i % PER_ROW) * 4 + c) * FW
                base[y:y + FH, x:x + FW] = frames[r, c]
                if cfg:
                    ex = hair_region(frames[r, c], hair, cfg["hair"])
                    cloth[y:y + FH, x:x + FW] = cloth_of(frames[r, c], ref, thr, dl, 20, hem, exclude=ex, skin=skin)
        cy, cx = (i // PER_ROW) * CH, (i % PER_ROW) * CW
        corpse[cy:cy + CH, cx:cx + CW] = cor
        if cfg:
            corpse_cloth[cy:cy + CH, cx:cx + CW] = cloth_of(cor, ref, thr, dl, 0, CH, 20, 20 + (hem - 22) + 2, skin=skin)
    for name, arr in [("people_base", base), ("people_cloth", cloth), ("people_corpse", corpse), ("people_corpse_cloth", corpse_cloth)]:
        Image.fromarray(arr).save(os.path.join(OUT, name + ".png"))
    looks = [{"key": k, "gender": g, "band": b, "cloth": bool(c)} for k, g, b, c in LOOKS]
    ts = ["// tools/build_people.py 가 만든 파일. 직접 고치지 말 것.",
          f"export const PEOPLE_COLS = 4;", f"export const PEOPLE_PER_ROW = {PER_ROW};", f"export const PEOPLE_FW = {FW};", f"export const PEOPLE_FH = {FH};",
          f"export const CORPSE_FW = {CW};", f"export const CORPSE_FH = {CH};",
          "/** band: 플레이어 나이대(0=26세 이하, 1=27~36, 2=37~46, 3=47세 이상), null 이면 NPC 전용 */",
          "export const LOOKS: ReadonlyArray<{ key: string; gender: \"MALE\" | \"FEMALE\"; band: number | null; cloth: boolean }> = " + json.dumps(looks, ensure_ascii=False).replace("null", "null") + ";", ""]
    open(os.path.join(ROOT, "client", "src", "game", "peopleLooks.ts"), "w").write("\n".join(ts))
    print("ok", n, base.shape)

if __name__ == "__main__":
    main()

"""
추리게임: 향수 — 효과음 생성기 (외부 음원 없이 수식으로 합성)
실행: python tools/gen_sounds.py [이름 ...]   (numpy, scipy 필요. 이름을 주면 그 소리만 다시 만든다)
출력: client/public/assets/sfx_<이름>.wav (22.05kHz, 16bit, 모노)
"""
import sys
import zlib
from pathlib import Path

import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, fftconvolve, lfilter

OUT = Path(__file__).resolve().parent.parent / "client" / "public" / "assets"
OUT.mkdir(parents=True, exist_ok=True)
SR = 22050
rng = np.random.default_rng(7)


def t(sec):
    return np.arange(int(SR * sec)) / SR


def noise(sec):
    return rng.uniform(-1, 1, int(SR * sec))


def lp(x, hz, order=2):
    b, a = butter(order, hz / (SR / 2), "low")
    return lfilter(b, a, x)


def hp(x, hz, order=2):
    b, a = butter(order, hz / (SR / 2), "high")
    return lfilter(b, a, x)


def bp(x, lo, hi, order=2):
    b, a = butter(order, [lo / (SR / 2), hi / (SR / 2)], "band")
    return lfilter(b, a, x)


def env(n, attack, decay_sec):
    """짧게 올라갔다 지수로 사라지는 모양"""
    tt = np.arange(n) / SR
    a = np.clip(tt / max(attack, 1e-4), 0, 1)
    return a * np.exp(-tt / decay_sec)


def pad(x, sec):
    return np.concatenate([x, np.zeros(int(SR * sec))])


def mix(*parts):
    n = max(len(p) for p in parts)
    out = np.zeros(n)
    for p in parts:
        out[: len(p)] += p
    return out


def at(x, sec, total):
    out = np.zeros(int(SR * total))
    i = int(SR * sec)
    out[i : i + len(x)] += x[: len(out) - i]
    return out


def reverb(x, size=0.25, wet=0.35, _unused=None):
    """부드러운 잔향: 지수로 사라지는 잡음을 충격 응답으로 컨볼루션 (반복 메아리 없이)"""
    from scipy.signal import fftconvolve

    n = int(SR * size * 3)
    ir = lp(rng.standard_normal(n), 3500) * np.exp(-np.arange(n) / (SR * size * 0.5))
    ir /= np.sqrt((ir**2).sum())
    tail = fftconvolve(x, ir)
    out = np.concatenate([x, np.zeros(len(tail) - len(x))])
    return out * (1 - wet) + tail * wet * 2


ONLY = set(sys.argv[1:])


def save(name, x, gain=0.9):
    if ONLY and name not in ONLY:
        return
    x = x / (np.max(np.abs(x)) + 1e-9) * gain
    fade = min(len(x), int(SR * 0.01))
    x[-fade:] *= np.linspace(1, 0, fade)
    wavfile.write(OUT / f"sfx_{name}.wav", SR, (x * 32767).astype(np.int16))


# ───── 발소리: 낮은 쿵 + 짧은 마찰음 (두 가지로 번갈아) ─────
def step(pitch):
    n = noise(0.09)
    scuff = bp(n, 300 * pitch, 2400 * pitch) * env(len(n), 0.002, 0.018)
    tt = t(0.09)
    thump = np.sin(2 * np.pi * 70 * pitch * tt) * env(len(tt), 0.001, 0.025)
    return mix(scuff * 0.7, thump)


save("step1", step(1.0), 0.8)
save("step2", step(0.86), 0.8)

# ───── 문 열림: 손잡이 딸깍 + 경첩 끼익 ─────
click = hp(noise(0.02), 2000) * env(int(SR * 0.02), 0.0005, 0.004)
tt = t(0.42)
creak_f = 520 + 260 * tt / 0.42 + 30 * np.sin(2 * np.pi * 7 * tt)
creak = np.sign(np.sin(2 * np.pi * np.cumsum(creak_f) / SR)) * 0.25
creak = bp(creak, 400, 2200) * np.sin(np.pi * tt / 0.42) ** 2 * 0.5
swoosh = lp(noise(0.42), 900) * np.sin(np.pi * tt / 0.42) * 0.4
save("door_open", mix(click, at(creak + swoosh, 0.03, 0.5)), 0.7)

# ───── 문 닫힘: 묵직한 쿵 + 걸쇠 철컥 ─────
tt = t(0.4)
thud = np.sin(2 * np.pi * 85 * tt) * env(len(tt), 0.002, 0.07)
thud += lp(noise(0.4), 500) * env(len(tt), 0.001, 0.04) * 0.8
latch = hp(noise(0.03), 1800) * env(int(SR * 0.03), 0.0005, 0.006)
save("door_close", reverb(mix(thud, at(latch, 0.05, 0.4)), 0.12, 0.2), 0.75)

# ───── 폭발: 크게 터진 뒤 긴 저음 우르릉 ─────
tt = t(2.4)
rumble = lp(noise(2.4), 160, 3) * env(len(tt), 0.01, 0.7) * 3
blast = lp(noise(0.3), 1800) * env(int(SR * 0.3), 0.0005, 0.05)
debris = bp(noise(2.4), 1500, 5000) * env(len(tt), 0.05, 0.35) * 0.25 * (rng.random(len(tt)) > 0.985)
save("explosion", reverb(mix(rumble, blast * 1.5, debris), 0.6, 0.3), 0.95)


# ───── 비명: 목소리처럼 성대 펄스를 모음 '아' 공명으로 걸러 음높이를 끌어올렸다 내림 ─────
def scream():
    dur = 1.3
    tt = t(dur)
    f0 = 520 + 520 * np.sin(np.pi * np.clip(tt / 0.55, 0, 1) * 0.5) - 380 * np.clip((tt - 0.6) / 0.7, 0, 1) ** 2
    f0 *= 1 + 0.025 * np.sin(2 * np.pi * 6.5 * tt) + 0.01 * rng.standard_normal(len(tt))
    phase = 2 * np.pi * np.cumsum(f0) / SR
    src = sum(np.sin(k * phase) / k for k in range(1, 14))  # 톱니파에 가까운 성대 음
    src += 0.35 * noise(dur)  # 거친 숨소리
    voice = mix(*(bp(src, lo, hi) * g for lo, hi, g in ((700, 1300, 1.0), (1100, 1700, 0.8), (2400, 3200, 0.45))))
    shape = np.clip(tt / 0.06, 0, 1) * np.clip((dur - tt) / 0.35, 0, 1)
    return reverb(voice * shape, 0.35, 0.25)


save("scream", scream(), 0.85)

# ───── 엘리베이터 도착: 딩동 ─────
tt = t(0.9)
bell = lambda f: (np.sin(2 * np.pi * f * tt) + 0.3 * np.sin(2 * np.pi * 2.76 * f * tt)) * env(len(tt), 0.003, 0.35)
second = bell(784)[: int(SR * 0.7)] * np.linspace(1, 0, int(SR * 0.7)) ** 0.5
save("elevator", mix(bell(988) * np.linspace(1, 0, len(tt)) ** 0.5, at(second, 0.28, 0.98)), 0.6)


# ───── 피: 둔탁한 타격 + 질척하게 터지는 소리 + 흩어지는 방울 ─────
def blood():
    r = np.random.default_rng(23)  # 다른 소리와 난수를 나눠 쓰지 않는다
    dur = 0.6
    tt = t(dur)
    # 몸에 부딪히는 낮은 쿵: 음높이가 빠르게 떨어진다
    thump = np.sin(2 * np.pi * np.cumsum(55 + 90 * np.exp(-tt / 0.03)) / SR) * env(len(tt), 0.002, 0.06)
    # 젖은 파열음: 밝은 잡음에서 어두운 잡음으로 넘어가며 잘게 떨린다
    raw = r.uniform(-1, 1, len(tt))
    flutter = 0.55 + 0.45 * np.interp(tt, np.linspace(0, dur, 40), r.random(40))
    splat = (bp(raw, 1200, 7000) * env(len(tt), 0.003, 0.05) * 1.3 + bp(raw, 250, 1300) * env(len(tt), 0.008, 0.13) * 1.8) * flutter
    # 방울: 음높이가 살짝 올라가는 짧은 물소리
    drops = np.zeros(len(tt))
    for _ in range(16):
        d = np.arange(int(SR * r.uniform(0.012, 0.035))) / SR
        f = r.uniform(380, 1500)
        drop = np.sin(2 * np.pi * f * (d + 9 * d * d)) * np.exp(-d / 0.008) * np.clip(d / 0.001, 0, 1)
        drops += at(drop * r.uniform(0.2, 0.7), 0.05 + 0.4 * r.random() ** 1.6, dur)
    return np.tanh(mix(thump * 1.1, splat * 1.9, drops * 0.6) * 1.8)  # 살짝 눌러 작은 스피커에서도 들리게


save("blood", blood(), 0.5)


# ═════ 게임에서 쓰는 소리 (2026-12-31 '향수 효과음 팩 v4' 를 대신해 새로 합성) ═════
# 소리마다 난수를 따로 써서, 하나를 고쳐도 다른 소리는 바뀌지 않는다.


def seeded(name):
    return np.random.default_rng(zlib.crc32(name.encode()))


def hiss(r, sec):
    return r.uniform(-1, 1, int(SR * sec))


def room(x, r, sec, wet, bright=3500):
    """방 울림: 처음 몇 번의 벽 반사 + 사라지는 잔향"""
    n = int(SR * sec)
    ir = lp(r.standard_normal(n), bright) * np.exp(-np.arange(n) / (SR * sec / 5))
    ir /= np.sqrt((ir**2).sum())
    for _ in range(6):
        ir[int(SR * r.uniform(0.006, 0.05))] += r.choice([-1, 1]) * r.uniform(0.1, 0.3)
    return mix(x, fftconvolve(x, ir) * wet)


def ring(freqs, sec, decay, r):
    """단단한 물체를 두드렸을 때의 짧은 울림"""
    tt = t(sec)
    return sum(np.sin(2 * np.pi * f * tt + r.uniform(0, 6)) * np.exp(-tt / (decay * (freqs[0] / f) ** 0.6)) / (i + 1) for i, f in enumerate(freqs))


def save_loud(name, x, loud):
    """가장 큰 0.05초의 평균 크기를 loud 로 맞추고, 튀는 끝만 부드럽게 누른다"""
    n = int(SR * 0.05)
    x = hp(x, 35)
    x = x - 0.65 * lp(x, 170, 1)  # 휴대폰 스피커가 못 내는 저음을 덜어 중음이 묻히지 않게
    for _ in range(3):
        level = np.sqrt(np.convolve(x**2, np.ones(n) / n, "valid").max())
        x = x * loud / level
        x = np.where(np.abs(x) > 0.6, np.sign(x) * (0.6 + 0.35 * np.tanh((np.abs(x) - 0.6) / 0.35)), x)
    quiet = np.nonzero(np.abs(x) > 0.002)[0]
    x = x[: quiet[-1] + 1]
    save(name, x, np.abs(x).max())


def footstep(name, pitch):
    """구두 한 걸음: 뒤꿈치 쿵 → 앞꿈치 톡 → 바닥 스치는 소리"""
    r = seeded(name)
    tt = t(0.12)
    heel = np.sin(2 * np.pi * np.cumsum(95 * pitch + 70 * np.exp(-tt / 0.01)) / SR) * env(len(tt), 0.001, 0.028)
    heel += ring([310 * pitch, 540 * pitch, 910 * pitch], 0.12, 0.018, r) * 0.9
    toe = ring([420 * pitch, 760 * pitch], 0.06, 0.012, r) * 0.5
    scuff = bp(hiss(r, 0.14), 500, 3200) * np.sin(np.pi * np.linspace(0, 1, int(SR * 0.14))) ** 2 * 0.22
    return room(mix(at(heel, 0, 0.3), at(toe, 0.075, 0.3), at(scuff, 0.03, 0.3)), r, 0.25, 0.18, 1800)


for i, pitch in enumerate((1.0, 0.93, 1.07), 1):
    save_loud(f"footstep_0{i}", footstep(f"footstep_0{i}", pitch), 0.16)


def creak(r, sec, f0, f1):
    """경첩 삐걱: 걸렸다 풀리는 짧은 충격이 나무를 울린다"""
    n = int(SR * sec)
    pulses = np.zeros(n)
    pos = 0.0
    while pos < n - 1:
        k = pos / n
        pulses[int(pos)] = r.uniform(0.5, 1) * np.sin(np.pi * k) ** 0.7
        pos += SR / ((f0 + (f1 - f0) * k) * r.uniform(0.9, 1.1))
    return sum(bp(pulses, c * 0.94, c * 1.06) * g for c, g in ((640, 1.0), (1180, 0.8), (2150, 0.45)))


def door(name, sec, f0, f1, weight):
    r = seeded(name)
    latch = mix(ring([1450, 2600, 4100], 0.05, 0.009, r) * 0.5, at(ring([1150, 2300, 3600], 0.05, 0.012, r) * 0.7, 0.045, 0.1))
    squeal = creak(r, sec, f0, f1)
    squeal /= np.abs(squeal).max() + 1e-9
    tt = t(0.3)
    slam = np.sin(2 * np.pi * np.cumsum(68 / weight + 50 * np.exp(-tt / 0.015)) / SR) * env(len(tt), 0.002, 0.06)
    slam += ring([180 / weight, 330 / weight, 560, 890], 0.3, 0.05, r) * 1.0 + lp(hiss(r, 0.3), 1400) * env(len(tt), 0.001, 0.025) * 0.9
    total = 0.1 + sec + 0.4
    return room(mix(at(latch, 0, total), at(squeal * 0.5, 0.07, total), at(slam * 1.3, 0.07 + sec, total), at(latch * 0.6, 0.1 + sec, total)), r, 0.4, 0.22, 2600)


for i, args in enumerate(((0.42, 60, 130, 1.0), (0.5, 95, 50, 1.1), (0.6, 45, 105, 0.95), (0.36, 120, 75, 1.2)), 1):
    save_loud(f"door_wood_0{i}", door(f"door_wood_0{i}", *args), 0.3)


def gun(name, heavy):
    """총성: 찢어지는 파열 + 가슴을 치는 저음 + 건물 울림"""
    r = seeded(name)
    snap = hiss(r, 0.05) * env(int(SR * 0.05), 0.0002, 0.006)
    blast = lp(hiss(r, 0.4), 2600 / heavy) * env(int(SR * 0.4), 0.0008, 0.045 * heavy)
    tt = t(0.45)
    boom = np.sin(2 * np.pi * np.cumsum(48 + 120 / heavy * np.exp(-tt / 0.03)) / SR) * env(len(tt), 0.001, 0.09 * heavy)
    punch = bp(hiss(r, 0.3), 220, 1100 / heavy) * env(int(SR * 0.3), 0.0008, 0.05 * heavy)
    dry = np.tanh(mix(snap * 1.6, blast * 2.0, punch * 4.0, boom * 0.55) * 1.5)
    return room(dry, r, 1.5 * heavy, 0.42, 2400)


save_loud("gun_shot_01", gun("gun_shot_01", 1.0), 0.3)
save_loud("gun_shot_03", gun("gun_shot_03", 1.3), 0.3)


def click():
    """빈 총: 공이치기가 헛치는 찰칵"""
    r = seeded("gun_empty_click")
    pull = ring([2100, 3400, 5200], 0.05, 0.007, r) * 0.45 + hp(hiss(r, 0.05), 3000) * env(int(SR * 0.05), 0.0005, 0.004) * 0.4
    hit = ring([1250, 2700, 4300, 6100], 0.12, 0.016, r) + hp(hiss(r, 0.12), 2500) * env(int(SR * 0.12), 0.0003, 0.005)
    return room(mix(at(pull, 0, 0.35), at(hit, 0.085, 0.35)), r, 0.15, 0.15, 6000)


save_loud("gun_empty_click", click(), 0.22)


def bomb():
    """폭발: 터지는 충격 → 길게 구르는 저음 → 떨어지는 파편"""
    r = seeded("explosion_bomb")
    dur = 2.6
    tt = t(dur)
    shock = lp(hiss(r, 0.5), 3200) * env(int(SR * 0.5), 0.0006, 0.07)
    sub = np.sin(2 * np.pi * np.cumsum(34 + 80 * np.exp(-tt / 0.09)) / SR) * env(len(tt), 0.002, 0.35)
    wobble = 0.6 + 0.4 * np.interp(tt, np.linspace(0, dur, 34), r.random(34))
    roll = bp(hiss(r, dur), 70, 650) * env(len(tt), 0.02, 0.55) * wobble
    parts = [shock * 2.4, sub * 0.6, roll * 3.6]
    for _ in range(45):
        f = r.uniform(700, 3800)
        parts.append(at(ring([f, f * 1.7], 0.05, 0.008, r) * r.uniform(0.04, 0.16), 0.25 + 1.8 * r.random() ** 1.5, dur))
    return room(np.tanh(mix(*parts) * 1.3), r, 1.4, 0.3, 2000)


save_loud("explosion_bomb", bomb(), 0.34)


def note(f, sec, decay, partials):
    tt = t(sec)
    return sum(g * np.sin(2 * np.pi * f * m * tt) * np.exp(-tt / (decay / m**0.7)) for m, g in partials) * np.clip(tt / 0.004, 0, 1) * np.clip((sec - tt) / (sec * 0.4), 0, 1)


def pickup():
    """물건 줍기: 천 스치는 소리 + 올라가는 두 음"""
    r = seeded("item_pickup")
    cloth = bp(hiss(r, 0.13), 900, 5000) * np.sin(np.pi * np.linspace(0, 1, int(SR * 0.13))) ** 2 * 0.3
    wood = ((1, 1.0), (2, 0.25), (3.9, 0.12))
    return room(mix(at(cloth, 0, 0.7), at(note(587.3, 0.3, 0.09, wood) * 0.8, 0.07, 0.7), at(note(880, 0.45, 0.13, wood), 0.16, 0.7)), r, 0.4, 0.15)


save_loud("item_pickup", pickup(), 0.2)


def clue():
    """조사 결과: 낮은 단조 화음 위로 유리종 하나"""
    r = seeded("investigate_result")
    bell = ((1, 1.0), (2.01, 0.4), (2.76, 0.25), (5.4, 0.08))
    parts = [at(note(f, 1.4, 0.5, ((1, 1.0), (2, 0.3), (3, 0.1))) * g, d, 1.6) for f, g, d in ((146.8, 0.9, 0), (220.0, 0.6, 0.02), (349.2, 0.5, 0.04))]
    parts += [at(note(698.5, 1.2, 0.35, bell) * 0.4, 0.12, 1.6), at(note(1108.7, 1.1, 0.3, bell) * 0.22, 0.3, 1.6)]
    return room(mix(*parts), r, 0.9, 0.25)


save_loud("investigate_result", clue(), 0.26)


def wash():
    """물 씻기: 흐르는 물 + 손이 휘젓는 찰박임 + 방울"""
    r = seeded("water_wash")
    dur = 2.4
    tt = t(dur)
    shape = np.clip(tt / 0.15, 0, 1) * np.clip((dur - tt) / 0.5, 0, 1)
    slow = lambda k, lo: lo + (1 - lo) * np.interp(tt, np.linspace(0, dur, k), r.random(k))
    stream = bp(hiss(r, dur), 1300, 7500) * slow(50, 0.6) * 0.7 + bp(hiss(r, dur), 350, 1300) * slow(28, 0.25) * 0.9
    parts = [stream * shape]
    for c in (0.4, 0.95, 1.45, 1.85):
        n = int(SR * 0.3)
        parts.append(at(bp(hiss(r, 0.3), 450, 3500) * np.sin(np.pi * np.linspace(0, 1, n)) ** 2 * 1.3, c + r.uniform(-0.05, 0.05), dur))
    for _ in range(80):
        d = t(r.uniform(0.015, 0.05))
        f = r.uniform(450, 1900)
        drop = np.sin(2 * np.pi * f * (d + 7 * d * d)) * np.exp(-d / 0.011) * np.clip(d / 0.001, 0, 1)
        parts.append(at(drop * r.uniform(0.08, 0.35), r.uniform(0.1, dur - 0.15), dur))
    return room(mix(*parts), r, 0.35, 0.15, 5000)


save_loud("water_wash", wash(), 0.15)


def victim(name, base, peak, formants, dur=1.5):
    """비명: 성대 톱니파를 모음 '아' 공명으로 거르고, 음높이를 끌어올렸다 떨어뜨리며 목이 갈라지게 한다"""
    r = seeded(name)
    tt = t(dur)
    k = tt / dur
    f0 = np.interp(k, [0, 0.1, 0.35, 0.65, 1], [base, peak * 0.9, peak, peak * 0.88, base * 0.8])
    f0 = f0 * (1 + np.interp(tt, np.linspace(0, dur, 60), r.normal(0, 0.018, 60)) + 0.02 * np.sin(2 * np.pi * 6.2 * tt) * k)
    src = (np.cumsum(f0) / SR % 1) * -2 + 1
    rough = 1 - 0.45 * np.clip((k - 0.3) * 2, 0, 1) * (np.sin(2 * np.pi * np.cumsum(f0 / 2) / SR) > 0)
    src = src * rough + hiss(r, dur) * (0.25 + 0.3 * k)
    v = sum(bp(src, c * 0.9, c * 1.1) * g for c, g in formants)
    v = np.tanh(v / np.abs(v).max() * 2.2) * np.clip(tt / 0.05, 0, 1) * np.clip((dur - tt) / 0.4, 0, 1) ** 1.5
    return room(v, r, 0.9, 0.25, 4500)


save_loud("scream_female", victim("scream_female", 620, 1150, ((1050, 1), (1700, 0.8), (3000, 0.7), (4100, 0.35))), 0.17)
save_loud("scream_male", victim("scream_male", 300, 560, ((800, 1), (1300, 0.8), (2600, 0.5), (3500, 0.25))), 0.17)

print("sounds ->", OUT)

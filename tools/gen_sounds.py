"""
추리게임: 향수 — 효과음 생성기 (외부 음원 없이 수식으로 합성)
실행: python tools/gen_sounds.py [이름 ...]   (numpy, scipy 필요. 이름을 주면 그 소리만 다시 만든다)
출력: client/public/assets/sfx_<이름>.wav (22.05kHz, 16bit, 모노)
"""
import sys
from pathlib import Path

import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, lfilter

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

print("sounds ->", OUT)

"""받아 온 녹음 효과음(art_src/sfx/)을 게임용 wav 로 바꾼다.

출력: client/public/assets/sfx_<이름>.wav (44.1kHz, 16bit, 모노). 끝의 무음을 자르고 최대 음량을 맞춘다.
tools/gen_sounds.py 는 여기 있는 이름의 소리를 만들지 않는다 (녹음 소리를 덮어쓰지 않게).
실행: python3 tools/import_sfx.py   (ffmpeg 필요)
"""
import os, subprocess

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "art_src", "sfx")
OUT = os.path.join(ROOT, "client", "public", "assets")

# 게임 소리 이름: (원본 파일, 최대 음량 dB)
IMPORTED = {
    "gunshot": ("gun01.ogg", -1.0),
    "blood": ("blood.ogg", -2.0),
}

def main():
    for name, (src, peak) in IMPORTED.items():
        inp = os.path.join(SRC, src)
        out = os.path.join(OUT, f"sfx_{name}.wav")
        # 1차: 최대 음량 측정
        r = subprocess.run(["ffmpeg", "-hide_banner", "-i", inp, "-af", "volumedetect", "-f", "null", "-"],
                           capture_output=True, text=True)
        mx = float([l for l in r.stderr.splitlines() if "max_volume" in l][0].split(":")[1].split()[0])
        gain = peak - mx
        af = f"areverse,silenceremove=start_periods=1:start_threshold=-55dB,areverse,volume={gain:.2f}dB"
        subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", inp, "-ac", "1", "-ar", "44100",
                        "-af", af, "-c:a", "pcm_s16le", out], check=True)
        print("ok", name, f"{gain:+.1f}dB")

if __name__ == "__main__":
    main()

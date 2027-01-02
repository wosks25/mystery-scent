"""폭발 애니메이션 시트 client/public/assets/fx_boom.png 을 만든다 (칸 210x182, 22칸, 15fps).

wet-pixels 스킬(.claude/skills/pixel, 저장소에는 없음)이 깔린 PC에서 프로젝트 폴더를 기준으로 실행한다:
    .venv/Scripts/python.exe tools/gen_explosion.py
크기나 칸 수를 바꾸면 client/src/game/assets.ts 의 BOOM 도 함께 고친다.
"""
import json
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ENV = {**os.environ, "PYTHONPATH": str(ROOT / ".claude/skills/pixel/scripts"), "PYTHONIOENCODING": "utf-8"}


def pixel(*args: str) -> None:
    subprocess.run([sys.executable, "-B", "-m", "wet_pixels", *args], env=ENV, check=True, stdout=subprocess.DEVNULL)


with tempfile.TemporaryDirectory() as tmp:
    pixel("vfx", "explosion", "--size", "210", "182", "--at", "106", "116", "--scale", "1.6", "--fps", "15", "--seed", "7",
          "--palette", "#1c1412", "#57281a", "#c4471c", "#ff9a3c", "#ffeab0", "-o", f"{tmp}/boom")
    pixel("export", f"{tmp}/boom", "--no-godot", "--columns", "5", "-o", f"{tmp}/out")
    clip = next(iter(json.loads(Path(tmp, "out/actor.json").read_text(encoding="utf-8"))["clips"].values()))
    shutil.copyfile(Path(tmp, "out", clip["sheets"]["paint"]), ROOT / "client/public/assets/fx_boom.png")
    print("fx_boom.png", "size", clip["size"], "pivot", clip["pivot"], "frames", len(clip["frames"]), "ms", clip["duration_ms"])

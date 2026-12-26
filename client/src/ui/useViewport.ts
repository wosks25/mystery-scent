import { useEffect, useState } from "react";

/** 화면 크기 (회전·창 크기 변경 시 갱신) */
export function useViewport(): { w: number; h: number } {
  const read = () => ({ w: window.innerWidth, h: window.innerHeight });
  const [size, setSize] = useState(read);
  useEffect(() => {
    const on = () => setSize(read());
    window.addEventListener("resize", on);
    window.addEventListener("orientationchange", on);
    return () => {
      window.removeEventListener("resize", on);
      window.removeEventListener("orientationchange", on);
    };
  }, []);
  return size;
}

/** 모바일 조작 버튼 배율: 작은 화면일수록 줄인다 (짧은 변 430px 기준, 0.72~1) */
export function touchScale(w: number, h: number): number {
  return Math.min(1, Math.max(0.72, Math.min(w, h) / 430));
}

/** 좁은 화면이면 위쪽 메뉴를 한 줄로 접는다 */
export function isCompact(w: number): boolean {
  return w < 1024;
}

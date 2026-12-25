import { useRef, type MouseEvent, type PointerEvent } from "react";

/**
 * 어두운 바깥 배경을 눌러 창을 닫는다. 단, 누르기 시작한 곳도 배경이어야 한다.
 * 모바일에서 E 버튼을 눌러 창이 열린 뒤 손을 떼면, 그 손 뗌이 새로 생긴 배경 터치로 처리돼
 * 창이 바로 닫히던 문제를 막는다 (예: 계단·엘리베이터 층 선택창).
 */
export function useBackdropClose(onClose: () => void) {
  const downOnBackdrop = useRef(false);
  return {
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      downOnBackdrop.current = event.target === event.currentTarget;
    },
    onClick: (event: MouseEvent<HTMLElement>) => {
      const close = downOnBackdrop.current && event.target === event.currentTarget;
      downOnBackdrop.current = false;
      if (close) onClose();
    },
  };
}

import { eventBus } from "./EventBus";

/**
 * 화면 크기 설정 (이 브라우저에 저장). React UI 와 Phaser 장면이 둘 다 읽으므로 bridge 에 둔다.
 * - ui: 글씨·메뉴·이름표 배율. html 글자 크기(rem)를 바꿔 모든 창이 함께 커진다.
 * - item: 퀵슬롯 아이템 칸 배율.
 */
export interface UiScale {
  ui: number;
  item: number;
}

export const UI_STEPS = [1, 1.15, 1.3, 1.45] as const;
export const ITEM_STEPS = [1, 1.25, 1.5, 1.8] as const;
export const STEP_NAMES = ["보통", "크게", "더 크게", "최대"] as const;

const KEY = "mystery-scent:ui-scale";

/** 저장된 값 읽기. 모르는 값이면 보통으로 */
export function parseUiScale(raw: string | null): UiScale {
  try {
    const saved = JSON.parse(raw ?? "{}") as Partial<UiScale> | null;
    return {
      ui: UI_STEPS.find((step) => step === saved?.ui) ?? 1,
      item: ITEM_STEPS.find((step) => step === saved?.item) ?? 1,
    };
  } catch {
    return { ui: 1, item: 1 };
  }
}

let current: UiScale = { ui: 1, item: 1 };

export function uiScale(): UiScale {
  return current;
}

/** 캔버스 안 글자 크기 (이름표 등) */
export function labelPx(size: number): string {
  return `${Math.round(size * current.ui)}px`;
}

export function startUiScale(): void {
  try {
    current = parseUiScale(window.localStorage.getItem(KEY));
  } catch {
    // 저장소를 못 쓰는 환경이면 기본값
  }
  apply();
}

export function setUiScale(next: UiScale): void {
  current = next;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // 저장 실패는 무시 (이번 접속 동안만 적용)
  }
  apply();
  eventBus.emit("ui:scale", next);
  // 위쪽 메뉴 높이가 바뀌면 게임 화면도 다시 맞춘다
  window.requestAnimationFrame(() => window.dispatchEvent(new Event("resize")));
}

function apply(): void {
  document.documentElement.style.setProperty("--ui", String(current.ui));
}

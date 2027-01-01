/** 퀵슬롯 칸 크기와 줄 수 정하기 (화면 밖으로 나가거나 조작 버튼과 겹치지 않게) */
export const SLOT_GAP = 6;
const PADDING = 16;
/** 배율 1 의 칸 크기 */
const BASE_PC = 68;
const BASE_TOUCH = 64;
/** 퀵슬롯이 화면 높이에서 차지해도 되는 비율 (가운데의 내 캐릭터를 가리지 않게) */
const MAX_HEIGHT = 0.34;

export interface QuickLayout {
  size: number;
  perRow: number;
  /** 휴대폰 세로: 조작 버튼 사이가 좁아 조이스틱 위, 오른쪽 버튼들의 왼쪽에 놓는다 */
  raised: boolean;
}

/** areaW: 게임 화면 너비, between: 조이스틱과 오른쪽 버튼 사이, besideKeys: 오른쪽 버튼 줄의 왼쪽 너비 */
export function quickLayout(args: { n: number; touch: boolean; areaW: number; between: number; besideKeys: number; h: number; item: number }): QuickLayout {
  const { touch, areaW, between, besideKeys, h, item } = args;
  const n = Math.max(1, args.n);
  const want = Math.round((touch ? BASE_TOUCH : BASE_PC) * item);
  const fit = (width: number, rows: number) => Math.min(
    want,
    Math.floor((width - PADDING) / Math.ceil(n / rows) - SLOT_GAP),
    Math.floor((h * MAX_HEIGHT - PADDING) / rows - SLOT_GAP),
  );
  const raised = touch && fit(between, 1) < 44;
  const width = !touch ? areaW - 16 : raised ? besideKeys : between;
  const one = fit(width, 1);
  const two = fit(width, 2);
  // 두 줄이 확실히 더 클 때만 나눈다
  const rows = two > one + 4 ? 2 : 1;
  return { size: Math.max(36, rows === 2 ? two : one), perRow: Math.ceil(n / rows), raised };
}

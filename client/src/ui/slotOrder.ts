/**
 * 내가 정한 가방 순서. 보여 주는 순서일 뿐이라 서버에는 보내지 않는다.
 * 새로고침해도 남도록 이 탭에 저장한다. 사라진 물건은 무시하고, 새로 얻은 물건은 맨 뒤에 놓는다.
 */
const KEY = "mystery-scent:slot-order";

export function orderSlots<T extends { uid: string }>(slots: T[], order: readonly string[]): T[] {
  if (order.length === 0) return slots;
  const rank = new Map(order.map((uid, index) => [uid, index]));
  // sort 는 순서가 같은 것끼리 원래 차례를 지킨다
  return [...slots].sort((a, b) => (rank.get(a.uid) ?? order.length) - (rank.get(b.uid) ?? order.length));
}

/** 두 물건의 자리를 맞바꾼 새 순서 */
export function swapSlots(uids: readonly string[], a: string, b: string): string[] {
  return uids.map((uid) => (uid === a ? b : uid === b ? a : uid));
}

export function loadSlotOrder(): string[] {
  try {
    const saved: unknown = JSON.parse(window.sessionStorage.getItem(KEY) ?? "[]");
    return Array.isArray(saved) ? saved.filter((uid): uid is string => typeof uid === "string") : [];
  } catch {
    return [];
  }
}

export function saveSlotOrder(order: string[]): void {
  try {
    window.sessionStorage.setItem(KEY, JSON.stringify(order));
  } catch {
    // 저장 실패는 무시
  }
}

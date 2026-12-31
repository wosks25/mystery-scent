import type { TutorialRole } from "@mystery/shared";

/** 튜토리얼을 끝까지 했는지 (이 브라우저에만 저장) */
const KEY = (role: TutorialRole) => `mystery-scent:tutorial-played:${role}`;

export function tutorialSeen(role: TutorialRole): boolean {
  try {
    return localStorage.getItem(KEY(role)) === "1";
  } catch {
    return false;
  }
}

export function markTutorialSeen(role: TutorialRole): void {
  try {
    localStorage.setItem(KEY(role), "1");
  } catch {
    // 저장이 막혀 있으면 완료 표시만 안 남는다
  }
}

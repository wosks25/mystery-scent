import { isRoomCode } from "@mystery/shared";

const usedCodes = new Set<string>();

export function reserveCode(code: string): boolean {
  const normalized = code.trim().toUpperCase();
  if (!isRoomCode(normalized) || usedCodes.has(normalized)) return false;
  usedCodes.add(normalized);
  return true;
}

export function releaseCode(code: string): void {
  usedCodes.delete(code);
}

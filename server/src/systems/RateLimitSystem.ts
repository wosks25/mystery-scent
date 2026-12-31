/**
 * 메시지 도배 방지.
 * 사람·종류마다 "연달아 보낼 수 있는 횟수(burst)"를 두고, 초당 perSec 만큼 다시 채운다.
 * 넘친 메시지는 버리기만 하고 내보내지 않는다 (휴대폰 네트워크가 막혔다 풀리면 정상 메시지도 몰려 오기 때문).
 */
interface Limit {
  burst: number;
  perSec: number;
}

const LIMITS: Record<string, Limit> = {
  // 이동은 초당 20번이 정상. 1~2초 막혔다 몰려 와도 받아들인다.
  pos: { burst: 60, perSec: 40 },
  chat: { burst: 5, perSec: 0.7 },
  // 모두에게 안내가 나가는 것들
  rename: { burst: 2, perSec: 0.2 },
  setMap: { burst: 4, perSec: 1 },
  clock: { burst: 10, perSec: 1 },
};
/** 그 밖의 행동 (아이템·문·투표 등) */
const DEFAULT_LIMIT: Limit = { burst: 15, perSec: 8 };
const WARN_EVERY_MS = 2000;

export class RateLimiter {
  private readonly buckets = new Map<string, Map<string, { left: number; at: number }>>();
  private readonly warnedAt = new Map<string, number>();

  /** 처리해도 되면 true */
  allow(sessionId: string, type: string, now: number): boolean {
    const limit = LIMITS[type] ?? DEFAULT_LIMIT;
    let mine = this.buckets.get(sessionId);
    if (!mine) this.buckets.set(sessionId, (mine = new Map()));
    const bucket = mine.get(type) ?? { left: limit.burst, at: now };
    bucket.left = Math.min(limit.burst, bucket.left + (Math.max(0, now - bucket.at) / 1000) * limit.perSec);
    bucket.at = now;
    mine.set(type, bucket);
    if (bucket.left < 1) return false;
    bucket.left -= 1;
    return true;
  }

  /** 막혔다는 안내를 지금 보내도 되는지 (안내 자체가 도배되지 않게) */
  shouldWarn(sessionId: string, now: number): boolean {
    if (now - (this.warnedAt.get(sessionId) ?? Number.NEGATIVE_INFINITY) < WARN_EVERY_MS) return false;
    this.warnedAt.set(sessionId, now);
    return true;
  }

  forget(sessionId: string): void {
    this.buckets.delete(sessionId);
    this.warnedAt.delete(sessionId);
  }
}

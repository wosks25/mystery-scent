import { useState } from "react";

type InApp = "KAKAO" | "OTHER" | null;

function detectInApp(): InApp {
  const ua = navigator.userAgent;
  if (/KAKAOTALK/i.test(ua)) return "KAKAO";
  if (/NAVER\(inapp|Instagram|FBAN|FBAV|Line\/|DaumApps|everytimeApp/i.test(ua)) return "OTHER";
  return null;
}

/** 카카오톡 등 인앱 브라우저에서는 키보드·웹소켓이 불안정해 외부 브라우저로 안내한다. */
export function InAppBanner() {
  const [kind] = useState<InApp>(() => (typeof navigator === "undefined" ? null : detectInApp()));
  const [hidden, setHidden] = useState(false);
  const [copied, setCopied] = useState(false);
  if (!kind || hidden) return null;

  const openExternal = () => {
    // 카카오톡 공식 스킴: 현재 주소를 기본 외부 브라우저로 연다.
    window.location.href = `kakaotalk://web/openExternal?url=${encodeURIComponent(window.location.href)}`;
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="relative z-50 flex flex-wrap items-center gap-2 border-b border-amber-500 bg-amber-400 px-3 py-2 text-xs font-bold text-slate-950">
      <span className="min-w-0 flex-1">
        {kind === "KAKAO" ? "카카오톡 안에서는 게임이 불안정해요. 외부 브라우저(크롬·사파리)로 열어주세요." : "앱 안 브라우저에서는 게임이 불안정해요. 링크를 복사해 크롬·사파리에서 열어주세요."}
      </span>
      {kind === "KAKAO" && (
        <button type="button" onClick={openExternal} className="rounded-lg bg-slate-950 px-3 py-1.5 text-amber-300">
          외부 브라우저로 열기
        </button>
      )}
      <button type="button" onClick={copy} className="rounded-lg bg-white/80 px-3 py-1.5">
        {copied ? "복사됨" : "링크 복사"}
      </button>
      <button type="button" onClick={() => setHidden(true)} className="px-1 text-slate-800">✕</button>
    </div>
  );
}

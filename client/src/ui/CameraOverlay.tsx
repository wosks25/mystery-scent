import { FLOOR_LABEL, type MyCamera } from "@mystery/shared";
import { eventBus } from "../bridge/EventBus";

/** Z: 첫 카메라 → 다음 카메라 → … → 내 시야 */
export function watchNextCamera(cameras: MyCamera[], viewing: MyCamera | null): void {
  const next = cameras[cameras.findIndex((camera) => camera.id === viewing?.id) + 1];
  if (next || viewing) eventBus.emit("ui:cameraView", { cameraId: next?.id ?? null });
}

/** 감시카메라 보기 버튼과, 카메라로 보는 중일 때의 화면 테두리·안내 */
export function CameraOverlay({ cameras, viewing, touch }: { cameras: MyCamera[]; viewing: MyCamera | null; touch: boolean }) {
  const next = () => watchNextCamera(cameras, viewing);
  if (!viewing) {
    if (cameras.length === 0) return null;
    return (
      <button
        type="button"
        onClick={next}
        className={`absolute top-3 z-20 rounded-lg border border-red-500/70 bg-slate-950/90 font-bold text-red-200 ${touch
          ? "right-3 px-4 py-2.5 text-sm landscape:right-auto landscape:left-1/2 landscape:-translate-x-1/2"
          : "left-3 px-3 py-1.5 text-xs"}`}
      >
        감시카메라 보기 ({cameras.length}){touch ? "" : " [Z]"}
      </button>
    );
  }
  const index = cameras.findIndex((camera) => camera.id === viewing.id);
  const button = `rounded-md font-bold ${touch ? "px-4 py-2 text-sm" : "px-2.5 py-1 text-xs"}`;
  return (
    <>
      <div className="pointer-events-none absolute inset-0 z-10 border-4 border-red-600/60" />
      <div className="absolute top-3 left-1/2 z-20 flex w-max max-w-[95%] -translate-x-1/2 items-center gap-2 rounded-lg border border-red-500/70 bg-slate-950/90 px-3 py-1.5 text-xs font-bold text-red-100">
        <span><span className="mr-1 animate-pulse text-red-500">●</span>감시카메라 {index + 1}/{cameras.length} · {FLOOR_LABEL[viewing.floor]}</span>
        {index + 1 < cameras.length && (
          <button type="button" onClick={next} className={`${button} bg-slate-700 text-slate-100`}>다음{touch ? "" : " [Z]"}</button>
        )}
        <button type="button" onClick={() => eventBus.emit("ui:cameraView", { cameraId: null })} className={`${button} bg-red-700 text-white`}>
          돌아가기{touch ? "" : index + 1 < cameras.length ? " [Esc]" : " [Z]"}
        </button>
      </div>
    </>
  );
}

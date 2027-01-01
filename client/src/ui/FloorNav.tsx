import {
  FLOOR_LABEL,
  mapOfFloor,
  adjacentFloors,
  findPortal,
  type FloorId,
} from "@mystery/shared";
import type { NearbyPortal } from "../bridge/EventBus";
import { eventBus } from "../bridge/EventBus";
import { useBackdropClose } from "./useBackdropClose";

interface FloorNavProps {
  portal: NearbyPortal;
  onClose: () => void;
}

export function FloorNav({ portal, onClose }: FloorNavProps) {
  const backdrop = useBackdropClose(onClose);
  const floors = choices(portal);
  const title = portal.kind === "elevator" ? "엘리베이터" : portal.kind === "gate" ? portal.label : portal.kind === "left" ? "왼쪽 비상계단" : "오른쪽 비상계단";
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/70 p-4" {...backdrop}>
      <div className="max-h-full w-full overflow-y-auto overscroll-contain max-w-sm rounded-2xl border border-indigo-800 bg-slate-900 p-4" onClick={(event) => event.stopPropagation()}>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-base font-extrabold text-indigo-300">{title}</h2>
          <button type="button" onClick={onClose} className="px-2 text-sm font-bold text-slate-400">✕</button>
        </div>
        <p className="mb-3 text-[11px] text-slate-400">
          {portal.kind === "elevator" ? "원하는 층까지 3초가 걸리고, 도착하면 그 층 엘리베이터 주변에 알림이 납니다." : "바로 이동합니다. 비상계단은 소리가 나지 않습니다."}
        </p>
        <div className="grid gap-1.5">
          {floors.map((floor) => (
            <button
              key={floor}
              type="button"
              onClick={() => {
                eventBus.emit("ui:travel", { portalId: portal.id, destFloor: floor });
                onClose();
              }}
              className="rounded-lg bg-slate-800 px-3 py-2 text-left text-sm font-bold text-slate-100 hover:bg-slate-700"
            >
              {FLOOR_LABEL[floor]}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function choices(portal: NearbyPortal): FloorId[] {
  if (portal.kind === "left" || portal.kind === "right") return adjacentFloors(portal.floor);
  if (portal.kind === "elevator") return mapOfFloor(portal.floor).elevator.filter((floor) => floor !== portal.floor);
  const gate = findPortal(portal.id);
  return gate?.toFloor ? [gate.toFloor] : [];
}

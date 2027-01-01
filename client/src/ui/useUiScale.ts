import { useEffect, useState } from "react";
import { eventBus } from "../bridge/EventBus";
import { uiScale, type UiScale } from "../bridge/uiScalePref";

/** 지금 화면 크기 설정 (바꾸면 다시 그린다) */
export function useUiScale(): UiScale {
  const [scale, setScale] = useState(uiScale);
  useEffect(() => eventBus.on("ui:scale", setScale), []);
  return scale;
}

/** 넓은 화면 오른쪽 패널 너비. index.css 의 --panel-w 와 같은 계산 */
export function panelWidth(w: number, ui: number): number {
  return Math.max(340, Math.min(340 * ui, w * 0.38));
}

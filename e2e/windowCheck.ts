import { Tester } from "./harness";

/** 창이 잘리는지 보는 시험들이 함께 쓰는 화면 크기와 검사 */
export const SCREENS = [
  { name: "피시", phone: false, size: { width: 1100, height: 650 } },
  { name: "폰가로", phone: true, size: { width: 844, height: 390 } },
  { name: "폰세로", phone: true, size: { width: 390, height: 844 } },
  { name: "작은폰", phone: true, size: { width: 667, height: 375 } },
];

export const open = async (screen: (typeof SCREENS)[number], ui: number) => {
  const t = await Tester.open(screen.name, { phone: screen.phone });
  await t.page.setViewportSize(screen.size);
  await t.page.context().addInitScript((v) => localStorage.setItem("mystery-scent:ui-scale", v), JSON.stringify({ ui, item: ui === 1 ? 1 : 1.8 }));
  return t;
};

/** 열린 창에서 보이거나 누를 수 없는 것. 창 안에서 스크롤해 보이는 것은 괜찮다. 제목은 스크롤하지 않고도 보여야 한다. */
export const HIDDEN = `(() => {
  const shade = [...document.querySelectorAll('.absolute.inset-0.justify-center')].filter((e) => e.offsetParent && e.querySelector('h2')).pop();
  if (!shade) return ['창이 없음'];
  const seen = (e) => {
    const r = e.getBoundingClientRect();
    return [r.top + 3, r.bottom - 3].every((y) => {
      const hit = document.elementFromPoint(r.left + Math.min(r.width / 2, 20), y);
      return hit && (e === hit || e.contains(hit));
    });
  };
  const out = [];
  const title = shade.querySelector('h2');
  if (!seen(title)) out.push('제목 ' + title.textContent);
  for (const e of shade.querySelectorAll('button, p, dd')) {
    if (!e.textContent.trim()) continue;
    e.scrollIntoView({ block: 'nearest' });
    if (!seen(e)) out.push(e.textContent.trim().slice(0, 20));
  }
  return out;
})()`;

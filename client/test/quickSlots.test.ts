import assert from "node:assert/strict";
import { test } from "node:test";
import { ITEM_STEPS, parseUiScale } from "../src/bridge/uiScalePref";
import { SLOT_GAP, quickLayout } from "../src/ui/quickLayout";
import { orderSlots, swapSlots } from "../src/ui/slotOrder";

const bag = (...uids: string[]) => uids.map((uid) => ({ uid }));
const ids = (slots: { uid: string }[]) => slots.map((s) => s.uid).join("");

test("두 칸을 맞바꾸면 그 순서로 보이고, 새로 얻은 물건은 맨 뒤에 온다", () => {
  const order = swapSlots(["a", "b", "c"], "a", "c");
  assert.equal(ids(orderSlots(bag("a", "b", "c"), order)), "cba");
  assert.equal(ids(orderSlots(bag("a", "b", "c", "d", "e"), order)), "cbade");
});

test("물건을 써서 없어져도 나머지 순서는 그대로다", () => {
  assert.equal(ids(orderSlots(bag("a", "b"), ["c", "b", "a"])), "ba");
});

test("저장된 크기가 이상하면 보통으로 돌아간다", () => {
  assert.deepEqual(parseUiScale('{"ui":1.3,"item":1.8}'), { ui: 1.3, item: 1.8 });
  for (const raw of [null, "", "null", "{", '{"ui":99,"item":"큼"}']) assert.deepEqual(parseUiScale(raw), { ui: 1, item: 1 });
});

test("어떤 화면·크기·개수에서도 퀵슬롯이 화면 밖으로 나가지 않는다", () => {
  const screens = [
    { touch: false, areaW: 760, between: 0, besideKeys: 0, h: 600 },
    { touch: false, areaW: 1500, between: 0, besideKeys: 0, h: 900 },
    { touch: true, areaW: 390, between: 20, besideKeys: 280, h: 844 },
    { touch: true, areaW: 844, between: 490, besideKeys: 740, h: 390 },
  ];
  for (const screen of screens) for (const item of ITEM_STEPS) for (let n = 0; n <= 9; n += 1) {
    const { size, perRow, raised } = quickLayout({ ...screen, n, item });
    const width = perRow * (size + SLOT_GAP) + 10;
    const room = !screen.touch ? screen.areaW : raised ? screen.besideKeys : screen.between;
    assert.ok(width <= room, `${JSON.stringify(screen)} ${item}배 ${n}개: ${width}px`);
    assert.ok(perRow * 2 >= n, "두 줄 안에 모두 들어간다");
  }
});

test("크게 하면 실제로 커진다 (PC, 휴대폰 세로)", () => {
  const pc = (item: number) => quickLayout({ n: 6, touch: false, areaW: 760, between: 0, besideKeys: 0, h: 650, item }).size;
  const phone = (item: number) => quickLayout({ n: 6, touch: true, areaW: 390, between: 20, besideKeys: 280, h: 844, item }).size;
  assert.ok(pc(1.5) > pc(1) * 1.3);
  // 휴대폰 세로는 화면 폭 때문에 이 정도가 한계다
  assert.ok(phone(1.5) > phone(1) * 1.25);
});

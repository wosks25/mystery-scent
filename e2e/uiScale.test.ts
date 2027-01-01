import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { Tester, startAll, startMatch, stopAll } from "./harness";

before(startAll);
after(stopAll);

const names = (t: Tester) => t.page.locator("[data-slot]").evaluateAll((nodes) => nodes.map((n) => (n as HTMLElement).title));
const center = async (t: Tester, index: number) => {
  const box = (await t.page.locator("[data-slot]").nth(index).boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2, size: box.width };
};

test("퀵슬롯: 끌어서 자리를 바꾸고, 크기를 키우고, 새로고침해도 그대로다", { timeout: 90_000 }, async () => {
  const pc = await Tester.open("피시");
  const phone = await Tester.open("폰", { phone: true });
  const match = await startMatch([pc, phone]);
  for (const t of [pc, phone]) {
    await match.setBag(t, ["magnifier", "raincoat", "luminol"]);
    await t.page.locator("[data-slot]").nth(2).waitFor();
  }
  const first = await names(pc);

  // 마우스로 1번 칸을 3번 칸에 놓는다
  let from = await center(pc, 0);
  let to = await center(pc, 2);
  await pc.page.mouse.move(from.x, from.y);
  await pc.page.mouse.down();
  await pc.page.mouse.move(to.x, to.y, { steps: 6 });
  await pc.page.mouse.up();
  const swapped = [first[2], first[1], first[0]];
  await pc.page.waitForTimeout(300);
  assert.deepEqual(await names(pc), swapped);
  assert.equal((await pc.state()).me!.inventory.length, 3, "끌어도 물건이 쓰이지 않는다");

  // 손가락으로도 된다
  from = await center(phone, 0);
  to = await center(phone, 1);
  const touch = await phone.page.context().newCDPSession(phone.page);
  const send = (type: "touchStart" | "touchMove" | "touchEnd", x: number, y: number) =>
    touch.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y }] });
  await send("touchStart", from.x, from.y);
  for (let i = 1; i <= 5; i += 1) await send("touchMove", from.x + ((to.x - from.x) * i) / 5, from.y);
  await send("touchEnd", to.x, to.y);
  await phone.page.waitForTimeout(300);
  assert.deepEqual(await names(phone), [first[1], first[0], first[2]]);

  // 아이템 칸과 글씨를 키운다
  const before = (await center(pc, 0)).size;
  const heading = pc.page.getByRole("heading", { name: /^가방/ });
  const fontSize = () => heading.evaluate((node) => parseFloat(getComputedStyle(node).fontSize));
  const fontBefore = await fontSize();
  await pc.page.getByRole("button", { name: "설정" }).click();
  await pc.page.getByRole("group", { name: "아이템 칸 크기" }).getByRole("button", { name: "더 크게" }).click();
  await pc.page.getByRole("group", { name: "글씨·메뉴 크기" }).getByRole("button", { name: "최대" }).click();
  assert.ok((await center(pc, 0)).size > before * 1.3, "칸이 커진다");
  assert.ok((await fontSize()) > fontBefore * 1.4, "글씨가 커진다");

  await pc.page.reload();
  await pc.page.locator("[data-slot]").nth(2).waitFor({ timeout: 15_000 });
  assert.deepEqual(await names(pc), swapped, "순서가 남는다");
  assert.ok((await center(pc, 0)).size > before * 1.3, "크기가 남는다");

  // 숫자키는 바뀐 순서를 따른다: 2번 비옷을 고르고 Space 로 입는다
  await pc.press("2");
  await pc.press("Space");
  await pc.until("비옷 착용", (s) => s.me!.inventory.some((slot) => slot.itemId === "raincoat" && slot.equipped));
  assert.deepEqual([...pc.errors, ...phone.errors], []);
  await match.end();
});

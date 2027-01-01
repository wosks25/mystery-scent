import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { startAll, startTutorial, stopAll } from "./harness";
import { HIDDEN, SCREENS, open } from "./windowCheck";

before(startAll);
after(stopAll);

test("튜토리얼 카드는 조이스틱을 가리지 않고, 완료 창도 잘리지 않는다 (글씨 최대)", { timeout: 55_000 }, async () => {
  const bad: string[] = [];
  await Promise.all(SCREENS.map(async (screen, i) => {
    const t = await open(screen, 1.45);
    await startTutorial(t, i % 2 ? "생존자" : "살인마");
    const card = t.page.getByRole("region", { name: "튜토리얼 목표" });
    const done = t.page.getByRole("dialog", { name: "튜토리얼 완료" });
    for (let step = 0; step < 14 && !(await done.isVisible()); step += 1) {
      if (screen.phone) {
        const a = (await card.boundingBox())!;
        const b = (await t.page.getByLabel("조이스틱").boundingBox())!;
        if (a.y + a.height > b.y && a.x + a.width > b.x) bad.push(`${t.name} ${step + 1}단계: 카드 아래 ${Math.round(a.y + a.height)} > 조이스틱 위 ${Math.round(b.y)}`);
      }
      if (process.env.SHOTS && step === 4) await t.page.screenshot({ path: `${process.env.SHOTS}/tuto-${t.name}.png` });
      const before = await card.getByRole("heading").innerText();
      // 투표 창이 카드를 덮는 마지막 단계도 있어 이벤트로 누른다
      await card.getByRole("button", { name: /건너뛰기/ }).dispatchEvent("click");
      await t.page.waitForFunction((old) => document.querySelector('[aria-label="튜토리얼 목표"] h2')?.textContent !== old, before, { timeout: 8000 });
    }
    await done.waitFor({ timeout: 5000 });
    const hidden = (await t.page.evaluate(HIDDEN)) as string[];
    if (hidden.length) bad.push(`${t.name} 완료 창: ${hidden.join(", ")}`);
    if (process.env.SHOTS) await t.page.screenshot({ path: `${process.env.SHOTS}/done-${t.name}.png` });
    assert.deepEqual(t.errors, []);
    await t.close();
  }));
  assert.deepEqual(bad, []);
});

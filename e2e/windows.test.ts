import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { TRASH_BINS, findPortal } from "@mystery/shared";
import { finish } from "../server/src/systems/PhaseSystem";
import { Tester, startAll, startMatch, stopAll } from "./harness";
import { HIDDEN, SCREENS, open } from "./windowCheck";

before(startAll);
after(stopAll);

// 기본 크기에서는 가장 낮은 화면만, 최대 크기에서는 모든 화면을 본다
for (const [ui, screens] of [[1, SCREENS.slice(3)], [1.45, SCREENS]] as const) {
  test(`창이 잘리지 않고 모든 버튼을 누를 수 있다 (글씨 ${ui}배)`, { timeout: 55_000 }, async () => {
    const ts = await Promise.all(screens.map((screen) => open(screen, ui)));
    const match = await startMatch(ts.length > 1 ? ts : [await Tester.open("방장"), ...ts]);
    const bad: string[] = [];
    const look = async (t: Tester, label: string) => {
      await t.page.waitForTimeout(350);
      const hidden = (await t.page.evaluate(HIDDEN)) as string[];
      if (hidden.length) bad.push(`${t.name} ${label}: ${hidden.slice(0, 4).join(", ")}`);
      if (process.env.SHOTS) await t.page.screenshot({ path: `${process.env.SHOTS}/${ui}-${t.name}-${label}.png` });
    };
    const lift = findPortal("FLOOR_2-elevator")!;
    const bin = TRASH_BINS.find((b) => b.floor === "FLOOR_1")!;
    await Promise.all(ts.map(async (t) => {
      await match.setBag(t, ["magnifier", "raincoat", "luminol", "knife", "flashlight"]);
      for (const [key, label] of [["F5", "설명서"], ["F6", "비상도"], ["F7", "몸상태"], ["F8", "프로필"], ["Tab", "아이템"]] as const) {
        await t.press(key);
        await look(t, label);
        await t.press(key);
      }
      for (const [label, spot] of [["층이동", lift], ["쓰레기통", bin]] as const) {
        await match.place(t, spot.floor, spot.x, spot.y + 20);
        await t.page.waitForTimeout(500);
        await t.press("e");
        await look(t, label);
        await t.page.getByRole("button", { name: "✕" }).filter({ visible: true }).last().click();
      }
      const id = (await t.state()).sessionId;
      match.room.clients.find((c) => c.sessionId === id)!.send("coopRequest", { fromName: "김형사", expires: Date.now() + 9000 });
      await look(t, "협조요청");
      await t.page.getByRole("button", { name: "거절" }).click();
    }));
    finish((match.room as unknown as { ctx: Parameters<typeof finish>[0] }).ctx, "CITIZEN", "추리 투표에서 살인마를 정확히 지목했습니다.", Date.now());
    await Promise.all(ts.map((t) => look(t, "결과")));
    assert.deepEqual(bad, []);
    assert.deepEqual(ts.flatMap((t) => t.errors), []);
    await match.end();
  });
}

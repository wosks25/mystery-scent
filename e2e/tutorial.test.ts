import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { Tester, startAll, startTutorial, stopAll } from "./harness";

/** 직접 플레이하는 튜토리얼을 진짜 브라우저에서 키보드·터치로 끝까지 해 본다 */
before(startAll);
after(stopAll);

/** 목표 카드의 제목이 이 글자가 될 때까지 */
const goal = (t: Tester, text: string) => t.page.getByRole("heading", { name: text }).waitFor({ timeout: 8000 });

/** 키를 누르고 있다가 조건이 되면 뗀다 */
async function hold(t: Tester, key: string, label: string, check: Parameters<Tester["until"]>[1]) {
  await t.page.keyboard.down(key);
  await t.until(label, check);
  await t.page.keyboard.up(key);
}

test("생존자 튜토리얼: 키보드로 끝까지", { timeout: 90_000 }, async () => {
  const t = await Tester.open("초보");
  const { room, place } = await startTutorial(t, "생존자");
  await goal(t, "표시까지 걸어가세요");
  await hold(t, "w", "위로", (s) => s.me!.y < 870);
  await hold(t, "d", "오른쪽으로", (s) => s.me!.x > 1430);
  await goal(t, "101호 서랍을 뒤지세요");
  await place("FLOOR_1", 384, 108);
  await t.sees(/E · /);
  await t.press("e");
  await goal(t, "비명! 2층으로 올라가세요");
  await place("FLOOR_1", 110, 750);
  await t.sees(/E · /);
  await t.press("e");
  await t.page.getByRole("button", { name: "2층" }).click();
  await goal(t, "시체를 찾아 신고하세요");
  const corpse = [...room.state.corpses.values()][0]!;
  await place("FLOOR_2", corpse.x, corpse.y - 60);
  await t.sees(/E · .*시체/);
  await t.press("e");
  await goal(t, "돋보기로 시체를 조사하세요");
  await t.press("Space");
  await goal(t, "목격자에게 물어보세요");
  await place("FLOOR_2", 440, 780);
  await t.sees(/E · .*경비/);
  await t.press("e");
  await goal(t, "정전! 차단기를 올리세요");
  await place("FLOOR_1", 2100, 1400);
  await t.sees(/E · .*차단기/);
  await t.press("e");
  await goal(t, "CCTV를 켜 보세요");
  await place("FLOOR_1", 1940, 1385);
  await t.sees(/E · .*CCTV/);
  await t.press("e");
  await goal(t, "피 묻은 사람을 찾으세요");
  // 추리대가 바로 옆이라 먼저 눌러 보기 쉽다: 투표가 시작되면 안 된다
  await place("FLOOR_1", 1200, 830);
  await t.sees(/E · .*추리대/);
  await t.press("e");
  await t.sees(/아직 추리할 때가 아니에요/);
  await place("FLOOR_1", 1120, 700);
  await t.until("옆 사람이 보임", (s) => s.room!.players.some((p) => p.characterName === "강태오" && p.inSight));
  await t.press("t");
  await goal(t, "추리를 소집하세요");
  await place("FLOOR_1", 1200, 830);
  await t.sees(/E · .*추리대/);
  await t.press("e");
  await t.page.getByRole("button", { name: /이서연/ }).click();
  await t.sees(/그 사람은 살인마가 아니에요/);
  await t.press("e");
  await t.page.getByRole("button", { name: /강태오/ }).click();
  await t.page.getByRole("dialog", { name: "튜토리얼 완료" }).waitFor();
  await t.page.getByRole("button", { name: "메인 화면으로" }).click();
  await t.page.getByRole("button", { name: "생존자 ✓" }).waitFor();
  assert.deepEqual(t.errors, []);
  await t.close();
});

test("살인마 튜토리얼: 휴대폰 터치로 끝까지", { timeout: 90_000 }, async () => {
  const t = await Tester.open("초보폰", { phone: true });
  const { place } = await startTutorial(t, "살인마");
  const eButton = t.page.getByRole("button", { name: /^E/ });
  const killButton = t.page.getByRole("button", { name: /^살해/ });
  const useButton = t.page.getByRole("button", { name: /^사용/ });
  await goal(t, "흉기를 구하세요");
  await place("FLOOR_1", 384, 108);
  await eButton.tap();
  await goal(t, "102호 입주민을 살해하세요");
  await place("FLOOR_1", 935, 310);
  await killButton.tap();
  await goal(t, "현장의 흔적을 지우세요");
  await t.page.getByRole("button", { name: /증거인멸봉투/ }).first().tap();
  await useButton.tap();
  await goal(t, "옷의 피를 씻으세요");
  await place("FLOOR_1", 682, 1386);
  await t.sees("화장실 세면대");
  await eButton.tap();
  await goal(t, "물건을 훔치세요");
  await place("FLOOR_1", 1090, 740);
  await t.page.getByRole("button", { name: /훔치기/ }).tap();
  await goal(t, "식칼을 넘겨 누명을 씌우세요");
  await t.page.getByRole("button", { name: /넘기기/ }).tap();
  await goal(t, "지도로 다음 목표를 찾으세요");
  await t.page.getByRole("button", { name: "메뉴" }).tap();
  await t.page.getByRole("button", { name: /비상도/ }).tap();
  await goal(t, "옥상에서 전기를 끊으세요");
  await t.page.getByRole("button", { name: "✕" }).filter({ visible: true }).first().tap();
  await place("ROOFTOP", 1780, 88);
  await t.sees("배전반");
  await eButton.tap();
  await goal(t, "밧줄로 조용히 살해하세요");
  await place("ROOFTOP", 1200, 850);
  await killButton.tap();
  await goal(t, "은신하세요");
  await t.page.getByRole("button", { name: /은신하기/ }).tap();
  await t.page.getByRole("dialog", { name: "튜토리얼 완료" }).waitFor();
  assert.deepEqual(t.errors, []);
  await t.close();
});

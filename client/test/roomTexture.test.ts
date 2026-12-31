import assert from "node:assert/strict";
import { test } from "node:test";
import { ZONES } from "@mystery/shared";
import { roomTexture } from "../src/game/assets";

test("이름이 '실'로 끝나는 방도 용도에 맞는 바닥을 쓴다", () => {
  const want: Array<[RegExp, string]> = [
    [/화장실|세탁실/, "floor_tile_mint"],
    [/의무실/, "floor_tile"],
    [/경비실/, "floor_concrete"],
    [/자료실/, "floor_wood_dark"],
    [/관리실/, "floor_carpet_purple"],
    [/교무실|행정실|컴퓨터실|^\d-\d$/, "floor_linoleum"],
  ];
  const rooms = Object.values(ZONES).flatMap((zone) => zone.rooms);
  for (const [name, texture] of want) {
    const found = rooms.filter((room) => name.test(room.name));
    assert.ok(found.length > 0, String(name));
    for (const room of found) assert.equal(roomTexture(room), texture, room.name);
  }
});

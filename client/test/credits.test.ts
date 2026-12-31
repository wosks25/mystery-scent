import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../..", import.meta.url));

test("공개 폴더의 그림·소리는 모두 CREDITS.md 에 출처가 적혀 있다", () => {
  const files = readdirSync(join(root, "client/public"), { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && /\.(png|jpe?g|webp|gif|svg|ico|wav|ogg|mp3|woff2?|ttf)$/i.test(entry.name))
    .map((entry) => join(entry.parentPath, entry.name).slice(join(root, "client/public/").length).replaceAll("\\", "/"));
  const rows = [...readFileSync(join(root, "CREDITS.md"), "utf8").matchAll(/^\| `([^`]+)` \|/gm)].map((m) => m[1]!);
  const patterns = rows.map((row) => ({
    row,
    match: new RegExp(`^${row.split("*").map((part) => part.replace(/[.+?^${}()|[\]\\]/g, "\\$&")).join(".*")}$`),
  }));
  assert.ok(files.length > 100);
  assert.deepEqual(files.filter((file) => !patterns.some((p) => p.match.test(file))), [], "CREDITS.md 에 없는 파일");
  assert.deepEqual(patterns.filter((p) => !files.some((file) => p.match.test(file))).map((p) => p.row), [], "파일이 없는 줄");
});

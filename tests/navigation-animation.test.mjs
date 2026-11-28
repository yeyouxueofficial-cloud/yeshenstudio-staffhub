import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const source = fs.readFileSync("public/navigation-gestures.js", "utf8");

test("選單開關使用較短的 260ms 平滑收尾動畫", () => {
  assert.match(source, /const duration = clamp\(260 \* Math\.abs\(distance\) \/ Math\.max\(1, maxScroll\(\)\), 90, 260\)/);
  assert.match(source, /progress \* progress \* \(3 - 2 \* progress\)/);
  assert.match(source, /requestAnimationFrame\(tick\)/);
});

test("拖動時仍即時跟手，並可中斷開關動畫", () => {
  assert.match(source, /cancelSettleAnimation\(\);\s*if \(!gesture\.wasOpen/);
  assert.match(source, /scroller\.scrollLeft = clamp\(gesture\.startScroll - dragDelta, 0, gesture\.max\)/);
  assert.match(source, /scroller\.style\.removeProperty\("scroll-behavior"\)/);
});

test("尊重減少動態效果設定", () => {
  assert.match(source, /prefers-reduced-motion: reduce/);
});

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const source = readFileSync("public/calendar-export.js", "utf8");
const context = { window: {}, TextEncoder, URL, Date };
vm.runInNewContext(source, context);
const exporter = context.window.TeamCalendarIcs;

test("日期及時間驗證拒絕不存在的日期與無效時間", () => {
  assert.equal(exporter.validDate("2028-02-29"), true);
  assert.equal(exporter.validDate("2027-02-29"), false);
  assert.equal(exporter.validDate("2027-02-30"), false);
  assert.equal(exporter.validTime("23:59"), true);
  assert.equal(exporter.validTime("24:00"), false);
  assert.equal(exporter.validTime("9:30"), false);
});

test("匯出 UTC+8 時間、全日項目、描述、地點及安全連結", () => {
  const result = exporter.serialize([
    { id: 1, title: "會議, A; B", event_date: "2026-11-27", start_time: "10:00", end_time: "11:30",
      description: "第一行\n第二行", location: "會議室; A", event_url: "https://example.com/event?a=1&b=2" },
    { id: 2, title: "全日活動", event_date: "2026-11-28", all_day: 1, description: "全年活動" }
  ], new Date("2026-11-26T00:00:00.000Z"));
  assert.equal(result.exportedCount, 2);
  assert.equal(result.skippedCount, 0);
  assert.match(result.content, /X-WR-CALDESC:Timed events use UTC\\+8 input and UTC timestamps/);
  assert.doesNotMatch(result.content, /X-WR-TIMEZONE|Asia\\//);
  assert.match(result.content, /DTSTART:20261127T020000Z/);
  assert.match(result.content, /DTEND:20261127T033000Z/);
  assert.match(result.content, /DTSTART;VALUE=DATE:20261128/);
  assert.match(result.content, /DTEND;VALUE=DATE:20261129/);
  assert.match(result.content, /SUMMARY:會議\\, A\\; B/);
  assert.match(result.content, /DESCRIPTION:第一行\\n第二行/);
  assert.match(result.content, /LOCATION:會議室\\; A/);
  assert.match(result.content, /URL:https:\/\/example\.com\/event/);
});

test("無時間項目保留日期但標示時間待定；無效項目會略過", () => {
  const result = exporter.serialize([
    { id: 3, title: "時間待定", event_date: "2026-11-27" },
    { id: 4, title: "錯誤日期", event_date: "2026-02-30" },
    { id: 5, title: "錯誤時段", event_date: "2026-11-27", start_time: "11:00", end_time: "10:00" },
    { id: 6, title: "錯誤網址不應匯出", event_date: "2026-11-27", event_url: "javascript:alert(1)" }
  ]);
  assert.equal(result.exportedCount, 2);
  assert.equal(result.skippedCount, 2);
  assert.match(result.content, /X-NIGHTGOD-TIME-UNCONFIRMED:TRUE/);
  assert.doesNotMatch(result.content, /javascript:/);
});

test("UTF-8 行折疊不超過 RFC 5545 每行 75 octets", () => {
  const folded = exporter.foldLine("SUMMARY:" + "夜".repeat(60));
  for (const line of folded.split("\r\n")) assert.ok(new TextEncoder().encode(line).length <= 75);
  assert.match(folded, /\r\n /);
});

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../public/app.js", import.meta.url), "utf8");
const html = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");
const packageJson = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));

test("每種介面語言均提供至少 30 組獨立隨機歡迎語", () => {
  assert.match(html, /id="welcome-greeting"/);
  assert.match(html, /id="welcome-name"/);
  assert.match(app, /const WELCOME_GREETINGS = \{/);
  for (const locale of ['"zh-Hant"', '"zh-Hans"', "en"]) {
    const start = app.indexOf(locale + ": [");
    assert.notEqual(start, -1, `missing greeting locale: ${locale}`);
    const end = app.indexOf("]", start);
    const entries = [...app.slice(start, end).matchAll(/"[^"]+"/g)];
    assert.ok(entries.length >= 30, `${locale} should have at least 30 greetings`);
  }
  const englishStart = app.indexOf("  en: [", app.indexOf("const WELCOME_GREETINGS = {"));
  const englishEnd = app.indexOf("\n  ]", englishStart);
  const englishEntries = [...app.slice(englishStart, englishEnd).matchAll(/"([^"]*)"/g)];
  assert.ok(englishEntries.length >= 30);
  assert.ok(englishEntries.every(([, greeting]) => greeting.endsWith(" ")), "every English greeting must separate the username with a trailing space");
  assert.match(app, /const welcomeGreetingSelections = new Map\(\)/);
  assert.match(app, /welcomeGreetingSelections\.get\(tab\)/);
  assert.match(app, /welcomeGreetingSelections\.set\(tab, selected\)/);
  assert.match(app, /Math\.random\(\)/);
  assert.match(app, /updateWelcomeGreeting\(tab, true\)/);
  assert.match(app, /updateWelcomeGreeting\(activeTab, false\)/);
  assert.ok(html.includes(`id="app-version">v${packageJson.version}</span>`));
  assert.match(packageJson.version, /^0\\.5\\.\\d+$/);
});

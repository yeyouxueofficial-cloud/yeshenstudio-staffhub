import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { chromium } from "playwright";

const publicRoot = resolve("public");
const mime = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml"
};

const server = createServer(async (request, response) => {
  try {
    const url = new URL(request.url || "/", "http://127.0.0.1");
    const relative = decodeURIComponent(url.pathname === "/" ? "/index.html" : url.pathname);
    const file = resolve(publicRoot, "." + relative);
    if (file !== publicRoot && !file.startsWith(publicRoot + sep)) {
      response.writeHead(403).end();
      return;
    }
    const body = await readFile(file);
    response.writeHead(200, { "content-type": mime[extname(file)] || "application/octet-stream" });
    response.end(body);
  } catch {
    response.writeHead(404).end("Not found");
  }
});

await new Promise((resolveListen, reject) => {
  server.once("error", reject);
  server.listen(0, "127.0.0.1", resolveListen);
});

let browser;
async function measureDrawerMotion(page, direction) {
  return page.evaluate(async direction => {
    const scroller = document.querySelector(".navigation-scroller");
    const target = direction === "open" ? 0 : scroller.scrollWidth - scroller.clientWidth;
    const samples = [];
    const started = performance.now();
    document.querySelector(direction === "open" ? "#nav-open" : "#nav-close").click();
    await new Promise((resolve, reject) => {
      let stableFrames = 0;
      let frames = 0;
      const sample = () => {
        frames++;
        samples.push(Math.round(scroller.scrollLeft * 10) / 10);
        const settled = direction === "close"
          ? !document.querySelector("#navigation-backdrop")?.open
          : Math.abs(scroller.scrollLeft - target) <= 1;
        stableFrames = settled ? stableFrames + 1 : 0;
        if (stableFrames >= 3) resolve();
        else if (frames > 120) reject(new Error(direction + " drawer animation did not settle"));
        else requestAnimationFrame(sample);
      };
      requestAnimationFrame(sample);
    });
    const distinctPositions = new Set(samples).size;
    return { elapsed: performance.now() - started, distinctPositions, samples };
  }, direction);
}

async function dispatchTouchSwipe(page, startX, startY, endX, endY) {
  const session = await page.context().newCDPSession(page);
  await session.send("Emulation.setTouchEmulationEnabled", { enabled: true });
  const touchPoint = (x, y) => ({ x, y, id: 1, radiusX: 2, radiusY: 2, force: 1 });
  await session.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [touchPoint(startX, startY)]
  });
  let tracking = null;
  for (let step = 1; step <= 6; step++) {
    const x = startX + (endX - startX) * step / 6;
    const y = startY + (endY - startY) * step / 6;
    await session.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [touchPoint(x, y)]
    });
    if (step === 3) {
      tracking = await page.evaluate(() => {
        const dialog = document.querySelector("#navigation-backdrop");
        const scroller = document.querySelector(".navigation-scroller");
        return {
          dialogOpenDuringDrag: !!dialog?.open,
          dragScrollLeft: scroller?.scrollLeft ?? 0,
          maxScroll: scroller ? scroller.scrollWidth - scroller.clientWidth : 0,
          dragScrollBehavior: scroller ? getComputedStyle(scroller).scrollBehavior : "",
          shellTouchAction: document.querySelector(".shell") ? getComputedStyle(document.querySelector(".shell")).touchAction : ""
        };
      });
    }
    await page.waitForTimeout(18);
  }
  await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await page.waitForTimeout(520);
  const finalState = await page.evaluate(() => ({
    dialogOpen: !!document.querySelector("#navigation-backdrop")?.open,
    expanded: document.querySelector("#nav-open")?.getAttribute("aria-expanded") === "true",
    scrollLeft: document.querySelector(".navigation-scroller")?.scrollLeft ?? 0,
    scrollBehavior: document.querySelector(".navigation-scroller") ? getComputedStyle(document.querySelector(".navigation-scroller")).scrollBehavior : ""
  }));
  await session.send("Emulation.setTouchEmulationEnabled", { enabled: false });
  await session.detach();
  return { ...tracking, ...finalState };
}

try {
  const address = server.address();
  const origin = `http://127.0.0.1:${address.port}`;
  browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));

  await page.route("https://cdn.discordapp.com/**", route => route.fulfill({
    status: 200, contentType: "image/png",
    body: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jvWQAAAAASUVORK5CYII=", "base64")
  }));
  await page.route("**/api/**", route => route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify({})
  }));
  await page.route("**/api/cache-regression", route => route.fulfill({
    status: 503,
    contentType: "application/json",
    body: JSON.stringify({ error: "simulated cache refresh failure" })
  }));
  let translationRequests = 0;
  await page.route("**/api/translate", async route => { translationRequests++; return route.fulfill({ status: 500, contentType: "application/json", body: "{}" }); });
  await page.route("**/public/guild-icon", route => route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify({
      iconUrl: "https://cdn.discordapp.com/icons/982514140943896656/test-icon.png?size=128",
      iconHash: "test-icon"
    })
  }));
  await page.route("**/api/me", route => route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify({
      staff: {
        discordId: "677097700654841876",
        username: "Responsive Test",
        globalName: "Responsive Test",
        roleTitle: "測試工作人員"
      },
      permissions: [
        "dashboard.view", "staff.view", "contributions.view",
        "suggestions.view", "polls.view", "forum.view", "forum.create", "forum.edit", "forum.delete", "guild.analytics.view", "permissions.manage"
      ]
    })
  }));
  let forumFixtureCount = 1;
  await page.route("**/api/forum/messages**", async route => {
    const url = new URL(route.request().url());
    const afterId = Number(url.searchParams.get("afterId") || 0);
    const messages = Array.from({ length: forumFixtureCount }, (_, index) => ({
      id: index + 1,
      author_discord_id: "677097700654841876",
      username: "Responsive Test",
      global_name: "Responsive Test",
      nickname: null,
      avatar: null,
      roleIds: [],
      content: "Forum fixture message " + (index + 1) + " — enough sample content to exercise the real message card and scrolling layout.",
      created_at: "2026-11-25T12:00:00.000Z",
      updated_at: null
    })).filter(message => message.id > afterId);
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ messages, roles: [] })
    });
  });
  await page.route("**/track/visit", route => route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify({ ok: true })
  }));
  await page.addInitScript(() => {
    sessionStorage.setItem("ng-session-ui-verified", "1");
    sessionStorage.setItem("ng-dashboard-tab", "guide");
    localStorage.setItem("ng-language", "en");
  });

  await page.goto(origin, { waitUntil: "networkidle" });
  await page.waitForFunction(() => {
    const dashboard = document.querySelector("#dashboard");
    return dashboard && !dashboard.hidden && !dashboard.inert;
  });
  await page.waitForFunction(() => document.querySelector("#guild-avatar img")?.getAttribute("src")?.includes("test-icon.png"));

  // A stale record cache must remain usable when its network refresh fails.
  const cacheRecovery = await page.evaluate(async () => {
    const list = document.createElement("div");
    list.id = "cache-recovery-test-list";
    list.addEventListener("click", () => { list.dataset.actionActivated = "true"; });
    document.body.append(list);
    const params = new URLSearchParams({ probe: "offline" });
    const grants = [
      "dashboard.view", "staff.view", "contributions.view", "suggestions.view",
      "polls.view", "forum.view", "forum.create", "forum.edit", "forum.delete",
      "guild.analytics.view", "permissions.manage"
    ].sort().join(",");
    const key = "ng-record-panel:677097700654841876:" + grants + ":cache-regression:" + params.toString();
    sessionStorage.setItem(key, JSON.stringify({
      key, version: 2, savedAt: Date.now(),
      nodes: { "cache-recovery-test-list": { html: '<button id="cache-recovery-action">Cached action</button>' } }
    }));
    let errorMessage = "";
    try {
      await window.fetchRecordPanel("cache-regression", params, ["cache-recovery-test-list"], "/api/cache-regression");
    } catch (error) {
      errorMessage = error?.message || String(error);
    }
    return {
      errorMessage,
      inert: list.inert,
      ariaBusy: list.getAttribute("aria-busy"),
      cacheState: list.dataset.cacheState,
      cachedButtonVisible: !!list.querySelector("#cache-recovery-action")
    };
  });
  assert.match(cacheRecovery.errorMessage, /simulated cache refresh failure/);
  assert.equal(cacheRecovery.cachedButtonVisible, true, "failed refresh must keep cached rows visible");
  assert.equal(cacheRecovery.inert, false, "failed refresh must release the stale list from inert");
  assert.equal(cacheRecovery.ariaBusy, "false", "failed refresh must clear aria-busy");
  assert.equal(cacheRecovery.cacheState, "offline", "the preserved snapshot should be identifiable as offline cache");
  await page.locator("#cache-recovery-action").click();
  assert.equal(await page.locator("#cache-recovery-test-list").getAttribute("data-action-activated"), "true", "cached controls must receive real clicks after a failed refresh");

  await page.locator("#nav-open").click();
  await page.locator("#navigation-backdrop").waitFor({ state: "visible" });
  await page.waitForFunction(() =>
    document.querySelector("#navigation-backdrop")?.open &&
    document.querySelector("#nav-open")?.getAttribute("aria-expanded") === "true"
  );
  assert.equal(await page.locator("#nav-close").evaluate(node => document.activeElement === node), true,
    "opening navigation must move keyboard focus into the drawer");
  assert.ok(!pageErrors.some(message => /gesture is not defined/i.test(message)),
    "opening navigation must not trigger an undefined gesture state error");
  const drawerFocus = page.locator("#navigation-drawer a[href], #navigation-drawer button:not([disabled])");
  const firstDrawerControl = drawerFocus.first();
  const lastDrawerControl = drawerFocus.last();
  await firstDrawerControl.focus();
  await page.keyboard.press("Shift+Tab");
  assert.equal(await lastDrawerControl.evaluate(node => document.activeElement === node), true,
    "Shift+Tab from the first drawer control must wrap to the last control");
  await lastDrawerControl.focus();
  await page.keyboard.press("Tab");
  assert.equal(await firstDrawerControl.evaluate(node => document.activeElement === node), true,
    "Tab from the last drawer control must wrap to the first control");
  await page.keyboard.press("Escape");
  await page.locator("#navigation-backdrop").waitFor({ state: "hidden", timeout: 1500 });
  assert.equal(await page.locator("#nav-open").evaluate(node => document.activeElement === node), true,
    "Escape must close navigation and restore focus to its opener");

  const openingMotion = await measureDrawerMotion(page, "open");
  assert.ok(openingMotion.elapsed >= 80 && openingMotion.distinctPositions >= 4,
    `opening must use a real multi-frame native scroll, not a jump: ${JSON.stringify(openingMotion)}`);
  const closingMotion = await measureDrawerMotion(page, "close");
  assert.ok(closingMotion.elapsed >= 80 && closingMotion.distinctPositions >= 4,
    `closing must use a real multi-frame native scroll, not a jump: ${JSON.stringify(closingMotion)}`);

  // Reverse direction while the browser's native smooth scroll is still moving.
  await page.locator("#nav-open").click();
  await page.waitForTimeout(55);
  await page.locator("#nav-close").click();
  await page.locator("#navigation-backdrop").waitFor({ state: "hidden", timeout: 1500 });
  await page.locator("#nav-open").click();
  await page.locator("#navigation-drawer").waitFor({ state: "visible" });
  await page.waitForTimeout(60);
  await page.locator("#nav-close").click();
  await page.waitForTimeout(45);
  await page.locator("#nav-open").click();
  await page.locator("#navigation-drawer").waitFor({ state: "visible" });
  await page.locator("#nav-close").click();
  await page.locator("#navigation-backdrop").waitFor({ state: "hidden", timeout: 1500 });

  await page.locator("#nav-open").click();
  await page.locator("#navigation-drawer").waitFor({ state: "visible" });
  assert.equal(await page.locator("#guild-analytics-tab").isVisible(), true);
  const overviewOrder = await page.evaluate(() => {
    const overview = document.querySelector("#guild-analytics-tab").closest(".nav-category");
    return [...overview.querySelectorAll(".channel-link")].map(node => node.dataset.tab);
  });
  assert.ok(overviewOrder.indexOf("workspace-home") < overviewOrder.indexOf("guild-analytics"));
  assert.ok(overviewOrder.indexOf("guild-analytics") < overviewOrder.indexOf("staff"));

  await page.locator("#nav-close").click();
  await page.locator("#navigation-backdrop").waitFor({ state: "hidden", timeout: 1500 });
  assert.equal(await page.locator("#nav-open").evaluate(node => document.activeElement === node), true,
    "the close button must restore focus to the navigation opener");

  const shortSwipe = await dispatchTouchSwipe(page, 160, 420, 178, 422);
  assert.equal(shortSwipe.dialogOpen, false,
    "a short accidental horizontal movement must not open navigation");
  const verticalSwipe = await dispatchTouchSwipe(page, 160, 420, 176, 540);
  assert.equal(verticalSwipe.dialogOpen, false,
    "a predominantly vertical movement must remain a page scroll, not open navigation");

  const openingTracking = await dispatchTouchSwipe(page, 160, 420, 340, 424);
  assert.equal(openingTracking.dialogOpenDuringDrag, true, "a deliberate full-screen swipe must promote the drawer during the gesture");
  assert.ok(Math.abs(openingTracking.dragScrollLeft - (openingTracking.maxScroll - 90)) <= 4,
    "opening must track the entire finger displacement 1:1, including the activation threshold");
  assert.equal(openingTracking.shellTouchAction, "pan-y",
    "the page must reserve horizontal gestures for the full-screen drawer bridge before touchmove begins");
  assert.equal(openingTracking.dragScrollBehavior, "auto",
    "finger tracking must disable smooth interpolation while the finger is down");
  assert.equal(openingTracking.scrollBehavior, "smooth",
    "native smooth settling must be restored after the finger is released");
  assert.equal(openingTracking.dialogOpen, true,
    "a right swipe starting in the middle of the screen must open navigation");
  assert.equal(openingTracking.expanded, true, "the trigger must expose the fully-open state to assistive technology");

  const closingTracking = await dispatchTouchSwipe(page, 350, 420, 100, 424);
  assert.ok(Math.abs(closingTracking.dragScrollLeft - 125) <= 4,
    "closing must track the entire leftward finger displacement 1:1, including the activation threshold");
  assert.equal(closingTracking.dialogOpen, false,
    "a left swipe starting on the right side must close the drawer");

  const rightOpening = await dispatchTouchSwipe(page, 240, 180, 380, 184);
  assert.equal(rightOpening.dialogOpen, true, "a right swipe starting near the right edge must open navigation: " + JSON.stringify(rightOpening));
  const centerClosing = await dispatchTouchSwipe(page, 210, 420, 55, 424);
  assert.equal(centerClosing.dialogOpen, false, "a left swipe starting in the center must close navigation");
  const leftOpening = await dispatchTouchSwipe(page, 20, 420, 190, 424);
  assert.equal(leftOpening.dialogOpen, true, "a right swipe starting near the left edge must open navigation");
  await page.keyboard.press("Escape");
  await page.locator("#navigation-backdrop").waitFor({ state: "hidden", timeout: 1500 });

  // Guide content uses comfortable inset spacing inside its section cards.
  const guidePadding = await page.locator("#guide-section-1").evaluate(node => {
    const style = getComputedStyle(node);
    return { left: parseFloat(style.paddingLeft), right: parseFloat(style.paddingRight), top: parseFloat(style.paddingTop) };
  });
  assert.ok(guidePadding.left >= 16 && guidePadding.right >= 16 && guidePadding.top >= 18,
    "guide text must have comfortable spacing from its card borders");

  // Open the actual forum tab before testing its folded search controls.
  await page.locator("#nav-open").click();
  await page.locator("#forum-tab").click();
  await page.locator("#forum-panel").waitFor({ state: "visible" });
  const forumSearchDisclosure = page.locator("#forum-panel .forum-search-disclosure");
  assert.equal(await forumSearchDisclosure.evaluate(node => node.open), false);
  await forumSearchDisclosure.locator("summary").click();
  assert.equal(await forumSearchDisclosure.evaluate(node => node.open), true);
  await forumSearchDisclosure.locator("summary").click();
  assert.equal(await forumSearchDisclosure.evaluate(node => node.open), false);

  // The API-backed renderer must produce a single natural-height message and translated action.
  await page.waitForFunction(() => document.querySelectorAll("#forum-messages [data-forum-id]").length === 1);
  const deleteButton = page.locator('#forum-messages button[data-forum-action="delete"]');
  assert.equal(await deleteButton.textContent(), "Delete", "the dynamic delete action must use the selected English locale");
  assert.equal(await deleteButton.getAttribute("aria-label"), "Delete");
  await page.locator("#user-menu-toggle").click();
  await page.locator("#user-menu-language").selectOption("zh-Hans");
  assert.equal(await deleteButton.textContent(), "删除", "forum delete action must translate to Simplified Chinese");
  await page.locator("#user-menu-language").selectOption("zh-Hant");
  assert.equal(await deleteButton.textContent(), "刪除", "forum delete action must display Traditional Chinese");
  await page.locator("#user-menu-language").selectOption("en");
  assert.equal(await deleteButton.textContent(), "Delete", "forum delete action must return to English");
  await page.locator("#user-menu-toggle").click();
  const singleForumLayout = await page.locator("#forum-messages").evaluate(node => ({
    height: node.getBoundingClientRect().height,
    scrollHeight: node.scrollHeight,
    clientHeight: node.clientHeight,
    overflowY: getComputedStyle(node).overflowY,
    scrollBehavior: getComputedStyle(node).scrollBehavior
  }));
  const initialViewportHeight = await page.evaluate(() => window.innerHeight);
  assert.ok(singleForumLayout.height < initialViewportHeight * 0.35,
    "a single message must not leave a large fixed-height blank scrollport");
  assert.ok(singleForumLayout.scrollHeight <= singleForumLayout.clientHeight + 1,
    "a short list must size to its content");
  assert.equal(singleForumLayout.overflowY, "auto");
  assert.equal(singleForumLayout.scrollBehavior, "auto");

  await forumSearchDisclosure.locator("summary").click();
  await page.locator("#forum-search").fill("no matching forum fixture");
  await page.locator(".forum-filter-empty").waitFor({ state: "visible" });
  assert.equal(await page.locator(".forum-filter-empty").textContent(), "No messages match this search.");
  await page.locator("#forum-search").fill("");
  await forumSearchDisclosure.locator("summary").click();

  // A swipe over a short list must naturally chain to the page instead of getting trapped.
  await page.setViewportSize({ width: 390, height: 700 });
  assert.ok(await page.evaluate(() => document.documentElement.scrollHeight > window.innerHeight),
    "the complete forum page must have enough natural content to scroll");
  await page.evaluate(() => window.scrollTo(0, 0));
  const shortListTouchSession = await page.context().newCDPSession(page);
  await shortListTouchSession.send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 1 });
  const shortListTouchPoint = await page.locator("#forum-messages").evaluate(node => {
    const rect = node.getBoundingClientRect();
    return { x: Math.round(rect.left + rect.width / 2), y: Math.round(rect.top + rect.height / 2) };
  });
  await shortListTouchSession.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x: shortListTouchPoint.x, y: shortListTouchPoint.y, id: 1, radiusX: 2, radiusY: 2, force: 1 }]
  });
  for (let step = 1; step <= 4; step++) {
    await shortListTouchSession.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x: shortListTouchPoint.x, y: shortListTouchPoint.y - step * 42, id: 1, radiusX: 2, radiusY: 2, force: 1 }]
    });
  }
  await shortListTouchSession.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await page.waitForFunction(() => window.scrollY > 0);
  assert.ok(await page.evaluate(() => window.scrollY > 0),
    "a short forum list must not trap page scrolling");
  await shortListTouchSession.send("Emulation.setTouchEmulationEnabled", { enabled: false });
  await shortListTouchSession.detach();
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.setViewportSize({ width: 390, height: 844 });

  // Populate 36 real API-rendered messages to exercise inner scrolling and refresh position preservation.
  forumFixtureCount = 36;
  await page.locator("#forum-refresh").click();
  await page.waitForFunction(() => document.querySelectorAll("#forum-messages [data-forum-id]").length === 36);
  const forumScrollStyle = await page.locator("#forum-messages").evaluate(node => {
    const style = getComputedStyle(node);
    return {
      display: style.display,
      flexDirection: style.flexDirection,
      overflowY: style.overflowY,
      height: node.getBoundingClientRect().height,
      clientHeight: node.clientHeight,
      scrollHeight: node.scrollHeight
    };
  });
  assert.equal(forumScrollStyle.display, "flex");
  assert.equal(forumScrollStyle.flexDirection, "column");
  assert.equal(forumScrollStyle.overflowY, "auto");
  assert.ok(forumScrollStyle.scrollHeight > forumScrollStyle.clientHeight,
    "a long real message list must scroll independently");
  assert.ok(forumScrollStyle.height < initialViewportHeight * 0.65,
    "the long list must be bounded without forcing short lists to a fixed height");

  await page.locator("#forum-messages").evaluate(node => { node.scrollTop = 260; });
  const scrollBeforeRefresh = await page.locator("#forum-messages").evaluate(node => node.scrollTop);
  await page.locator("#forum-refresh").click();
  await page.waitForFunction(() => !document.querySelector("#forum-refresh").disabled);
  const scrollAfterRefresh = await page.locator("#forum-messages").evaluate(node => node.scrollTop);
  assert.ok(Math.abs(scrollAfterRefresh - scrollBeforeRefresh) <= 2,
    "manual refresh must preserve the current reading position");

  await page.locator("#forum-messages").evaluate(node => { node.scrollTop = 0; });
  await page.locator("#forum-messages").hover();
  await page.mouse.wheel(0, 520);
  await page.waitForFunction(() => document.querySelector("#forum-messages").scrollTop > 0);

  await page.locator("#forum-messages").evaluate(node => { node.scrollTop = 0; });
  await page.evaluate(() => window.scrollTo(0, 0));
  const pageScrollBeforeTouch = await page.evaluate(() => window.scrollY);
  const touchSession = await page.context().newCDPSession(page);
  await touchSession.send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 1 });
  const touchPoint = await page.locator("#forum-messages").evaluate(node => {
    const rect = node.getBoundingClientRect();
    return { x: Math.round(rect.left + rect.width / 2), y: Math.round(rect.top + Math.min(120, rect.height / 2)) };
  });
  await touchSession.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x: touchPoint.x, y: touchPoint.y, id: 1, radiusX: 2, radiusY: 2, force: 1 }]
  });
  for (let step = 1; step <= 5; step++) {
    await touchSession.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x: touchPoint.x, y: touchPoint.y - step * 48, id: 1, radiusX: 2, radiusY: 2, force: 1 }]
    });
  }
  await touchSession.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await page.waitForFunction(() => document.querySelector("#forum-messages").scrollTop > 0);
  assert.ok(await page.locator("#forum-messages").evaluate(node => node.scrollTop > 0),
    "a touch swipe must scroll the real forum message list");
  assert.equal(await page.evaluate(() => window.scrollY), pageScrollBeforeTouch,
    "an overflowing message list should receive the touch gesture");
  await touchSession.send("Emulation.setTouchEmulationEnabled", { enabled: false });
  await touchSession.detach();

  await page.setViewportSize({ width: 360, height: 800 });
  const narrowForumLayout = await page.evaluate(() => {
    const card = document.querySelector("#forum-messages .forum-message");
    const actions = card.querySelector(".forum-message-actions");
    const cardRect = card.getBoundingClientRect();
    const actionRect = actions.getBoundingClientRect();
    return {
      viewport: document.documentElement.clientWidth,
      document: document.documentElement.scrollWidth,
      cardRight: cardRect.right,
      actionsRight: actionRect.right,
      deleteVisible: actions.querySelector('[data-forum-action="delete"]').getBoundingClientRect().width > 0
    };
  });
  assert.ok(narrowForumLayout.document <= narrowForumLayout.viewport,
    "the forum must not create horizontal overflow at 360px");
  assert.ok(narrowForumLayout.actionsRight <= narrowForumLayout.cardRight + 1,
    "action buttons must remain inside the message card");
  assert.ok(narrowForumLayout.deleteVisible);
  await page.setViewportSize({ width: 390, height: 844 });

  // The complete site header must remain available while scrolling any long page.
  await page.evaluate(() => window.scrollTo(0, 900));
  await page.waitForTimeout(80);
  const stickyHeader = await page.evaluate(() => {
    const header = document.querySelector(".topbar");
    const rect = header.getBoundingClientRect();
    return {
      position: getComputedStyle(header).position,
      top: Math.round(rect.top),
      bottom: Math.round(rect.bottom),
      brand: document.querySelector(".brand").getBoundingClientRect().height,
      menu: document.querySelector("#nav-open").getBoundingClientRect().height,
      account: document.querySelector("#user-slot").getBoundingClientRect().height
    };
  });
  assert.equal(stickyHeader.position, "sticky", "site header must use sticky positioning");
  assert.equal(stickyHeader.top, 0, "site header must stay at the top of the viewport");
  assert.ok(stickyHeader.brand > 0 && stickyHeader.menu > 0 && stickyHeader.account > 0,
    "brand, navigation menu and account avatar must remain visible while scrolling");
  await page.evaluate(() => window.scrollTo(0, 0));



  await page.locator("#user-menu-toggle").click();
  await page.locator("#user-menu-panel").waitFor({ state: "visible" });
  assert.equal(await page.locator(".user-menu-account-value").nth(0).textContent(), "Responsive Test");
  assert.equal(await page.locator(".user-menu-account-value").nth(1).textContent(), "677097700654841876");
  assert.equal(await page.locator(".user-menu-account-value").nth(2).textContent(), "測試工作人員");
  await page.locator("#user-menu-theme").selectOption("light");
  assert.equal(await page.locator("html").getAttribute("data-theme"), "light");
  await page.locator("#user-menu-language").selectOption("en");
  assert.equal(await page.locator("html").getAttribute("lang"), "en");
  assert.equal(await page.locator("#user-menu-panel h3").first().textContent(), "Account");
  await page.evaluate(() => {
    window.__localeTextProbe = document.createTextNode("重新整理");
    window.__pollSubtitleProbe = document.createTextNode("建立議案、參與投票及查看票數");
    window.__forumSearchProbe = document.createTextNode("搜尋訊息");
    document.body.append(window.__localeTextProbe, window.__pollSubtitleProbe, window.__forumSearchProbe);
  });
  await page.waitForFunction(() => window.__localeTextProbe?.nodeValue === "Refresh" && window.__pollSubtitleProbe?.nodeValue === "Create polls, vote, and view results" && window.__forumSearchProbe?.nodeValue === "Search messages");
  const recordProbe = await page.evaluate(() => {
    const node = document.createElement("div");
    node.id = "locale-record-probe";
    node.innerHTML = '<span class="probe-number">編號 #6</span><span class="probe-points">+100 分</span><span class="probe-category">類別：開發工作</span><span class="probe-custom-category">類別：超沒用</span><span class="probe-created">建立：2026-11-25 • 11:12 • UTC+8</span><span class="probe-description">沒有貢獻</span><span class="probe-action">同意</span><span class="probe-category-label">類別：</span><span class="probe-reason-label">退回原因：</span><span class="probe-returned-by-label">退回者：</span><span class="discord-role-badge">營運方</span><span class="probe-reason">回退原因：風樣超有用</span><b class="contribution-record-person">風樣</b><b class="contribution-record-person">九月sama</b><small class="contribution-record-discord-id">677097700654841876</small>';
    document.body.appendChild(node);
    return true;
  });
  assert.equal(await page.locator("#locale-record-probe .probe-description").textContent(), "沒有貢獻");
  assert.equal(await page.locator("#locale-record-probe .probe-number").textContent(), "No. #6");
  assert.equal(await page.locator("#locale-record-probe .probe-points").textContent(), "+100 points");
  assert.equal(await page.locator("#locale-record-probe .probe-category-label").textContent(), "Category: ");
  assert.equal(await page.locator("#locale-record-probe .probe-reason-label").textContent(), "Return reason: ");
  assert.equal(await page.locator("#locale-record-probe .probe-returned-by-label").textContent(), "Returned by: ");
  assert.equal(await page.locator("#locale-record-probe .probe-category").textContent(), "Category: Development");
  assert.equal(await page.locator("#locale-record-probe .probe-category").textContent(), "Category: Development");
  assert.equal(await page.locator("#locale-record-probe .probe-custom-category").textContent(), "Category: 超沒用");
  assert.equal(await page.locator("#locale-record-probe .probe-created").textContent(), "Created: 2026-11-25 • 11:12 • UTC+8");
  assert.equal(await page.locator("#locale-record-probe .probe-action").textContent(), "Approve");
  assert.equal(await page.locator("#locale-record-probe .probe-description").textContent(), "沒有貢獻");
  assert.equal(await page.locator("#locale-record-probe .discord-role-badge").textContent(), "Operations");
  assert.equal(await page.locator("#locale-record-probe .probe-reason").textContent(), "Return reason: 風樣超有用");

  assert.equal(await page.locator("#locale-record-probe .contribution-record-person").nth(0).textContent(), "風樣");
  assert.equal(await page.locator("#locale-record-probe .contribution-record-person").nth(1).textContent(), "九月sama");
  assert.equal(await page.locator("#locale-record-probe .contribution-record-discord-id").textContent(), "677097700654841876");
  await page.locator("#user-menu-language").selectOption("zh-Hans");
  await page.waitForFunction(() => document.querySelector("#locale-record-probe .probe-number")?.textContent === "编号 #6");
  assert.equal(await page.locator("#locale-record-probe .probe-custom-category").textContent(), "类别：超沒用");
  assert.equal(await page.locator("#locale-record-probe .probe-description").textContent(), "沒有貢獻");
  assert.equal(await page.locator("#locale-record-probe .probe-reason").textContent(), "退回原因：風樣超有用");
  assert.equal(translationRequests, 0, "free text must never be sent to the translation API");
  assert.equal(await page.locator("#locale-record-probe .probe-points").textContent(), "+100 分");
  assert.equal(await page.locator("#locale-record-probe .probe-category").textContent(), "类别：开发工作");
  assert.equal(await page.locator("#locale-record-probe .probe-custom-category").textContent(), "类别：超沒用");
  assert.equal(await page.locator("#locale-record-probe .probe-created").textContent(), "创建：2026-11-25 • 11:12 • UTC+8");
  assert.equal(await page.locator("#locale-record-probe .probe-description").textContent(), "沒有貢獻");
  assert.equal(await page.locator("#locale-record-probe .probe-action").textContent(), "同意");
  assert.equal(await page.locator("#locale-record-probe .probe-description").textContent(), "沒有貢獻");
  assert.equal(await page.locator("#locale-record-probe .discord-role-badge").textContent(), "运营方");
  assert.equal(await page.locator("#locale-record-probe .probe-reason").textContent(), "退回原因：風樣超有用");

  await page.locator("#user-menu-language").selectOption("zh-Hant");
  assert.equal(await page.locator("#user-menu-panel h3").first().textContent(), "帳號");
  assert.equal(await page.evaluate(() => window.__localeTextProbe.nodeValue), "重新整理");
  await page.locator("#user-menu-theme").selectOption("dark");
  await page.locator("#user-menu-toggle").click();

  await page.evaluate(() => {
    document.querySelectorAll("#dashboard .panel").forEach(panel => { panel.hidden = false; });
    const longDiscordId = "123456789012345678";
    const longName = "測試工作人員長名稱 ".repeat(8).trim();
    for (const list of document.querySelectorAll("#dashboard .records, #dashboard .staff-list")) {
      const card = document.createElement("article");
      card.className = list.classList.contains("staff-list") ? "staff-card" : "record";
      const main = document.createElement("div");
      main.className = "staff-main";
      const name = document.createElement("b");
      name.textContent = longName;
      const id = document.createElement("small");
      id.textContent = longDiscordId;
      main.append(name, id);
      card.append(main);
      list.append(card);
    }
  });

  for (const width of [360, 390, 430]) {
    await page.setViewportSize({ width, height: 844 });
    await page.waitForTimeout(80);
    const metrics = await page.evaluate(() => ({
      viewport: window.innerWidth,
      document: document.documentElement.scrollWidth,
      body: document.body.scrollWidth,
      offenders: [...document.querySelectorAll("body *")].map(el => {
        const r = el.getBoundingClientRect();
        return { tag: el.tagName, id: el.id, className: typeof el.className === "string" ? el.className : "", left: Math.round(r.left), right: Math.round(r.right), width: Math.round(r.width), text: (el.innerText || "").slice(0, 50) };
      }).filter(x => x.right > window.innerWidth + 1 || x.left < -1).sort((a,b) => b.right-a.right).slice(0, 12)
    }));
    assert.ok(
      metrics.document <= width + 1 && metrics.body <= width + 1,
      `Horizontal overflow at ${width}px: ${JSON.stringify(metrics)}`
    );
  }
  for (const width of [768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const metrics = await page.evaluate(() => ({
      document: document.documentElement.scrollWidth,
      body: document.body.scrollWidth
    }));
    assert.ok(metrics.document <= width + 1 && metrics.body <= width + 1,
      `Dashboard horizontal overflow at ${width}px: ${JSON.stringify(metrics)}`);
  }


  const loggedOutPage = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await loggedOutPage.route("https://cdn.discordapp.com/**", route => route.fulfill({
    status: 200, contentType: "image/png",
    body: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jvWQAAAAASUVORK5CYII=", "base64")
  }));
  await loggedOutPage.route("**/api/me", route => route.fulfill({
    status: 401, contentType: "application/json", body: JSON.stringify({ staff: null })
  }));
  await loggedOutPage.route("**/public/guild-icon", route => route.fulfill({
    status: 200, contentType: "application/json",
    body: JSON.stringify({ iconUrl: "https://cdn.discordapp.com/icons/982514140943896656/test-icon.png?size=128", iconHash: "test-icon" })
  }));
  await loggedOutPage.goto(origin, { waitUntil: "networkidle" });
  await loggedOutPage.waitForFunction(() => !document.querySelector("#welcome")?.hidden && !document.querySelector("#public-settings")?.hidden);
  assert.equal(await loggedOutPage.locator("#nav-open").isVisible(), false, "navigation must be hidden before login");
  await loggedOutPage.locator("#public-ui-language").selectOption("en");
  assert.equal(await loggedOutPage.locator("html").getAttribute("lang"), "en");
  await loggedOutPage.locator("#public-ui-theme").selectOption("light");
  assert.equal(await loggedOutPage.locator("html").getAttribute("data-theme"), "light");
  assert.equal(await loggedOutPage.locator("#guild-avatar img").getAttribute("src"), "https://cdn.discordapp.com/icons/982514140943896656/test-icon.png?size=128");
  for (const width of [360, 390, 430, 768, 1024, 1440]) {
    await loggedOutPage.setViewportSize({ width, height: 844 });
    await loggedOutPage.waitForTimeout(60);
    const headerMetrics = await loggedOutPage.evaluate(() => ({
      viewport: window.innerWidth,
      document: document.documentElement.scrollWidth,
      header: Math.ceil(document.querySelector(".topbar").getBoundingClientRect().right)
    }));
    assert.ok(headerMetrics.document <= width + 1, `Pre-login header overflow at ${width}px: ${JSON.stringify(headerMetrics)}`);
  }
  await loggedOutPage.close();

  const privacyPage = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await privacyPage.route("https://cdn.discordapp.com/**", route => route.fulfill({
    status: 200, contentType: "image/png",
    body: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jvWQAAAAASUVORK5CYII=", "base64")
  }));
  await privacyPage.route("**/api/me", route => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ staff: { discordId: "677097700654841876", username: "Responsive Test", globalName: "Responsive Test", roleTitle: "測試工作人員", avatar: "https://cdn.discordapp.com/avatars/677097700654841876/test.png" }, permissions: ["dashboard.view","staff.view","contributions.view","suggestions.view","polls.view","forum.view","guild.analytics.view","permissions.manage"] }) }));
  await privacyPage.route("**/auth/logout", route => route.fulfill({ status: 200, contentType: "application/json", body: "{}" }));
  await privacyPage.route("**/public/guild-icon", route => route.fulfill({
    status: 200, contentType: "application/json",
    body: JSON.stringify({ iconUrl: "https://cdn.discordapp.com/icons/982514140943896656/test-icon.png?size=128", iconHash: "test-icon" })
  }));
  await privacyPage.addInitScript(() => localStorage.setItem("ng-language", "en"));
  await privacyPage.goto(origin + "/privacy.html", { waitUntil: "networkidle" });
  await privacyPage.waitForFunction(() => document.querySelector("#guild-avatar img")?.getAttribute("src")?.includes("test-icon.png"));
  await privacyPage.waitForFunction(() => document.querySelector("#user-menu-toggle") && !document.querySelector("#nav-open").hidden);
  await privacyPage.waitForFunction(() => document.documentElement.lang === "en" && document.querySelector("h1")?.textContent === "Privacy Notice");
  assert.equal(await privacyPage.locator("html").getAttribute("lang"), "en");
  assert.equal(await privacyPage.locator("h1").textContent(), "Privacy Notice");
  await privacyPage.locator("#user-menu-toggle").click();
  assert.equal(await privacyPage.locator(".user-menu-account-value").nth(0).textContent(), "Responsive Test");
  assert.equal(await privacyPage.locator(".user-menu-account-value").nth(1).textContent(), "677097700654841876");
  assert.equal(await privacyPage.locator("#navigation-drawer [data-privacy-tab=privacy]").count(), 0, "privacy notice must not appear in navigation");
  assert.equal(await privacyPage.locator("#navigation-drawer [data-privacy-tab=announcements]").count(), 1, "privacy navigation must include the announcements channel like the dashboard");
  await privacyPage.locator("#nav-open").click();
  assert.equal(await privacyPage.locator("#operations-category").isVisible(), true, "operations navigation must appear for accounts with permissions.manage");
  assert.equal(await privacyPage.locator("#nav-close").evaluate(node => document.activeElement === node), true, "privacy navigation must move focus into the drawer");
  await privacyPage.locator("#nav-close").click();
  await privacyPage.locator("#navigation-backdrop").waitFor({ state: "hidden", timeout: 1500 });
  assert.equal(await privacyPage.locator("#nav-open").evaluate(node => document.activeElement === node), true, "privacy navigation close must restore focus");
  const privacyOpeningTracking = await dispatchTouchSwipe(privacyPage, 180, 320, 350, 324);
  assert.ok(privacyOpeningTracking.dragScrollLeft < privacyOpeningTracking.maxScroll - 24,
    "privacy drawer must track the finger through the native scroll container");
  assert.equal(privacyOpeningTracking.dialogOpen, true, "privacy page must open from a full-screen center swipe");
  const privacyClosingTracking = await dispatchTouchSwipe(privacyPage, 320, 320, 150, 324);
  assert.ok(privacyClosingTracking.dragScrollLeft > 0, "privacy drawer must track the closing finger movement");
  assert.equal(privacyClosingTracking.dialogOpen, false, "privacy page must close from a full-screen swipe");
  await privacyPage.locator("#user-menu-toggle").click();
  await privacyPage.locator("#user-menu-language").selectOption("zh-Hans");
  assert.equal(await privacyPage.locator("html").getAttribute("lang"), "zh-Hans");
  assert.equal(await privacyPage.locator("h1").textContent(), "个人资料及隐私声明");
  await privacyPage.evaluate(() => window.scrollTo(0, 700));
  await privacyPage.waitForTimeout(80);
  const privacySticky = await privacyPage.evaluate(() => {
    const header = document.querySelector(".privacy-site-header");
    return { position: getComputedStyle(header).position, top: Math.round(header.getBoundingClientRect().top), brand: header.querySelector(".brand").getBoundingClientRect().height, menu: header.querySelector("#nav-open").getBoundingClientRect().height, account: header.querySelector("#user-slot").getBoundingClientRect().height };
  });
  assert.equal(privacySticky.position, "sticky", "privacy page header must remain sticky");
  assert.equal(privacySticky.top, 0, "privacy page header must stay at viewport top");
  assert.ok(privacySticky.brand > 0 && privacySticky.menu > 0 && privacySticky.account > 0, "privacy page must show the same navigation, brand and account avatar");
  for (const width of [360, 390, 430, 768, 1024, 1440]) {
    await privacyPage.setViewportSize({ width, height: 844 });
    const overflow = await privacyPage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    assert.equal(overflow, false, `privacy page must not overflow horizontally at ${width}px`);
  }
  await privacyPage.close();

  const onboardingPage = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await onboardingPage.route("**/api/platform/workspace", route => route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify({
      organizations: [{
        organizationId: "org-responsive",
        displayName: "Responsive Organization",
        communities: [{ communityId: "community-responsive", displayName: "Responsive Community" }]
      }]
    })
  }));
  await onboardingPage.route("**/auth/logout", route => route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify({ ok: true })
  }));
  await onboardingPage.goto(origin + "/platform-onboarding.html", { waitUntil: "networkidle" });
  await onboardingPage.locator(".workspace-card").waitFor();
  assert.equal(await onboardingPage.locator("h1").textContent(), "你的工作空間");
  assert.equal(await onboardingPage.locator(".workspace-card h2").textContent(), "Responsive Organization");
  assert.equal(await onboardingPage.locator(".community-item").textContent(), "Responsive Community");
  for (const width of [360, 390, 430, 768, 1024, 1440]) {
    await onboardingPage.setViewportSize({ width, height: 844 });
    const overflow = await onboardingPage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    assert.equal(overflow, false, `platform onboarding must not overflow horizontally at ${width}px`);
  }
  await onboardingPage.locator("#logout-workspace").click();
  await onboardingPage.waitForFunction(() => document.querySelector("#load-status")?.textContent?.startsWith("已安全登出。"));
  await onboardingPage.close();

  console.log("PASS：平台工作空間在 360px、390px、430px、768px、1024px 及 1440px 均沒有水平溢出");
  console.log("PASS：360px、390px、430px 手機、768px 平板及 1024px／1440px 桌面視窗均沒有水平溢出");
} finally {
  if (browser) await browser.close();
  await new Promise(resolveClose => server.close(resolveClose));
}

// Run against a local account build only. All browser profiles are temporary.
const assert = require("node:assert/strict");
const { isDeepStrictEqual } = require("node:util");
const { chromium } = require("playwright");

const port = Number(process.argv[2] || 8787);
assert(Number.isInteger(port) && port > 0 && port < 65536, "Supply the local Wrangler port.");
const source = "http://localhost:" + port;
const target = "http://127.0.0.1:" + port;
const profile = { viewport: { width: 375, height: 812 }, reducedMotion: "reduce" };

async function checkSample(context) {
  const page = await context.newPage();
  const requests = [];
  page.on("request", request => requests.push(new URL(request.url()).pathname));
  await page.addInitScript(() => {
    const open = indexedDB.open.bind(indexedDB);
    window.archiveChecks = 0;
    indexedDB.open = (...args) => {
      window.archiveChecks++;
      return open(...args);
    };
  });
  const response = await page.goto(target + "/?release=check");
  assert.match(response.headers()["content-security-policy"], /frame-ancestors 'none'/);
  await page.waitForSelector("#sign-in-button");
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  assert(!requests.some(path => path.startsWith("/assets/demo/")));
  // Signed-out startup checks for an existing session. The sample must not.
  await page.evaluate(() => { window.archiveChecks = 0; });
  await page.click("#explore-demo");
  await page.waitForSelector("#demo-welcome");
  await page.click("[data-demo-destination=map]");
  await page.getByRole("button", { name: "Culinary Peaks" }).first().click();
  for (const tab of ["journal", "ideas"]) {
    await page.locator("[data-nav=" + tab + "]:visible").first().click();
    await page.waitForSelector("[data-screen=" + tab + "]:visible");
  }
  assert.equal(await page.evaluate(() => window.archiveChecks), 0);
  await page.waitForFunction(async () => !!(await caches.match("./assets/demo/demo-content.json", { ignoreSearch: true })));
  await context.setOffline(true);
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForSelector("#demo-welcome");
  assert.equal(await page.evaluate(() => window.archiveChecks), 0);
  await context.setOffline(false);
  await page.goto(target + "/admin/");
  await page.waitForSelector("#sign-in:visible");
  assert.equal(await page.evaluate(() => WIM_AUTH_CONFIG.redirectUri), target + "/admin/");
  await page.goto(target + "/privacy/");
  await page.waitForSelector("h1");
}

async function checkCaptureGuard(context) {
  const page = await context.newPage();
  const openCapture = async () => {
    await page.goto(target + "/?auth=fake&account=unsaved&voice=fake&assist=fake");
    await page.waitForSelector("#move-restore");
  };
  const assertGuarded = async () => {
    assert(await page.locator("#move-archive").isHidden());
    // Even an already queued click must not navigate away from the draft.
    await page.evaluate(() => document.querySelector("#move-restore").click());
    assert(await page.locator("[data-screen=capture]").isVisible());
  };
  await openCapture();
  await page.locator("#move-restore").press("Enter");
  await page.waitForFunction(() => document.activeElement.id === "backup-file-input");
  await page.click("#backup-back");
  await page.waitForFunction(() => document.activeElement.id === "move-restore");
  await page.fill("#dish-name", "Noodle soup");
  await assertGuarded();
  assert.equal(await page.inputValue("#dish-name"), "Noodle soup");
  await openCapture();
  await page.setInputFiles("#capture-library-input", require("node:path").resolve(
    __dirname, "../../prototypes/capture-flow/assets/sample-oyakodon.jpg",
  ));
  await assertGuarded();
  await page.waitForSelector("#photo-preview:visible");
  await openCapture();
  assert(await page.evaluate(() => {
    document.querySelector("#mic-button").click();
    return document.querySelector("#move-archive").hidden;
  }), "Restore must disappear before voice authorization returns.");
  await page.waitForFunction(() => document.querySelector("#mic-button").textContent.includes("Done"));
  await assertGuarded();
  await page.click("#mic-button");
  await page.waitForFunction(() => document.querySelector("#transcript").value.length > 0);
  await assertGuarded();
}

async function checkTransfer(context) {
  const from = await context.newPage();
  const to = await context.newPage();
  const summary = page => page.evaluate(() => WhatIMadeBackup.getArchiveSummary());
  const account = "/?auth=fake&account=test-one";
  await from.goto(source + account);
  await from.waitForSelector("#move-restore");
  const backup = await from.evaluate(async () => {
    const photo = await (await fetch("./assets/sample-oyakodon.jpg")).blob();
    const sourceIdeaId = await WhatIMadeIdeas.saveIdea(
      { title: "Noodle soup", ingredients: ["noodles"], instructions: ["Boil"] },
      { blob: photo, thumbnailBlob: photo },
    );
    for (const cookedAt of ["2026-01-01", "2026-01-02"]) {
      await WhatIMadeArchive.saveCook({
        dishName: "Noodle soup", country: "Japan", rating: 8, cookedAt, notes: "synthetic test",
        sourceIdeaId, photoBlob: photo, thumbnailBlob: photo,
      });
    }
    return (await WhatIMadeBackup.createBackupBlob()).text();
  });
  const before = await summary(from);
  const file = { name: "what-i-made-backup-test.json", mimeType: "application/json", buffer: Buffer.from(backup) };
  await to.goto(target + account);
  await to.waitForSelector("#move-restore");
  assert((await summary(to)).isEmpty);
  assert(await to.evaluate(() => document.documentElement.scrollWidth === innerWidth));
  await to.click("#move-restore");
  await to.waitForFunction(() => document.activeElement.id === "backup-file-input");
  await to.setInputFiles("#backup-file-input", { ...file, buffer: Buffer.from("{") });
  await to.waitForSelector("#backup-error");
  assert((await summary(to)).isEmpty);
  await to.setInputFiles("#backup-file-input", file);
  await to.waitForSelector("#restore-preview");
  assert((await summary(to)).isEmpty);
  await to.click("#confirm-restore");
  await to.waitForSelector("#view-restored-archive");
  assert.deepEqual(await summary(to), before);
  assert(await to.evaluate(() => document.querySelector("#move-archive").hidden));
  await to.click("#view-restored-archive");
  await to.waitForSelector("[data-screen=year]:visible");
  assert.equal(await to.evaluate(async () => (await WhatIMadeIdeas.listIdeas({ filter: "made" })).length), 1);
  const after = await to.evaluate(async () => JSON.parse(await (await WhatIMadeBackup.createBackupBlob()).text()).records);
  assert(isDeepStrictEqual(after, JSON.parse(backup).records), "Restored records including photos should match.");
  await to.click("#open-backup-storage");
  await to.setInputFiles("#backup-file-input", file);
  await to.waitForSelector("#restore-blocker");
  assert(await to.locator("#confirm-restore").isDisabled());
  await to.goto(target + "/?auth=fake&account=test-two");
  await to.waitForSelector("#move-restore");
  assert((await summary(to)).isEmpty);
  assert.deepEqual(await summary(from), before);
}

async function main() {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    for (const check of [checkSample, checkCaptureGuard, checkTransfer]) {
      const context = await browser.newContext(profile);
      context.setDefaultTimeout(10000);
      const errors = [];
      context.on("weberror", error => errors.push(error.error().message));
      await context.route(/^https?:/, route => {
        const { origin } = new URL(route.request().url());
        if (origin === source || origin === target) return route.continue();
        errors.push("Unexpected nonlocal request");
        return route.abort();
      });
      await check(context);
      assert.deepEqual(errors, []);
      console.log("Passed", check.name);
      await context.close();
    }
  } finally {
    await browser.close();
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });

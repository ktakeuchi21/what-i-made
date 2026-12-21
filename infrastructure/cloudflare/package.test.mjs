import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { build } from "./package.mjs";

const config = [
  "--auth-domain", "https://test.auth.us-east-2.amazoncognito.com",
  "--api-base-url", "https://123test.execute-api.us-east-2.amazonaws.com",
  "--aws-region", "us-east-2", "--client-id", "exampleclientid",
];

for (const mode of ["preview", "account"]) {
  test(`Cloudflare ${mode} uses the app allowlist and mode-specific access controls`, async t => {
    const tmp = await mkdtemp(join(tmpdir(), "wim-hosting-"));
    t.after(() => rm(tmp, { recursive: true, force: true }));
    const output = join(tmp, "site");
    await build(["--mode", mode, "--output", output, ...(mode === "account" ? config : [])]);
    const files = await readdir(output);
    assert.ok(files.includes("_headers"));
    assert.ok(!files.some(name => ["tests", "customHttp.yml", "_redirects", "node_modules", "package.json"].includes(name)));
    const read = file => readFile(join(output, file), "utf8");
    const [html, admin, headers, sw] = await Promise.all(["index.html", "admin/index.html", "_headers", "sw.js"].map(read));
    assert.ok(html.includes(`name="wim-cloudflare" content="${mode}"`));
    assert.match(html, /name="wim-legacy-owner-archive-key" content=""/);
    assert.match(headers, /frame-ancestors 'none'/);
    assert.match(headers, /Referrer-Policy: no-referrer/);
    assert.match(sw, /pathname.startsWith\("\/v1\/"\)/);
    assert.match(sw, /cache.match\("\.\/"\)/);
    assert.ok(sw.includes(`-${mode}"`));
    if (mode === "preview") {
      assert.doesNotMatch(html + admin + headers, /amazoncognito|execute-api|transcribestreaming/);
      assert.match(admin, /rel="noreferrer"/);
      assert.match(headers, /connect-src 'self';/);
    } else {
      for (const page of [html, admin]) {
        assert.match(page, /exampleclientid/);
        assert.match(page, /123test.execute-api.us-east-2.amazonaws.com/);
      }
    }
  });
}

test("a build cannot silently promote a preview or leak owner-migration settings", async () => {
  await assert.rejects(build([]), /Choose/);
  await assert.rejects(build(["--mode", "preview", ...config]), /only --output/);
  await assert.rejects(build(["--mode", "account", "--output", "unused"]), /Client ID/);
  await assert.rejects(build(["--mode", "account", "--output", "unused", ...config,
    "--legacy-owner-archive-key", "a".repeat(64)]), /legacy/);
});

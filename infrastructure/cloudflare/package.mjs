import { readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { packagePwa, parseArguments } from "../invitation-access/package-pwa.mjs";

export function cloudflareHeaders(csp) {
  return `/*
  Strict-Transport-Security: max-age=31536000
  Content-Security-Policy: ${csp}; frame-ancestors 'none'
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Referrer-Policy: no-referrer
  Permissions-Policy: camera=(self), microphone=(self), geolocation=()
  Cache-Control: no-cache
`;
}

export async function build(args) {
  const { mode, ...options } = parseArguments(args);
  if (!["preview", "account"].includes(mode)) throw new Error("Choose --mode preview or --mode account.");
  const preview = mode === "preview";
  if (preview && Object.keys(options).some(key => key !== "output")) {
    throw new Error("Preview accepts only --output. Sign-in stays at the original address.");
  }
  return packagePwa(args, {
    preview,
    async finish(directory, csp) {
      await writeFile(join(directory, "_headers"), cloudflareHeaders(csp));
      // Change the install script and offline shell together on promotion or rollback.
      const workerFile = join(directory, "sw.js");
      const worker = await readFile(workerFile, "utf8");
      const releaseWorker = worker.replace(/what-i-made-capture-v\d+/, `$&-${mode}`);
      if (worker === releaseWorker) throw new Error("Missing service worker cache version.");
      await writeFile(workerFile, releaseWorker);
      // A Cloudflare redirect rule would also forward the original query.
      if (preview) {
        await writeFile(join(directory, "admin/index.html"), `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Owner analytics · What I Made</title><link rel="stylesheet" href="../privacy/privacy.css"></head>
<body><main><h1>Owner analytics</h1><p>During the move, the dashboard is still at its original address.</p>
<a href="https://main.dk27yiqjy46kx.amplifyapp.com/admin/" rel="noreferrer">Open owner analytics</a></main></body></html>`);
      }
    },
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  build(process.argv.slice(2)).catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}

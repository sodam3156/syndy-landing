import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import net from "node:net";
import { readFile } from "node:fs/promises";
import test, { after, before } from "node:test";

let server;
let origin;

async function getFreePort() {
  return new Promise((resolve, reject) => {
    const probe = net.createServer();
    probe.unref();
    probe.once("error", reject);
    probe.listen(0, "127.0.0.1", () => {
      const address = probe.address();
      probe.close(() => resolve(address.port));
    });
  });
}

async function waitForServer(url, child, timeoutMs = 30_000) {
  const deadline = Date.now() + timeoutMs;
  let output = "";
  child.stdout.on("data", (chunk) => {
    output += chunk;
  });
  child.stderr.on("data", (chunk) => {
    output += chunk;
  });

  while (Date.now() < deadline) {
    if (child.exitCode !== null) {
      throw new Error(
        `Next.js server exited with code ${child.exitCode}\n${output}`,
      );
    }

    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch {
      // The production server is still starting.
    }

    await new Promise((resolve) => setTimeout(resolve, 250));
  }

  throw new Error(`Timed out waiting for Next.js server\n${output}`);
}

before(async () => {
  const port = await getFreePort();
  origin = `http://127.0.0.1:${port}`;
  server = spawn(
    process.execPath,
    ["node_modules/next/dist/bin/next", "start"],
    {
      cwd: new URL("..", import.meta.url),
      env: {
        ...process.env,
        HOSTNAME: "127.0.0.1",
        PORT: String(port),
      },
      stdio: ["ignore", "pipe", "pipe"],
      windowsHide: true,
    },
  );
  await waitForServer(origin, server);
});

after(() => {
  if (server && server.exitCode === null) server.kill();
});

test("starts with the platform PORT and renders the Syndy waitlist", async () => {
  const response = await fetch(origin);
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^text\/html\b/i);

  const html = await response.text();
  assert.match(html, /<html[^>]*lang="ko"/i);
  assert.match(html, /\uC77C\uC815\uC744 \uBC1C\uACAC\uD558\uBA74/);
  assert.match(html, /tally\.so\/embed\/b5EdBg/);
  assert.match(html, /Syndy \uBCA0\uD0C0 \uB300\uAE30\uBA85\uB2E8 \uC2E0\uCCAD \uD3FC/);
  assert.doesNotMatch(html, /codex-preview|SkeletonPreview|\uC2E4\uC81C \uC2E0\uCCAD \uD3FC \uC5F0\uACB0 \uC804/);
});

test("keeps client error monitoring bounded and privacy-minimal", async () => {
  const [client, route] = await Promise.all([
    readFile(new URL("../app/ClientErrorMonitor.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/api/client-error/route.ts", import.meta.url), "utf8"),
  ]);

  assert.match(client, /MAX_REPORTS_PER_PAGE = 5/);
  assert.match(client, /navigator\.sendBeacon/);
  assert.doesNotMatch(client, /email|localStorage|cookie/i);
  assert.match(route, /MAX_BODY_BYTES = 4096/);
  assert.match(route, /\[syndy-client-error\]/);
});

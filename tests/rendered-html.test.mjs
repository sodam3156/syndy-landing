import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

async function render(pathname = "/") {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}`);
  const { default: worker } = await import(workerUrl.href);

  return worker.fetch(
    new Request(`https://syndy.test${pathname}`, {
      headers: { accept: "text/html", host: "syndy.test" },
    }),
    { ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) } },
    { waitUntil() {}, passThroughOnException() {} },
  );
}

test("renders the Syndy waitlist landing page", async () => {
  const response = await render();
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^text\/html\b/i);

  const html = await response.text();
  assert.match(html, /<html[^>]*lang="ko"/i);
  assert.match(html, /일정을 발견하면/);
  assert.match(html, /tally\.so\/embed\/b5EdBg/);
  assert.match(html, /Syndy 베타 대기명단 신청 폼/);
  assert.doesNotMatch(html, /codex-preview|SkeletonPreview|실제 신청 폼 연결 전/);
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
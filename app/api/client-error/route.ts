const MAX_BODY_BYTES = 4096;
const MAX_FIELD_LENGTH = 300;

function safeText(value: unknown, maxLength = MAX_FIELD_LENGTH) {
  return typeof value === "string" ? value.slice(0, maxLength) : "";
}

export async function POST(request: Request) {
  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > MAX_BODY_BYTES) {
    return new Response(null, { status: 413 });
  }

  let payload: Record<string, unknown>;
  try {
    payload = (await request.json()) as Record<string, unknown>;
  } catch {
    return new Response(null, { status: 400 });
  }

  console.error("[syndy-client-error]", {
    kind: safeText(payload.kind, 40),
    message: safeText(payload.message),
    pathname: safeText(payload.pathname, 160),
    source: safeText(payload.source, 160),
    line: Number(payload.line ?? 0),
    column: Number(payload.column ?? 0),
    occurredAt: safeText(payload.occurredAt, 40),
  });

  return new Response(null, { status: 204 });
}
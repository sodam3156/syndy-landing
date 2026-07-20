"use client";

import { useEffect } from "react";

const MAX_REPORTS_PER_PAGE = 5;
const MAX_MESSAGE_LENGTH = 300;

function normalizeMessage(value: unknown) {
  if (value instanceof Error) return value.message.slice(0, MAX_MESSAGE_LENGTH);
  return String(value ?? "Unknown client error").slice(0, MAX_MESSAGE_LENGTH);
}

export function ClientErrorMonitor() {
  useEffect(() => {
    let reportsSent = 0;

    const report = (payload: Record<string, unknown>) => {
      if (reportsSent >= MAX_REPORTS_PER_PAGE) return;
      reportsSent += 1;

      const body = JSON.stringify({
        ...payload,
        pathname: window.location.pathname,
        occurredAt: new Date().toISOString(),
      });

      navigator.sendBeacon("/api/client-error", body);
    };

    const onError = (event: ErrorEvent) => {
      report({
        kind: "error",
        message: normalizeMessage(event.error ?? event.message),
        source: event.filename ? new URL(event.filename, window.location.href).pathname : "",
        line: event.lineno,
        column: event.colno,
      });
    };

    const onUnhandledRejection = (event: PromiseRejectionEvent) => {
      report({
        kind: "unhandledrejection",
        message: normalizeMessage(event.reason),
      });
    };

    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onUnhandledRejection);

    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onUnhandledRejection);
    };
  }, []);

  return null;
}
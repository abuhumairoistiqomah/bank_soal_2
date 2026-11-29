/**
 * An independent, lightweight health check for Vercel serverless deployments.
 * Does not call Google Apps Script and never reveals credentials or PINs.
 * If this returns 500 too, the issue is the hosting/function runtime.
 */
import type { IncomingMessage, ServerResponse } from "node:http";

export default function handler(req: IncomingMessage, res: ServerResponse): void {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  if (req.method && req.method !== "GET") {
    res.setHeader("Allow", "GET");
    res.statusCode = 405;
    res.end(JSON.stringify({ success: false, error: "Method not allowed" }));
    return;
  }
  res.statusCode = 200;
  res.end(JSON.stringify({
    success: true,
    status: "ok",
    service: "neo-ilma-api",
    check: "runtime-only",
    version: "3.7.2g",
    timestamp: new Date().toISOString(),
  }));
}

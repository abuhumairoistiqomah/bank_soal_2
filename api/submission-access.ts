/** Vercel serverless PIN verification endpoint. POST JSON only. */
import type { IncomingMessage, ServerResponse } from "node:http";
import {
  getSubmissionPortalUrl,
  verifySubmissionPin,
} from "../src/utils/submissionPortal.server.js";

type RequestWithBody = IncomingMessage & { body?: unknown };

async function parseBody(req: RequestWithBody): Promise<unknown> {
  if (req.body !== undefined) {
    if (typeof req.body === "string") return JSON.parse(req.body);
    return req.body;
  }
  let text = "";
  for await (const chunk of req) {
    text += chunk.toString();
    if (text.length > 2048) throw new Error("Request too large");
  }
  return JSON.parse(text || "{}");
}

function respond(res: ServerResponse, status: number, value: unknown): void {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.end(JSON.stringify(value));
}

export default async function handler(req: RequestWithBody, res: ServerResponse) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    respond(res, 405, { success: false, error: "Method not allowed" });
    return;
  }
  let input: unknown;
  try {
    input = await parseBody(req);
  } catch {
    respond(res, 400, { success: false, error: "Invalid request" });
    return;
  }
  const pin = input && typeof input === "object" && "pin" in input
    ? (input as { pin: unknown }).pin
    : undefined;
  if (!verifySubmissionPin(pin)) {
    respond(res, 401, { success: false, error: "PIN akses tidak sesuai." });
    return;
  }
  try {
    const url = getSubmissionPortalUrl();
    respond(res, 200, { success: true, url });
  } catch {
    respond(res, 500, { success: false, error: "Portal Submission belum dikonfigurasi." });
  }
}

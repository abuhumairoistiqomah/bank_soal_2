import express from "express";
import { buildResourceMetadata } from "./src/utils/resourceMetadata";
import { gasRevisionUrl, parseDataRevisionStatus } from "./src/utils/dataRevision";
import path from "path";
import dotenv from "dotenv";
import { defaultWorksheets } from "./src/data/defaultWorksheets";
import {
  filterResourcesByContext,
  parseContextualFilters,
  responseContext,
} from "./src/utils/contextualApi";

dotenv.config();

const app = express();
const PORT = 3000;

// Allow JSON parsing
app.use(express.json());

// Health Check API
app.get("/api/health", (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.json({ success: true, status: "ok", service: "neo-ilma-api", check: "runtime-only", version: "3.7.2g", timestamp: new Date().toISOString() });
});

// Temporary teacher entry gate. Never expose the PIN in the browser bundle.
// The GAS Submission Portal must separately enforce access because its public
// /exec URL remains directly reachable outside NEO ILMA.
app.post("/api/submission-access", async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  try {
    // Lazy-load the teacher gate: failures in that optional route must not
    // prevent the independent Resource API from starting in AI Studio.
    const { getSubmissionPortalUrl, verifySubmissionPin } = await import("./src/utils/submissionPortal.server.js");
    if (!verifySubmissionPin(req.body?.pin)) {
      return res.status(401).json({ success: false, error: "PIN akses tidak sesuai." });
    }
    return res.json({ success: true, url: getSubmissionPortalUrl() });
  } catch {
    return res.status(500).json({ success: false, error: "Portal Guru sementara tidak tersedia." });
  }
});

// Fetch Worksheets API Proxy
app.get("/api/worksheets", async (req, res) => {
  // Same optional, backwards-compatible query contract as Vercel.
  const view = new URL(req.originalUrl, "http://localhost").searchParams.get("view");
  if (view && view !== "metadata" && view !== "revision") {
    return res.status(400).json({ success: false, error: "Invalid view. Use metadata, revision, or omit view.", data: [] });
  }
  const context = parseContextualFilters(new URL(req.originalUrl, "http://localhost").searchParams);
  if (context.ok === false) {
    res.setHeader("Cache-Control", "no-store");
    return res.status(400).json({ success: false, error: context.error, data: [] });
  }

  const gasUrl = (req.query.url as string) || process.env.APPS_SCRIPT_URL || "https://script.google.com/macros/s/AKfycbw8GU3fdLoPqT2e1cFDeesfK5MuSvht3IJrcvPf_P8CU8y8vzyIJ4L1t8y9vMnWaiRn/exec";

  if (view === "revision") {
    res.setHeader("Cache-Control", "no-store");
    if (context.active) {
      return res.status(400).json({ success: false, error: "Revision view does not accept class/year/semester filters." });
    }
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 15_000);
      let response: Response;
      try {
        response = await fetch(gasRevisionUrl(gasUrl), { method: "GET", signal: controller.signal });
      } finally {
        clearTimeout(timeoutId);
      }
      if (!response.ok) throw new Error(`Revision upstream returned HTTP ${response.status}`);
      const raw: unknown = await response.json();
      return res.json({ success: true, source: "gas", revision: parseDataRevisionStatus(raw) });
    } catch (error: unknown) {
      return res.json({ success: false, source: "upstream-error",
        error: error instanceof Error ? error.message : "Revision upstream unavailable",
        revision: parseDataRevisionStatus(null) });
    }
  }

  if (!gasUrl) {
    if (view === "metadata") {
      return res.json({ success: true, source: "local", metadata: buildResourceMetadata(defaultWorksheets) });
    }
    return res.json({
      success: true,
      source: "local",
      data: context.active ? filterResourcesByContext(defaultWorksheets, context.filters) : defaultWorksheets,
      ...(context.active ? {
        context: responseContext(
          context.filters,
          filterResourcesByContext(defaultWorksheets, context.filters).length,
          defaultWorksheets.length,
        ),
      } : {}),
    });
  }

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 25000); // 25 seconds timeout

    const response = await fetch(gasUrl, {
      method: "GET",
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      throw new Error(`Google Apps Script returned HTTP ${response.status}`);
    }

    const text = await response.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch (e) {
      if (gasUrl.trim().endsWith("/dev")) {
        throw new Error(
          "Your Google Apps Script URL ends with '/dev'. This URL requires developer authentication and cannot be accessed by the server. " +
          "Please deploy your script as a Web App (Deploy > New deployment), set 'Who has access' to 'Anyone', and use the URL ending in '/exec'."
        );
      }
      if (text.trim().toLowerCase().startsWith("<!doctype html") || text.trim().toLowerCase().startsWith("<html")) {
        throw new Error(
          "Google Apps Script returned an HTML page (likely a login or permission prompt) instead of JSON data. " +
          "Please verify that you have deployed the script as a Web App, set 'Who has access' to 'Anyone', and that you are using the '/exec' URL."
        );
      }
      throw new Error("Invalid JSON response from Google Apps Script web app.");
    }

    // Standardize GAS responses
    if (!Array.isArray(data)) {
      throw new Error("Response from Google Apps Script is not an array of worksheets.");
    }

    // ============================================================
    // EXPRESS / PROXY DATA SAFETY (GRADE STRING PRESERVATION)
    // - grade MUST remain STRING (e.g. "6 MQ", "6 Inter - 6 MQ")
    // - Never use Number(item.grade) or parseInt(item.grade)
    // - Preserves raw Grade values without splitting database rows
    // ============================================================
    const standardizedData = data.map((item: any, idx: number) => {
      if (!item || typeof item !== "object") {
        return null;
      }

      // Safe string normalization helper
      const toSafeString = (val: any, fallback = ""): string => {
        if (val === null || val === undefined) return fallback;
        const str = String(val).trim();
        return str !== "" ? str : fallback;
      };

      // Case-insensitive key lookup across bilingual variations
      const findKeyVal = (candidateKeys: string[], defaultVal = ""): string => {
        for (const k of Object.keys(item)) {
          const lowerK = k.toLowerCase().replace(/[\s_-]/g, "");
          for (const cand of candidateKeys) {
            const lowerCand = cand.toLowerCase().replace(/[\s_-]/g, "");
            if (lowerK === lowerCand) {
              return toSafeString(item[k], defaultVal);
            }
          }
        }
        return defaultVal;
      };

      try {
        const rawId = item.id ?? item.ID ?? item.Id ?? findKeyVal(["id"], `gas_${idx + 1}`);
        // Extract raw grade as a string - never convert to Number or parseInt
        const rawGrade = String(
          item.grade ?? item.Grade ?? item.Kelas ?? item.kelas ?? findKeyVal(["grade", "kelas"], "") ?? ""
        ).trim();

        const rawSubject = item.subject ?? item.Subject ?? item["Mata Pelajaran"] ?? item["mata pelajaran"] ?? item.mapel ?? item.Mapel ?? findKeyVal(["subject", "mata pelajaran", "matapelajaran", "mapel"], "Math");
        const rawChapter = item.chapter ?? item.Chapter ?? item.Bab ?? item.bab ?? findKeyVal(["chapter", "bab"], "General");
        const rawTopic = item.topic ?? item.Topic ?? item.Topik ?? item.topik ?? findKeyVal(["topic", "topik", "sub-bab", "sub bab", "subbab"], "General Topic");
        const rawTaskName = item.taskName ?? item.TaskName ?? item.task_name ?? item.Task_Name ?? item["Task Name"] ?? item["Nama Tugas"] ?? findKeyVal(["task_name", "task name", "taskname", "nama tugas", "judul tugas"], "");
        const rawType = item.type ?? item.Type ?? item.Tipe ?? item.tipe ?? item.format ?? item.Format ?? findKeyVal(["type", "tipe", "format", "jenis file"], "PDF");
        const rawLink = item.link ?? item.Link ?? item.url ?? item.URL ?? item.Url ?? findKeyVal(["link", "url"], "#");

        // Uploader is a first-class field in NEO ILMA.
        // Preserve common aliases so GA Studio preview behaves exactly like
        // the Vercel /api/worksheets normalization.
        const rawUploader =
          item.uploader ??
          item.Uploader ??
          item.teacher ??
          item.Teacher ??
          item.guru ??
          item.Guru ??
          item["Nama Guru"] ??
          item["Nama Pengajar"] ??
          item.contributor ??
          item.Contributor ??
          findKeyVal([
            "uploader",
            "teacher",
            "guru",
            "nama guru",
            "nama pengajar",
            "contributor",
            "pengunggah"
          ], "");

        // Academic Year is a first-class optional field.
        // Keep canonical values such as "2024-2025" exactly as stored.
        const rawAcademicYear =
          item.academicYear ??
          item.AcademicYear ??
          item.academic_year ??
          item.Academic_Year ??
          item["Academic Year"] ??
          item["Tahun Ajaran"] ??
          findKeyVal([
            "academic_year",
            "academic year",
            "academicyear",
            "tahun ajaran",
            "tahun_ajaran"
          ], "");

        // Semester is first-class in NEO ILMA V3.
        // Canonical database values are "1", "2", or blank.
        const rawSemester =
          item.semester ??
          item.Semester ??
          item.sem ??
          item.Sem ??
          findKeyVal(["semester", "sem"], "");

        // Normalize grade as String: handle legacy bare single digits if needed, while keeping full strings intact
        let cleanGrade = rawGrade || "1 Inter";
        if (/^[1-6]$/.test(cleanGrade)) {
          cleanGrade = `${cleanGrade} Inter`;
        } else if (/^(7|8|9|10|11|12)$/.test(cleanGrade)) {
          cleanGrade = `${cleanGrade} AE`;
        }

        return {
          id: toSafeString(rawId, `gas_${idx + 1}`),
          grade: cleanGrade, // Strictly preserved as String (e.g. "6 MQ", "6 Inter - 6 MQ")
          subject: toSafeString(rawSubject, "Math"),
          chapter: toSafeString(rawChapter, "General"),
          topic: toSafeString(rawTopic, "General Topic"),
          taskName: toSafeString(rawTaskName, ""),
          type: toSafeString(rawType, "PDF"),
          link: toSafeString(rawLink, "#"),
          uploader: toSafeString(rawUploader, ""),
          academicYear: toSafeString(rawAcademicYear, ""),
          semester: toSafeString(rawSemester, ""),
        };
      } catch (rowErr) {
        // Safe row-level fallback so an individual malformed row never crashes the whole response
        console.warn(`[Proxy Data Safety] Error normalizing row #${idx}:`, rowErr);
        return {
          id: `gas_${idx + 1}`,
          grade: "1 Inter",
          subject: "Math",
          chapter: "General",
          topic: "General Topic",
          taskName: "",
          type: "PDF",
          link: "#",
          uploader: "",
          academicYear: "",
          semester: "",
        };
      }
    }).filter((item: any) => item !== null && (item.id || item.link));

    if (view === "metadata") {
      res.setHeader("Cache-Control", "no-store");
      return res.json({ success: true, source: "gas", metadata: buildResourceMetadata(standardizedData) });
    }

    const scopedData = context.active
      ? filterResourcesByContext(standardizedData, context.filters)
      : standardizedData;

    res.setHeader("Cache-Control", "no-store");
    return res.json({
      success: true,
      source: "gas",
      data: scopedData,
      ...(context.active ? {
        context: responseContext(context.filters, scopedData.length, standardizedData.length),
      } : {}),
    });
  } catch (error: any) {
    console.warn("Error fetching worksheets from Apps Script (expected fallback to local database):", error.message);
    if (view === "metadata") {
      res.setHeader("Cache-Control", "no-store");
      return res.json({ success: false, source: "upstream-error", error: error.message || "Failed to fetch GAS metadata." });
    }
    const scopedFallback = context.active
      ? filterResourcesByContext(defaultWorksheets, context.filters)
      : defaultWorksheets;
    res.setHeader("Cache-Control", "no-store");
    return res.json({
      success: false,
      error: error.message || "Failed to fetch from GAS. Please ensure deployment is active and permissions are set to 'Anyone'.",
      source: "fallback",
      data: scopedFallback,
      ...(context.active ? {
        context: responseContext(context.filters, scopedFallback.length, defaultWorksheets.length),
      } : {}),
    });
  }
});

async function run() {
  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server started on http://localhost:${PORT}`);
  });
}

if (!process.env.VERCEL) {
  run();
}

export default app;
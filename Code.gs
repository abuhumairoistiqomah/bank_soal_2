/**
 * =====================================================
 * NEO ILMA - GOOGLE APPS SCRIPT API
 * =====================================================
 * Web App script to fetch worksheet & learning resources
 * data from Google Sheets into JSON format.
 *
 * Database Header:
 * ID | Grade | Subject | Chapter | Topic | Task_Name | Type | Link | Uploader | Academic_Year | Semester
 *
 * Grade values preserved as exact raw string (e.g. "6 MQ", "6 Inter - 6 MQ").
 * Does not split database rows in Code.gs. Frontend handles target-class parsing.
 * =====================================================
 */

// =====================================================
// CONFIGURATION
// =====================================================
var CONFIG = {
  // Enter SPREADSHEET_ID from your Google Sheet URL if running standalone.
  // Leave empty ("") if this script is attached directly to the Google Sheet (Extensions > Apps Script).
  SPREADSHEET_ID: "",

  // Sheet/tab name containing the worksheet data.
  // Defaults to "Sheet1" or "Worksheets". If not found, uses the first sheet.
  SHEET_NAME: "Sheet1",

  // Optional V3.7 marker. This is NEVER created or changed by doGet.
  REVISION_SHEET_NAME: "NEO_ILMA_REVISION",

  // Legacy records without a Subject will default to this value.
  DEFAULT_SUBJECT: "Math"
};

// =====================================================
// HTTP ENDPOINT
// =====================================================
function doGet(e) {
  try {
    // Optional lightweight check. Never calls getWorksheets() or scans MASTER.
    if (e && e.parameter && String(e.parameter.view || "") === "revision") {
      return createJsonResponse(getNeoIlmaRevisionStatus_());
    }

    // Legacy /exec behavior is intentionally unchanged: always an array.
    var worksheets = getWorksheets();
    return createJsonResponse(worksheets);
  } catch (err) {
    return createJsonResponse({
      success: false,
      error: "Error loading worksheets: " + err.message
    });
  }
}

// =====================================================
// OPTIONAL DATA REVISION CONTRACT (V3.7.1)
// =====================================================
// A revision is TRUSTED only after ALL Master-writing paths are wired:
// portal approval, bulk approval, legacy scanner, manual cell edits,
// and any other scripts. A script property cannot be shared between
// independently deployed Apps Script projects, so use a shared Sheet tab.
//
// NEO_ILMA_REVISION:
// A1 Revision | B1 Updated_At | C1 Complete_Coverage
// A2 <opaque marker> | B2 <ISO 8601 UTC> | C2 TRUE/FALSE
//
// GET ?view=revision always reads at most three cells; never scans MASTER.
// If the tab is absent, or Complete_Coverage is not TRUE, ready=false.
function getNeoIlmaRevisionStatus_() {
  var base = {
    kind: "neo-ilma-revision-v1",
    ready: false,
    revision: null,
    updatedAt: null,
    reason: "tracker_missing"
  };
  var ss = getSpreadsheet();
  var sheet = ss.getSheetByName(CONFIG.REVISION_SHEET_NAME);
  if (!sheet || sheet.getLastRow() < 2) return base;

  var values = sheet.getRange(2, 1, 1, 3).getValues()[0];
  var revision = String(values[0] || "").trim();
  var updatedAt = values[1] instanceof Date
    ? values[1].toISOString()
    : String(values[1] || "").trim();
  var coverage = values[2] === true || String(values[2] || "").toLowerCase() === "true";

  if (!coverage) {
    base.reason = "coverage_incomplete";
    return base;
  }
  if (!/^[A-Za-z0-9._:-]{1,100}$/.test(revision) || !updatedAt || isNaN(Date.parse(updatedAt))) {
    base.reason = "invalid_marker";
    return base;
  }
  return {
    kind: "neo-ilma-revision-v1",
    ready: true,
    revision: revision,
    updatedAt: updatedAt,
    reason: null
  };
}

/**
 * Optional one-time setup from the Apps Script editor. Does NOT make the
 * revision trusted; C2 stays FALSE until every writer has been integrated.
 * Safe to run again: existing markers and coverage are never overwritten.
 */
function setupNeoIlmaRevisionTracker() {
  var ss = getSpreadsheet();
  var sheet = ss.getSheetByName(CONFIG.REVISION_SHEET_NAME);
  if (!sheet) sheet = ss.insertSheet(CONFIG.REVISION_SHEET_NAME);
  sheet.getRange(1, 1, 1, 3).setValues([["Revision", "Updated_At", "Complete_Coverage"]]);
  if (sheet.getLastRow() < 2) {
    sheet.getRange(2, 1, 1, 3).setValues([["", "", false]]);
  }
  return getNeoIlmaRevisionStatus_();
}

// =====================================================
// WORKSHEET DATA
// =====================================================
function getWorksheets() {
  var ss = getSpreadsheet();
  var sheet = ss.getSheetByName(CONFIG.SHEET_NAME) || ss.getSheets()[0];
  
  if (!sheet) {
    throw new Error("Worksheet sheet not found.");
  }

  var data = sheet.getDataRange().getValues();
  if (!data || data.length < 2) {
    return []; // Empty sheet or only headers
  }

  var headers = data[0];
  var normalizedHeaders = headers.map(function(h) {
    return normalizeHeader(h);
  });

  var jsonArray = [];

  for (var i = 1; i < data.length; i++) {
    var row = data[i];
    var obj = parseRow(row, headers, normalizedHeaders);

    // Only include rows with an ID or Link to filter out trailing empty rows
    if (obj && (obj.id || obj.link)) {
      jsonArray.push(obj);
    }
  }

  return jsonArray;
}

// =====================================================
// ROW PARSER & HEADER NORMALIZATION
// =====================================================
function parseRow(row, rawHeaders, normalizedHeaders) {
  var obj = {
    id: "",
    grade: "",
    subject: CONFIG.DEFAULT_SUBJECT,
    chapter: "",
    topic: "",
    taskName: "",
    type: "",
    link: "",
    uploader: "",
    academicYear: "",
    semester: ""
  };
  var hasContent = false;

  for (var j = 0; j < normalizedHeaders.length; j++) {
    var key = normalizedHeaders[j];
    var rawKey = String(rawHeaders[j]).trim();
    var val = row[j];
    var strVal = (val !== null && val !== undefined) ? String(val).trim() : "";

    if (strVal !== "") {
      hasContent = true;
    }

    if (key === "id") {
      obj.id = strVal;
    } else if (key === "grade") {
      // CRITICAL: Preserve complete class identifier as string (e.g. "3 INTER", "8 MQ")
      obj.grade = strVal;
    } else if (key === "subject") {
      obj.subject = strVal || CONFIG.DEFAULT_SUBJECT;
    } else if (key === "chapter") {
      obj.chapter = strVal;
    } else if (key === "topic") {
      obj.topic = strVal;
    } else if (key === "taskName") {
      obj.taskName = strVal;
    } else if (key === "type") {
      obj.type = strVal;
    } else if (key === "link") {
      obj.link = strVal;
    } else if (key === "uploader") {
      // First-class uploader field.
      // Header aliases such as Teacher / Guru / Nama Guru are normalized
      // to the exact JSON property expected by NEO ILMA: "uploader".
      obj.uploader = strVal;
    } else if (key === "academicYear") {
      obj.academicYear = strVal;
    } else if (key === "semester") {
      obj.semester = strVal;
    } else if (rawKey !== "") {
      // Preserve custom extra columns with lowercase keys
      obj[rawKey.toLowerCase()] = val;
    }
  }

  if (!obj.subject || obj.subject === "") {
    obj.subject = CONFIG.DEFAULT_SUBJECT;
  }

  return hasContent ? obj : null;
}

function normalizeHeader(header) {
  var text = String(header || "").trim().toLowerCase();
  
  if (text === "id") return "id";
  if (/^(grade|kelas)$/i.test(text)) return "grade";
  if (/^(subject|mata pelajaran|matapelajaran|mapel)$/i.test(text)) return "subject";
  if (/^(chapter|bab)$/i.test(text)) return "chapter";
  if (/^(topic|topik|sub-bab|sub bab|subbab)$/i.test(text)) return "topic";
  if (/^(task_name|task name|taskname|nama tugas|judul tugas)$/i.test(text)) return "taskName";
  if (/^(type|tipe|format|jenis file)$/i.test(text)) return "type";
  if (/^(link|url)$/i.test(text)) return "link";
  if (/^(academic_year|academic year|academicyear|tahun ajaran|tahun_ajaran)$/i.test(text)) {
    return "academicYear";
  }
  if (/^(semester|sem)$/i.test(text)) {
    return "semester";
  }

  // Uploader is now a first-class NEO ILMA field.
  // Any of these spreadsheet headers will become JSON key "uploader".
  if (/^(uploader|teacher|guru|nama guru|nama pengajar|pengunggah|contributor)$/i.test(text)) {
    return "uploader";
  }

  return text;
}

// =====================================================
// OPTIONAL UPLOADER DIAGNOSTIC
// =====================================================
/**
 * Run this manually from Apps Script editor if you want to verify that
 * Uploader is reaching the API layer before deploying.
 *
 * It logs up to 10 resource rows that contain an uploader.
 */
function debugUploaderField() {
  var rows = getWorksheets();
  var samples = rows
    .filter(function(item) {
      return item && String(item.uploader || "").trim() !== "";
    })
    .slice(0, 10);

  Logger.log(JSON.stringify(samples, null, 2));
  return samples;
}


// =====================================================
// UTILITIES
// =====================================================
function getSpreadsheet() {
  if (CONFIG.SPREADSHEET_ID && CONFIG.SPREADSHEET_ID.trim() !== "") {
    return SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID.trim());
  }
  return SpreadsheetApp.getActiveSpreadsheet();
}

function createJsonResponse(data) {
  return ContentService.createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}

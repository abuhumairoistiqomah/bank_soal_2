/**
 * ============================================================
 * NEO ILMA - RESOURCE SUBMISSION PORTAL
 * Google Apps Script Backend
 * ============================================================
 *
 * Guru submit resource tanpa mengedit master sheet.
 * Submission masuk staging dulu, lalu dapat direview admin.
 * Master header (order-independent):
 * ID | Grade | Subject | Chapter | Topic | Task_Name | Type | Link | Uploader | Academic_Year | Semester
 * ============================================================
 */

var CONFIG = {
  SPREADSHEET_ID: "1P4MJxkjRMhSFYEkuEZA_dIuoa72LvfewHxHx3k4kKnk",
  MASTER_SHEET: "Sheet1",
  SUBMISSIONS_SHEET: "SUBMISSIONS",
  LOOKUPS_SHEET: "LOOKUPS",
  LOG_SHEET: "SUBMISSION_LOG",
  TYPE_ROUTING_SHEET: "TYPE_ROUTING",
  FOLDER_ROUTING_SHEET: "FOLDER_ROUTING",

  TEACHER_HEADER_ALIASES: [
    "Uploader", "Teacher", "Guru", "Nama Guru", "Nama Pengajar"
  ],
  SUBJECT_HEADER_ALIASES: [
    "Subject", "Mata Pelajaran", "Mapel"
  ],
  TYPE_HEADER_ALIASES: [
    "Type", "Tipe", "Jenis File", "Format"
  ],

  // Isi jika ingin mengaktifkan Admin Review.
  ADMIN_PIN: "676767",

  // PIN sementara untuk membuka portal guru (berbeda dari PIN Admin).
  // Server-side only: tidak dikirim ke browser. Bisa diganti melalui
  // Script Properties: NEO_ILMA_SUBMISSION_PIN.
  SUBMISSION_ACCESS_PIN: "787898",

  MASTER_ID_PREFIX: "Q-",
  MASTER_ID_DIGITS: 6,
  MY_SUBMISSIONS_LIMIT: 100,

  // ==========================================================
  // ACADEMIC YEAR
  // Canonical format: YYYY-YYYY
  // Current portal UI may omit this field; backend will safely
  // fall back to CURRENT_ACADEMIC_YEAR.
  // ==========================================================
  CURRENT_ACADEMIC_YEAR: "2026-2027",
  ACADEMIC_YEAR_OPTIONS: [
    "2025-2026",
    "2026-2027"
  ],

  // Single-file path keeps the already-proven HTML-form upload.
  MAX_UPLOAD_BYTES: 25 * 1024 * 1024,

  // Multi-file mode uploads sequentially through google.script.run.
  // Keep each item conservative because browser -> Apps Script uses Base64.
  MAX_MULTI_FILES: 20,
  MAX_MULTI_ITEM_BYTES: 10 * 1024 * 1024,

  // ==========================================================
  // CURRICULUM FOLDER SCANNER
  // Paste the root Drive folder URL or ID here ONCE.
  // Example root:
  // Learning Material (SD)
  //   -> 1 INTER
  //      -> Math
  //         -> Worksheet
  //         -> Bahan Ajar
  // ==========================================================
  CURRICULUM_ROOT_FOLDER: "",
  FOLDER_SCAN_PREVIEW_SHEET: "FOLDER_SCAN_PREVIEW",

  // ==========================================================
  // LEGACY FILE MIGRATION SCANNER
  // Paste ONE class folder URL/ID here, e.g. 1 INTER.
  // Scanner runs recursively inside that class folder and uses
  // active FOLDER_ROUTING Folder_ID values as the source of truth.
  // ==========================================================
  LEGACY_IMPORT_ROOT_FOLDER: "",

  // ==========================================================
  // LEGACY DISCOVERY MODE
  // For older archives that do NOT follow current folder routing.
  // Paste any old curriculum/class/year root here.
  //
  // Optional DEFAULT_GRADE is useful when the old root is a class
  // folder whose name cannot tell Inter/MQ/AE apart.
  // Leave blank when Grade can be detected from folder names.
  // ==========================================================
  LEGACY_DISCOVERY_ROOT_FOLDER: "",
  LEGACY_DISCOVERY_DEFAULT_GRADE: "",

  // Academic year for scanner/import.
  // Canonical format: YYYY-YYYY
  LEGACY_ROUTED_ACADEMIC_YEAR: "2026-2027",
  LEGACY_DISCOVERY_ACADEMIC_YEAR: "2025-2026",

  // Both Routed Mode and Discovery Mode use the SAME preview/apply flow.
  LEGACY_FILE_PREVIEW_SHEET: "LEGACY_FILE_IMPORT_PREVIEW",
  LEGACY_IMPORT_MAX_FILES: 3000,
  LEGACY_IMPORT_MAX_DEPTH: 15
};

var GRADE_OPTIONS = [
  "1 Inter", "2 Inter", "3 Inter", "4 Inter", "5 Inter", "6 Inter",
  "1 MQ", "2 MQ", "3 MQ", "4 MQ", "5 MQ", "6 MQ",
  "1 Inter - 1 MQ", "2 Inter - 2 MQ", "3 Inter - 3 MQ",
  "4 Inter - 4 MQ", "5 Inter - 5 MQ", "6 Inter - 6 MQ",
  "7 AE", "8 AE", "9 AE", "10 AE", "11 AE", "12 AE",
  "7 MQ", "8 MQ", "9 MQ", "10 MQ", "11 MQ", "12 MQ",
  "7 AE - 7 MQ", "8 AE - 8 MQ", "9 AE - 9 MQ",
  "10 AE - 10 MQ", "11 AE - 11 MQ", "12 AE - 12 MQ"
];

var SUBMISSION_HEADERS = [
  "SubmissionID", "Timestamp", "Uploader", "Grade", "Subject",
  "Chapter", "Topic", "Task_Name", "Type", "Link", "Status", "Reviewer",
  "ReviewNote", "MasterID",
  "Source", "Original_File_Name", "Drive_File_ID", "Drive_Folder_ID",
  "Mime_Type", "File_Size", "Academic_Year", "Semester"
];

var TYPE_ROUTING_HEADERS = [
  "Type", "Storage_Category", "Upload_Mode", "Active", "Notes"
];

var FOLDER_ROUTING_HEADERS = [
  "Route_ID", "Grade", "Subject", "Storage_Category",
  "Folder_ID", "Folder_URL", "Active", "Notes"
];

var FOLDER_SCAN_PREVIEW_HEADERS = [
  "Scan_Row",
  "Grade",
  "Subject",
  "Storage_Category",
  "Folder_Name",
  "Folder_ID",
  "Folder_URL",
  "Relative_Path",
  "Status",
  "Notes"
];

var LEGACY_FILE_PREVIEW_HEADERS = [
  "Scan_Row",
  "ID",
  "Source_Mode",
  "Grade",
  "Academic_Year",
  "Subject",
  "Chapter",
  "Topic",
  "Task_Name",
  "Type",
  "Link",
  "Uploader",
  "Storage_Category",
  "Route_ID",
  "Route_Folder_ID",
  "File_ID",
  "File_Name",
  "Mime_Type",
  "Owner_Email",
  "Relative_Path",
  "Detection_Info",
  "Status",
  "Notes"
];

var LOG_HEADERS = [
  "Timestamp", "Action", "SubmissionID", "Uploader", "Details"
];

// Execution-local cache.
// Canonical uploader values come from LOOKUPS (or Master fallback)
// and must match the dropdown values exactly.
var LEGACY_UPLOADER_CANONICAL_CACHE_ = null;

function doGet(e) {
  // Sheet setup occurs only after the PIN session is verified.
  var template = HtmlService.createTemplateFromFile("Index");
  return template.evaluate()
    .setTitle("NEO ILMA - Resource Submission")
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

function setupPortalSheets() {
  var ss = getSpreadsheet_();
  ensureSheetWithHeaders_(ss, CONFIG.SUBMISSIONS_SHEET, SUBMISSION_HEADERS);
  ensureSheetWithHeaders_(ss, CONFIG.LOG_SHEET, LOG_HEADERS);
  ensureSheetWithHeaders_(ss, CONFIG.TYPE_ROUTING_SHEET, TYPE_ROUTING_HEADERS);
  ensureSheetWithHeaders_(ss, CONFIG.FOLDER_ROUTING_SHEET, FOLDER_ROUTING_HEADERS);
  ensureSheetWithHeaders_(ss, CONFIG.FOLDER_SCAN_PREVIEW_SHEET, FOLDER_SCAN_PREVIEW_HEADERS);
  ensureSheetWithHeaders_(ss, CONFIG.LEGACY_FILE_PREVIEW_SHEET, LEGACY_FILE_PREVIEW_HEADERS);

  var lookup = ss.getSheetByName(CONFIG.LOOKUPS_SHEET);
  if (!lookup) {
    lookup = ss.insertSheet(CONFIG.LOOKUPS_SHEET);
    lookup.getRange(1, 1, 1, 3).setValues([["Uploader", "Subject", "Type"]]);
    lookup.setFrozenRows(1);
  }

  ensureMasterUploaderColumn_();
}

// ============================================================
// TEMPORARY TEACHER PORTAL PIN GATE (V3.7.2p)
// A server-side check issues a short-lived opaque session token.
// This protects the normal submission entry points. It is NOT
// full teacher authentication or protection for legacy admin/scanner
// RPC entry points (those require separate server-side hardening).
// ============================================================
var PORTAL_ACCESS_CACHE_PREFIX_ = "neo_ilma_portal_session_v1_";
var PORTAL_ACCESS_SESSION_SECONDS_ = 6 * 60 * 60;

function getSubmissionAccessPin_() {
  var configured = "";
  try {
    configured = String(
      PropertiesService.getScriptProperties()
        .getProperty("NEO_ILMA_SUBMISSION_PIN") || ""
    ).trim();
  } catch (ignore) {}
  return configured || String(CONFIG.SUBMISSION_ACCESS_PIN || "").trim();
}

function unlockSubmissionPortal(pin) {
  var configured = getSubmissionAccessPin_();
  if (!configured) {
    throw new Error("PIN portal belum dikonfigurasi oleh admin.");
  }
  if (String(pin || "").trim() !== configured) {
    throw new Error("PIN akses portal tidak sesuai.");
  }
  // UUID is a bearer token, not the PIN. It is never written to MASTER.
  var token = Utilities.getUuid();
  CacheService.getScriptCache().put(
    PORTAL_ACCESS_CACHE_PREFIX_ + token,
    "1",
    PORTAL_ACCESS_SESSION_SECONDS_
  );
  return { success: true, accessToken: token, expiresInSeconds: PORTAL_ACCESS_SESSION_SECONDS_ };
}

function requireSubmissionPortalAccess_(accessToken) {
  var token = String(accessToken || "").trim();
  // Require a well-formed random UUID, not a supplied PIN.
  if (!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(token)) {
    throw new Error("Sesi akses portal tidak valid. Muat ulang halaman dan masukkan PIN lagi.");
  }
  var value = CacheService.getScriptCache().get(
    PORTAL_ACCESS_CACHE_PREFIX_ + token
  );
  if (value !== "1") {
    throw new Error("Sesi akses portal telah berakhir. Muat ulang halaman dan masukkan PIN lagi.");
  }
}

function getPortalBootstrap(accessToken) {
  requireSubmissionPortalAccess_(accessToken);
  setupPortalSheets();

  var resources = readMasterResources_();
  var teachers = getTeacherNames_();
  var lookupSubjects = getLookupValues_(CONFIG.SUBJECT_HEADER_ALIASES);
  var lookupTypes = getLookupValues_(CONFIG.TYPE_HEADER_ALIASES);
  var typeRouting = getClientTypeRouting_();

  var subjects = uniqueCaseInsensitive_(
    lookupSubjects.concat(resources.map(function(r) { return r.subject; }))
  );

  // TYPE_ROUTING ikut menjadi sumber Type supaya type baru yang belum ada
  // di master tetap dapat dipilih di portal.
  var types = uniqueCaseInsensitive_(
    lookupTypes
      .concat(resources.map(function(r) { return r.type; }))
      .concat(typeRouting.map(function(r) { return r.type; }))
  );

  return {
    grades: GRADE_OPTIONS.slice(),
    teachers: naturalSort_(teachers),
    subjects: naturalSort_(subjects),
    types: naturalSort_(types),
    typeRouting: typeRouting,
    maxUploadBytes: CONFIG.MAX_UPLOAD_BYTES,
    maxMultiFiles: CONFIG.MAX_MULTI_FILES,
    maxMultiItemBytes: CONFIG.MAX_MULTI_ITEM_BYTES,
    academicYears: getAcademicYearOptions_(),
    defaultAcademicYear: getCurrentAcademicYear_(),
    semesterOptions: ["1", "2"],
    defaultSemester: getCurrentSemester_(),
    cascadeIndex: buildCascadeIndex_(resources),
    adminEnabled: String(CONFIG.ADMIN_PIN || "").trim() !== ""
  };
}


/**
 * Active TYPE_ROUTING rows exposed to the browser.
 * This only exposes routing category/mode, never Drive Folder IDs.
 */
function getClientTypeRouting_() {
  var rows = readSheetObjects_(CONFIG.TYPE_ROUTING_SHEET);

  return rows
    .filter(function(row) {
      return isRoutingActive_(row.active);
    })
    .map(function(row) {
      return {
        type: cleanString_(row.type),
        storageCategory: cleanString_(row.storagecategory).toUpperCase(),
        uploadMode: cleanString_(row.uploadmode).toUpperCase()
      };
    })
    .filter(function(row) {
      return !!row.type;
    });
}


/**
 * Finds one active TYPE_ROUTING row by Type.
 * 0 matches = null (legacy link mode remains available during migration).
 * >1 match = error because routing is ambiguous.
 */
function getActiveTypeRouteByName_(type) {
  var cleanedType = cleanString_(type);
  if (!cleanedType) return null;

  var matches = readSheetObjects_(CONFIG.TYPE_ROUTING_SHEET).filter(function(row) {
    return (
      isRoutingActive_(row.active) &&
      normalizeComparable_(row.type) === normalizeComparable_(cleanedType)
    );
  });

  if (matches.length === 0) return null;

  if (matches.length > 1) {
    throw new Error(
      'TYPE_ROUTING memiliki lebih dari satu route aktif untuk "' +
      cleanedType +
      '".'
    );
  }

  return {
    type: cleanString_(matches[0].type),
    storageCategory: cleanString_(matches[0].storagecategory).toUpperCase(),
    uploadMode: cleanString_(matches[0].uploadmode).toUpperCase()
  };
}


/**
 * Adaptive single-resource submit.
 *
 * When the selected Type is configured as FILE, resourceFile is uploaded
 * directly into the exact folder returned by the route resolver.
 *
 * When Type is LINK (or not yet configured in TYPE_ROUTING), the existing
 * link-submission flow remains available for backward compatibility.
 *
 * IMPORTANT: When called from google.script.run with an HTML form element,
 * this function must receive that form object as its only argument.
 */
function submitAdaptiveResource(formObject) {
  requireSubmissionPortalAccess_(formObject && formObject.portalAccessToken);
  setupPortalSheets();

  formObject = formObject || {};

  var typeRoute;

  try {
    typeRoute = getActiveTypeRouteByName_(formObject.type);
  } catch (routeConfigError) {
    return {
      success: false,
      code: "TYPE_ROUTE_AMBIGUOUS",
      message: routeConfigError.message
    };
  }

  // Migration-safe behavior:
  // - Explicit LINK route -> existing link submission
  // - No TYPE_ROUTING row yet -> existing link submission
  if (!typeRoute || typeRoute.uploadMode === "LINK") {
    return submitResource({
      uploader: formObject.uploader,
      academicYear: formObject.academicYear,
      semester: formObject.semester,
      grade: formObject.grade,
      subject: formObject.subject,
      chapter: formObject.chapter,
      topic: formObject.topic,
      taskName: formObject.taskName,
      type: formObject.type,
      link: formObject.link,
      portalAccessToken: formObject.portalAccessToken
    });
  }

  if (typeRoute.uploadMode !== "FILE") {
    return {
      success: false,
      code: "UPLOAD_MODE_INVALID",
      message:
        'Upload_Mode untuk "' +
        cleanString_(formObject.type) +
        '" harus FILE atau LINK.'
    };
  }

  var cleaned = normalizeSubmissionPayload_({
    uploader: formObject.uploader,
    academicYear: formObject.academicYear,
    semester: formObject.semester,
    grade: formObject.grade,
    subject: formObject.subject,
    chapter: formObject.chapter,
    topic: formObject.topic,
    taskName: formObject.taskName,
    type: formObject.type,
    link: ""
  });

  var metadataValidation = validateSubmissionMetadata_(cleaned);
  if (!metadataValidation.ok) {
    return { success: false, message: metadataValidation.message };
  }

  var teacherValidation = validateTeacher_(cleaned.uploader);
  if (!teacherValidation.ok) {
    return { success: false, message: teacherValidation.message };
  }

  var route = resolveUploadRoute(
    cleaned.grade,
    cleaned.subject,
    cleaned.type
  );

  if (!route.success) return route;

  if (route.uploadMode !== "FILE") {
    return {
      success: false,
      code: "ROUTE_MODE_MISMATCH",
      message: "Route tidak berada dalam mode FILE."
    };
  }

  var fileBlob = formObject.resourceFile;

  if (
    !fileBlob ||
    typeof fileBlob.getBytes !== "function" ||
    typeof fileBlob.getName !== "function"
  ) {
    return {
      success: false,
      code: "FILE_REQUIRED",
      message: "Pilih file yang akan diupload."
    };
  }

  var originalFileName = cleanString_(fileBlob.getName());
  if (!originalFileName) {
    originalFileName = cleaned.taskName || "NEO ILMA Resource";
    try { fileBlob.setName(originalFileName); } catch (ignoreName) {}
  }

  var fileBytes;
  try {
    fileBytes = fileBlob.getBytes();
  } catch (readError) {
    return {
      success: false,
      code: "FILE_READ_FAILED",
      message: "File tidak dapat dibaca: " + readError.message
    };
  }

  var fileSize = fileBytes.length;

  if (!fileSize) {
    return {
      success: false,
      code: "FILE_EMPTY",
      message: "File kosong dan tidak dapat diupload."
    };
  }

  if (fileSize > CONFIG.MAX_UPLOAD_BYTES) {
    return {
      success: false,
      code: "FILE_TOO_LARGE",
      message:
        "Ukuran file melebihi batas portal saat ini (" +
        formatBytes_(CONFIG.MAX_UPLOAD_BYTES) +
        ")."
    };
  }

  var uploadResult = null;
  var submissionWritten = false;
  var lock = LockService.getScriptLock();

  try {
    // Upload FIRST to EVERY resolved target.
    // Shared Grade such as "5 Inter - 5 MQ" creates one physical file
    // in each class folder, while staging stays one shared resource.
    var mimeType =
      cleanString_(
        fileBlob.getContentType()
      ) ||
      "application/octet-stream";

    uploadResult =
      createFilesInUploadTargets_(
        route,
        fileBytes,
        mimeType,
        originalFileName
      );

    var primary =
      uploadResult.primary;

    var driveFileId =
      primary.fileId;

    var driveUrl =
      primary.fileUrl;

    var joinedFileIds =
      joinCreatedUploadField_(
        uploadResult,
        "fileId"
      );

    var joinedFolderIds =
      joinCreatedUploadField_(
        uploadResult,
        "folderId"
      );

    var targetSummary =
      summarizeCreatedUploadTargets_(
        uploadResult
      );

    lock.waitLock(20000);

    // The final task-name sequence is allocated under lock.
    var taskRegistry = buildTopicSequenceRegistry_();
    cleaned.taskName = allocateSequencedTopic_(cleaned, taskRegistry);

    var submissionId = createSubmissionId_();
    var sheet = getSpreadsheet_().getSheetByName(CONFIG.SUBMISSIONS_SHEET);
    var submissionHeaders = getNormalizedSheetHeaders_(sheet);

    sheet.appendRow(
      buildRowFromObject_(submissionHeaders, {
        submissionid: submissionId,
        timestamp: new Date(),
        uploader: cleaned.uploader,
        academicyear: cleaned.academicYear,
        semester: cleaned.semester,
        grade: cleaned.grade,
        subject: cleaned.subject,
        chapter: cleaned.chapter,
        topic: cleaned.topic,
        taskname: cleaned.taskName,
        type: cleaned.type,
        link: driveUrl,
        status: "PENDING",
        reviewer: "",
        reviewnote: "",
        masterid: "",
        source: "FILE_UPLOAD",
        originalfilename: originalFileName,
        drivefileid: joinedFileIds,
        drivefolderid: joinedFolderIds,
        mimetype: mimeType,
        filesize: fileSize
      })
    );

    submissionWritten = true;

    logAction_(
      "FILE_UPLOAD",
      submissionId,
      cleaned.uploader,
      originalFileName +
        " | " +
        targetSummary +
        " | " +
        formatBytes_(fileSize)
    );

    logAction_(
      "SUBMIT",
      submissionId,
      cleaned.uploader,
      cleaned.academicYear +
        " | " +
        cleaned.grade +
        " | " +
        cleaned.subject +
        " | " +
        cleaned.topic +
        " | FILE_UPLOAD"
    );

    return {
      success: true,
      submissionId: submissionId,
      assignedTaskName: cleaned.taskName,
      academicYear: cleaned.academicYear,
      semester: cleaned.semester,
      source: "FILE_UPLOAD",
      fileName: originalFileName,
      fileSize: fileSize,
      mimeType: mimeType,
      driveFileId: driveFileId,
      driveFileIds:
        uploadResult.created.map(function(item) {
          return item.fileId;
        }),
      driveFolderId:
        primary.folderId,
      driveFolderIds:
        uploadResult.created.map(function(item) {
          return item.folderId;
        }),
      targetGrades:
        uploadResult.created.map(function(item) {
          return item.grade;
        }),
      link: driveUrl,
      folderName: targetSummary,
      message:
        uploadResult.created.length > 1
          ? (
              "File berhasil diupload ke " +
              uploadResult.created.length +
              " folder kelas dan masuk staging sebagai satu resource shared."
            )
          : (
              'File berhasil diupload ke folder "' +
              primary.folderName +
              '" dan masuk staging.'
            )
    };

  } catch (err) {
    // If Drive upload succeeded but SUBMISSIONS write failed, remove the
    // uploaded file so the storage does not accumulate orphan files.
    if (
      uploadResult &&
      !submissionWritten
    ) {
      trashCreatedUploadFiles_(
        uploadResult
      );
    }

    return {
      success: false,
      code: "FILE_UPLOAD_FAILED",
      message: "Upload gagal: " + (err.message || String(err))
    };

  } finally {
    try { lock.releaseLock(); } catch (ignoreLock) {}
  }
}


/**
 * Upload ONE item from a browser multi-file selection.
 *
 * The browser calls this function sequentially for every selected file.
 * This avoids one giant request and gives each file its own success/failure.
 *
 * payload:
 * {
 *   uploader, grade, subject, chapter, topic, taskName, type,
 *   fileName, mimeType, fileSize, base64Data
 * }
 */
function submitMultiFileItem(payload) {
  requireSubmissionPortalAccess_(payload && payload.portalAccessToken);
  setupPortalSheets();

  payload = payload || {};

  var cleaned = normalizeSubmissionPayload_({
    uploader: payload.uploader,
    academicYear: payload.academicYear,
    semester: payload.semester,
    grade: payload.grade,
    subject: payload.subject,
    chapter: payload.chapter,
    topic: payload.topic,
    taskName: payload.taskName,
    type: payload.type,
    link: ""
  });

  var metadataValidation = validateSubmissionMetadata_(cleaned);
  if (!metadataValidation.ok) {
    return {
      success: false,
      code: "VALIDATION_FAILED",
      message: metadataValidation.message
    };
  }

  var teacherValidation = validateTeacher_(cleaned.uploader);
  if (!teacherValidation.ok) {
    return {
      success: false,
      code: "TEACHER_INVALID",
      message: teacherValidation.message
    };
  }

  var typeRoute;
  try {
    typeRoute = getActiveTypeRouteByName_(cleaned.type);
  } catch (typeErr) {
    return {
      success: false,
      code: "TYPE_ROUTE_AMBIGUOUS",
      message: typeErr.message
    };
  }

  if (!typeRoute || typeRoute.uploadMode !== "FILE") {
    return {
      success: false,
      code: "MULTI_UPLOAD_REQUIRES_FILE_MODE",
      message:
        'Multi-file upload hanya dapat dipakai untuk Type dengan Upload_Mode = FILE.'
    };
  }

  var route = resolveUploadRoute(
    cleaned.grade,
    cleaned.subject,
    cleaned.type
  );

  if (!route.success) return route;

  if (route.uploadMode !== "FILE") {
    return {
      success: false,
      code: "ROUTE_MODE_MISMATCH",
      message: "Route tidak berada dalam mode FILE."
    };
  }

  var fileName = cleanString_(payload.fileName);
  var mimeType = cleanString_(payload.mimeType) || "application/octet-stream";
  var declaredSize = Number(payload.fileSize) || 0;
  var base64Data = cleanString_(payload.base64Data);

  if (!fileName) {
    return {
      success: false,
      code: "FILE_NAME_REQUIRED",
      message: "Nama file tidak terbaca."
    };
  }

  if (!base64Data) {
    return {
      success: false,
      code: "FILE_DATA_REQUIRED",
      message: 'Data file "' + fileName + '" tidak terbaca.'
    };
  }

  if (declaredSize > CONFIG.MAX_MULTI_ITEM_BYTES) {
    return {
      success: false,
      code: "FILE_TOO_LARGE_FOR_MULTI",
      message:
        '"' + fileName + '" melebihi batas multi-upload (' +
        formatBytes_(CONFIG.MAX_MULTI_ITEM_BYTES) + ")."
    };
  }

  var bytes;
  try {
    bytes = Utilities.base64Decode(base64Data);
  } catch (decodeErr) {
    return {
      success: false,
      code: "BASE64_DECODE_FAILED",
      message:
        'File "' + fileName + '" gagal dibaca oleh server: ' +
        (decodeErr.message || String(decodeErr))
    };
  }

  var actualSize = bytes.length;

  if (!actualSize) {
    return {
      success: false,
      code: "FILE_EMPTY",
      message: 'File "' + fileName + '" kosong.'
    };
  }

  if (actualSize > CONFIG.MAX_MULTI_ITEM_BYTES) {
    return {
      success: false,
      code: "FILE_TOO_LARGE_FOR_MULTI",
      message:
        '"' + fileName + '" melebihi batas multi-upload (' +
        formatBytes_(CONFIG.MAX_MULTI_ITEM_BYTES) + ")."
    };
  }

  var uploadResult = null;
  var submissionWritten = false;
  var lock = LockService.getScriptLock();

  try {
    // Upload to EVERY resolved destination. Never create folders.
    uploadResult =
      createFilesInUploadTargets_(
        route,
        bytes,
        mimeType,
        fileName
      );

    var primary =
      uploadResult.primary;

    var driveFileId =
      primary.fileId;

    var driveUrl =
      primary.fileUrl;

    var joinedFileIds =
      joinCreatedUploadField_(
        uploadResult,
        "fileId"
      );

    var joinedFolderIds =
      joinCreatedUploadField_(
        uploadResult,
        "folderId"
      );

    var targetSummary =
      summarizeCreatedUploadTargets_(
        uploadResult
      );

    // Lock only the sequence allocation + staging write.
    lock.waitLock(20000);

    var taskRegistry = buildTopicSequenceRegistry_();
    cleaned.taskName = allocateSequencedTopic_(cleaned, taskRegistry);

    var submissionId = createSubmissionId_();
    var sheet = getSpreadsheet_().getSheetByName(CONFIG.SUBMISSIONS_SHEET);
    var submissionHeaders = getNormalizedSheetHeaders_(sheet);

    sheet.appendRow(
      buildRowFromObject_(submissionHeaders, {
        submissionid: submissionId,
        timestamp: new Date(),
        uploader: cleaned.uploader,
        academicyear: cleaned.academicYear,
        semester: cleaned.semester,
        grade: cleaned.grade,
        subject: cleaned.subject,
        chapter: cleaned.chapter,
        topic: cleaned.topic,
        taskname: cleaned.taskName,
        type: cleaned.type,
        link: driveUrl,
        status: "PENDING",
        reviewer: "",
        reviewnote: "",
        masterid: "",
        source: "FILE_UPLOAD",
        originalfilename: fileName,
        drivefileid: joinedFileIds,
        drivefolderid: joinedFolderIds,
        mimetype: mimeType,
        filesize: actualSize
      })
    );

    submissionWritten = true;

    logAction_(
      "FILE_UPLOAD",
      submissionId,
      cleaned.uploader,
      fileName +
        " | " +
        targetSummary +
        " | " +
        formatBytes_(actualSize) +
        " | MULTI"
    );

    logAction_(
      "SUBMIT",
      submissionId,
      cleaned.uploader,
      cleaned.academicYear +
        " | " +
        cleaned.grade +
        " | " +
        cleaned.subject +
        " | " +
        cleaned.topic +
        " | MULTI_FILE_UPLOAD"
    );

    return {
      success: true,
      submissionId: submissionId,
      assignedTaskName: cleaned.taskName,
      academicYear: cleaned.academicYear,
      semester: cleaned.semester,
      source: "FILE_UPLOAD",
      fileName: fileName,
      fileSize: actualSize,
      mimeType: mimeType,
      driveFileId: driveFileId,
      driveFileIds:
        uploadResult.created.map(function(item) {
          return item.fileId;
        }),
      driveFolderId:
        primary.folderId,
      driveFolderIds:
        uploadResult.created.map(function(item) {
          return item.folderId;
        }),
      targetGrades:
        uploadResult.created.map(function(item) {
          return item.grade;
        }),
      link: driveUrl,
      folderName: targetSummary,
      message:
        '"' +
        fileName +
        '" berhasil diupload sebagai ' +
        cleaned.taskName +
        (
          uploadResult.created.length > 1
            ? (
                " ke " +
                uploadResult.created.length +
                " folder kelas."
              )
            : "."
        )
    };

  } catch (err) {
    // Prevent orphan Drive files when staging write fails.
    if (
      uploadResult &&
      !submissionWritten
    ) {
      trashCreatedUploadFiles_(
        uploadResult
      );
    }

    return {
      success: false,
      code: "MULTI_FILE_UPLOAD_FAILED",
      fileName: fileName,
      message:
        'Upload "' + fileName + '" gagal: ' +
        (err.message || String(err))
    };

  } finally {
    try {
      lock.releaseLock();
    } catch (ignoreLock) {}
  }
}


function formatBytes_(bytes) {
  var value = Number(bytes) || 0;

  if (value < 1024) return value + " B";
  if (value < 1024 * 1024) return (value / 1024).toFixed(1) + " KB";
  return (value / (1024 * 1024)).toFixed(1) + " MB";
}

function submitResource(payload) {
  requireSubmissionPortalAccess_(payload && payload.portalAccessToken);
  setupPortalSheets();

  var cleaned = normalizeSubmissionPayload_(payload);
  var validation = validateSubmission_(cleaned);
  if (!validation.ok) return { success: false, message: validation.message };

  var teacherValidation = validateTeacher_(cleaned.uploader);
  if (!teacherValidation.ok) return { success: false, message: teacherValidation.message };

  var lock = LockService.getScriptLock();

  try {
    lock.waitLock(15000);

    var duplicate =
      findDuplicateLink_(
        cleaned.link,
        cleaned.academicYear
      );
    if (duplicate) {
      return {
        success: false,
        duplicate: true,
        message: "Link ini sudah terdaftar.",
        duplicateInfo: duplicate
      };
    }

    // Auto-number Nama Tugas; Topic tetap stabil sebagai kategori.
    // Konteks: Grade + Subject + Chapter + Topic + base Task_Name + Type
    var topicRegistry = buildTopicSequenceRegistry_();
    cleaned.taskName = allocateSequencedTopic_(cleaned, topicRegistry);

    var submissionId = createSubmissionId_();
    var sheet = getSpreadsheet_().getSheetByName(CONFIG.SUBMISSIONS_SHEET);
    var submissionHeaders = getNormalizedSheetHeaders_(sheet);

    // Build by header name, not column position.
    // This keeps existing SUBMISSIONS sheets safe even when Task_Name
    // is added after the sheet already contains data.
    sheet.appendRow(
      buildRowFromObject_(submissionHeaders, {
        submissionid: submissionId,
        timestamp: new Date(),
        uploader: cleaned.uploader,
        academicyear: cleaned.academicYear,
        semester: cleaned.semester,
        grade: cleaned.grade,
        subject: cleaned.subject,
        chapter: cleaned.chapter,
        topic: cleaned.topic,
        taskname: cleaned.taskName,
        type: cleaned.type,
        link: cleaned.link,
        status: "PENDING",
        reviewer: "",
        reviewnote: "",
        masterid: "",
        source: "QUICK_LINK",
        originalfilename: "",
        drivefileid: "",
        drivefolderid: "",
        mimetype: "",
        filesize: ""
      })
    );

    logAction_(
      "SUBMIT",
      submissionId,
      cleaned.uploader,
      cleaned.academicYear + " | " + cleaned.grade + " | " + cleaned.subject + " | " + cleaned.topic
    );

    return {
      success: true,
      submissionId: submissionId,
      assignedTaskName: cleaned.taskName,
      academicYear: cleaned.academicYear,
      semester: cleaned.semester,
      message: "Resource berhasil dikirim."
    };

  } catch (err) {
    return { success: false, message: "Gagal mengirim resource: " + err.message };
  } finally {
    try { lock.releaseLock(); } catch (ignore) {}
  }
}

function submitBatch(payload) {
  requireSubmissionPortalAccess_(payload && payload.portalAccessToken);
  setupPortalSheets();

  payload = payload || {};
  var uploader = cleanString_(payload.uploader);
  var rows = Array.isArray(payload.rows) ? payload.rows : [];

  if (!uploader) return { success: false, message: "Pilih nama guru terlebih dahulu." };

  var teacherValidation = validateTeacher_(uploader);
  if (!teacherValidation.ok) return { success: false, message: teacherValidation.message };

  if (!rows.length) return { success: false, message: "Tidak ada data batch untuk dikirim." };

  var lock = LockService.getScriptLock();

  try {
    lock.waitLock(20000);

    var sheet = getSpreadsheet_().getSheetByName(CONFIG.SUBMISSIONS_SHEET);
    var submissionHeaders = getNormalizedSheetHeaders_(sheet);
    var duplicateKeys = getAllRegisteredLinkKeys_();

    // Dipakai bersama selama satu batch sehingga dua row yang sama
    // dalam batch yang sama tetap mendapat nomor berurutan.
    var topicRegistry = buildTopicSequenceRegistry_();

    var valuesToAppend = [];
    var results = [];

    for (var i = 0; i < rows.length; i++) {
      var cleaned = normalizeSubmissionPayload_({
        uploader: uploader,
        academicYear:
          rows[i].academicYear ||
          payload.academicYear ||
          getCurrentAcademicYear_(),
        semester:
          rows[i].semester ||
          payload.semester ||
          getCurrentSemester_(),
        grade: rows[i].grade,
        subject: rows[i].subject,
        chapter: rows[i].chapter,
        topic: rows[i].topic,
        taskName: rows[i].taskName,
        type: rows[i].type,
        link: rows[i].link
      });

      var validation = validateSubmission_(cleaned);
      if (!validation.ok) {
        results.push({ index: i, success: false, message: validation.message });
        continue;
      }

      var linkKey =
        buildAcademicYearLinkKey_(
          cleaned.academicYear,
          cleaned.link
        );

      if (duplicateKeys[linkKey]) {
        results.push({ index: i, success: false, duplicate: true, message: "Link sudah terdaftar." });
        continue;
      }

      // Tentukan Nama Tugas final; Topic tidak diubah.
      cleaned.taskName = allocateSequencedTopic_(cleaned, topicRegistry);

      var submissionId = createSubmissionId_();

      valuesToAppend.push(
        buildRowFromObject_(submissionHeaders, {
          submissionid: submissionId,
          timestamp: new Date(),
          uploader: cleaned.uploader,
          academicyear: cleaned.academicYear,
          semester: cleaned.semester,
          grade: cleaned.grade,
          subject: cleaned.subject,
          chapter: cleaned.chapter,
          topic: cleaned.topic,
          taskname: cleaned.taskName,
          type: cleaned.type,
          link: cleaned.link,
          status: "PENDING",
          reviewer: "",
          reviewnote: "",
          masterid: "",
          source: "BATCH_LINK",
          originalfilename: "",
          drivefileid: "",
          drivefolderid: "",
          mimetype: "",
          filesize: ""
        })
      );

      duplicateKeys[linkKey] = true;

      results.push({
        index: i,
        success: true,
        submissionId: submissionId,
        assignedTaskName: cleaned.taskName,
        academicYear: cleaned.academicYear,
        semester: cleaned.semester
      });
    }

    if (valuesToAppend.length > 0) {
      var startRow = sheet.getLastRow() + 1;
      sheet.getRange(startRow, 1, valuesToAppend.length, submissionHeaders.length)
        .setValues(valuesToAppend);

      logAction_("BATCH_SUBMIT", "", uploader, valuesToAppend.length + " resource(s)");
    }

    return {
      success: true,
      submitted: valuesToAppend.length,
      rejected: rows.length - valuesToAppend.length,
      results: results
    };

  } catch (err) {
    return { success: false, message: "Batch submission gagal: " + err.message };
  } finally {
    try { lock.releaseLock(); } catch (ignore) {}
  }
}

function getMySubmissions(uploader, accessToken) {
  requireSubmissionPortalAccess_(accessToken);
  setupPortalSheets();
  uploader = cleanString_(uploader);
  if (!uploader) return [];

  var sheet = getSpreadsheet_().getSheetByName(CONFIG.SUBMISSIONS_SHEET);
  var data = sheet.getDataRange().getValues();
  if (data.length < 2) return [];

  var headers = data[0].map(normalizeHeader_);
  var result = [];

  for (var i = data.length - 1; i >= 1; i--) {
    var rowObj = rowToObject_(data[i], headers);

    if (normalizeComparable_(rowObj.uploader) === normalizeComparable_(uploader)) {
      result.push(serializeSubmission_(rowObj));
      if (result.length >= CONFIG.MY_SUBMISSIONS_LIMIT) break;
    }
  }

  return result;
}

function getPendingSubmissions(pin) {
  verifyAdminPin_(pin);

  var sheet = getSpreadsheet_().getSheetByName(CONFIG.SUBMISSIONS_SHEET);
  var data = sheet.getDataRange().getValues();
  if (data.length < 2) return [];

  var headers = data[0].map(normalizeHeader_);
  var result = [];

  for (var i = data.length - 1; i >= 1; i--) {
    var rowObj = rowToObject_(data[i], headers);
    if (normalizeComparable_(rowObj.status) === "pending") {
      var serialized = serializeSubmission_(rowObj);
      serialized.rowNumber = i + 1;
      result.push(serialized);
    }
  }

  return result;
}

function approveSubmission(submissionId, pin) {
  verifyAdminPin_(pin);

  var lock = LockService.getScriptLock();

  try {
    lock.waitLock(20000);

    var located = findSubmissionRow_(submissionId);
    if (!located) throw new Error("Submission tidak ditemukan.");
    if (normalizeComparable_(located.data.status) !== "pending") {
      throw new Error("Submission ini sudah diproses.");
    }

    if (
      !isValidAcademicYear_(
        located.data.academicyear
      )
    ) {
      throw new Error(
        'Academic_Year submission tidak valid: "' +
        cleanString_(located.data.academicyear) +
        '".'
      );
    }

    if (!isValidSemester_(located.data.semester)) {
      throw new Error(
        'Semester submission tidak valid: "' +
        cleanString_(located.data.semester) +
        '".'
      );
    }

    var duplicate =
      findDuplicateInMaster_(
        located.data.link,
        located.data.academicyear
      );
    if (duplicate) {
      throw new Error("Link sudah ada di master database sebagai " + duplicate.id + ".");
    }

    var masterId = generateNextMasterId_();

    var revisionResult = appendToMaster_({
      id: masterId,
      academicYear: located.data.academicyear,
      semester: located.data.semester,
      grade: located.data.grade,
      subject: located.data.subject,
      chapter: located.data.chapter,
      topic: located.data.topic,
      taskName: located.data.taskname,
      type: located.data.type,
      link: located.data.link,
      uploader: located.data.uploader
    });

    updateSubmissionReview_(located.rowNumber, "APPROVED", "ADMIN", "", masterId);
    logAction_("APPROVE", submissionId, located.data.uploader, masterId);

    return {
      success: true,
      masterId: masterId,
      revision: revisionResult
    };

  } finally {
    try { lock.releaseLock(); } catch (ignore) {}
  }
}


function approveAllPending(pin) {
  verifyAdminPin_(pin);

  var lock = LockService.getScriptLock();

  try {
    lock.waitLock(30000);

    var ss = getSpreadsheet_();
    var sheet = ss.getSheetByName(CONFIG.SUBMISSIONS_SHEET);
    var data = sheet.getDataRange().getValues();

    if (data.length < 2) {
      return {
        success: true,
        approved: 0,
        skipped: 0,
        approvedItems: [],
        skippedItems: []
      };
    }

    var headers = data[0].map(normalizeHeader_);
    var masterResources = readMasterResources_();

    // Cache link master supaya Approve All tidak membaca seluruh master
    // berulang kali untuk setiap submission.
    var registeredLinks = {};
    masterResources.forEach(function(resource) {
      var key =
        buildAcademicYearLinkKey_(
          resource.academicYear,
          resource.link
        );

      if (key) {
        registeredLinks[key] =
          resource.id || true;
      }
    });

    // Tentukan nomor ID berikutnya satu kali.
    var maxNumber = 0;
    var prefix = CONFIG.MASTER_ID_PREFIX;
    var escapedPrefix = prefix.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    var idRegex = new RegExp("^" + escapedPrefix + "(\\d+)$", "i");

    masterResources.forEach(function(resource) {
      var match = cleanString_(resource.id).match(idRegex);
      if (!match) return;

      var n = parseInt(match[1], 10);
      if (!isNaN(n) && n > maxNumber) maxNumber = n;
    });

    var nextNumber = maxNumber + 1;
    var approvedItems = [];
    var skippedItems = [];
    var revisionWarnings = [];

    // Proses dari row paling lama ke terbaru agar urutan Master ID
    // tetap kronologis, walaupun tampilan Admin newest-first.
    for (var i = 1; i < data.length; i++) {
      var rowObj = rowToObject_(data[i], headers);

      if (normalizeComparable_(rowObj.status) !== "pending") {
        continue;
      }

      var submissionId = cleanString_(rowObj.submissionid);
      var linkKey =
        buildAcademicYearLinkKey_(
          rowObj.academicyear,
          rowObj.link
        );

      try {
        if (
          !isValidAcademicYear_(
            rowObj.academicyear
          )
        ) {
          skippedItems.push({
            submissionId: submissionId,
            reason:
              'Academic_Year tidak valid: "' +
              cleanString_(rowObj.academicyear) +
              '".'
          });
          continue;
        }

        if (!isValidSemester_(rowObj.semester)) {
          skippedItems.push({
            submissionId: submissionId,
            reason:
              'Semester tidak valid: "' +
              cleanString_(rowObj.semester) +
              '".'
          });
          continue;
        }

        if (!linkKey) {
          skippedItems.push({
            submissionId: submissionId,
            reason: "Link kosong atau tidak valid."
          });
          continue;
        }

        if (registeredLinks[linkKey]) {
          skippedItems.push({
            submissionId: submissionId,
            reason: "Duplicate dengan resource yang sudah ada di master."
          });
          continue;
        }

        var masterId =
          prefix + padNumber_(nextNumber, CONFIG.MASTER_ID_DIGITS);

        nextNumber++;

        var itemRevision = appendToMaster_({
          id: masterId,
          academicYear:
            normalizeAcademicYear_(
              rowObj.academicyear
            ),
          semester:
            normalizeSemester_(
              rowObj.semester
            ),
          grade: cleanString_(rowObj.grade),
          subject: cleanString_(rowObj.subject),
          chapter: cleanString_(rowObj.chapter),
          topic: cleanString_(rowObj.topic),
          taskName: cleanString_(rowObj.taskname),
          type: cleanString_(rowObj.type),
          link: cleanString_(rowObj.link),
          uploader: cleanString_(rowObj.uploader)
        });

        registeredLinks[linkKey] = masterId;

        updateSubmissionReview_(
          i + 1,
          "APPROVED",
          "ADMIN",
          "",
          masterId
        );

        logAction_(
          "APPROVE_ALL",
          submissionId,
          cleanString_(rowObj.uploader),
          masterId
        );

        approvedItems.push({
          submissionId: submissionId,
          masterId: masterId
        });

        if (!itemRevision || itemRevision.updated !== true) {
          revisionWarnings.push({
            submissionId: submissionId,
            masterId: masterId,
            reason: itemRevision && itemRevision.warning
              ? itemRevision.warning
              : "Penanda revisi belum berhasil diperbarui."
          });
        }

      } catch (itemError) {
        skippedItems.push({
          submissionId: submissionId,
          reason: itemError.message || String(itemError)
        });
      }
    }

    return {
      success: true,
      approved: approvedItems.length,
      skipped: skippedItems.length,
      approvedItems: approvedItems,
      skippedItems: skippedItems,
      revisionWarnings: revisionWarnings
    };

  } finally {
    try { lock.releaseLock(); } catch (ignore) {}
  }
}


function rejectSubmission(submissionId, note, pin) {
  verifyAdminPin_(pin);

  var lock = LockService.getScriptLock();

  try {
    lock.waitLock(15000);

    var located = findSubmissionRow_(submissionId);
    if (!located) throw new Error("Submission tidak ditemukan.");
    if (normalizeComparable_(located.data.status) !== "pending") {
      throw new Error("Submission ini sudah diproses.");
    }

    updateSubmissionReview_(
      located.rowNumber,
      "REJECTED",
      "ADMIN",
      cleanString_(note),
      ""
    );

    logAction_("REJECT", submissionId, located.data.uploader, cleanString_(note));
    return { success: true };

  } finally {
    try { lock.releaseLock(); } catch (ignore) {}
  }
}


// ============================================================
// UPLOAD ROUTE RESOLVER
// ============================================================

/**
 * Public preview function for the future Submission Portal UI.
 *
 * Input:
 * {
 *   grade: "1 Inter",
 *   subject: "MATH",
 *   type: "Worksheets PDF"
 * }
 *
 * For FILE types:
 * Type -> Storage_Category -> exact Folder_ID
 *
 * For LINK types:
 * Type -> Upload_Mode LINK and no Drive folder is required.
 */
function getUploadRoutePreview(payload) {
  requireSubmissionPortalAccess_(payload && payload.portalAccessToken);
  payload = payload || {};

  return resolveUploadRoute(
    payload.grade,
    payload.subject,
    payload.type
  );
}


/**
 * Resolves the upload destination without writing any file.
 *
 * Matching rules:
 * 1. TYPE_ROUTING:
 *    exact active Type, case-insensitive.
 * 2. If Upload_Mode = LINK:
 *    stop; no Drive folder is required.
 * 3. If Upload_Mode = FILE:
 *    FOLDER_ROUTING must contain exactly one active row matching:
 *    Grade + Subject + Storage_Category.
 * 4. Folder_ID is opened directly with DriveApp.getFolderById().
 *
 * The resolver NEVER creates folders and NEVER guesses by folder name.
 */
function resolveUploadRoute(grade, subject, type) {
  setupPortalSheets();

  var cleanedGrade =
    formatGradeValue_(
      cleanString_(grade)
    );

  var cleanedSubject =
    cleanString_(subject);

  var cleanedType =
    cleanString_(type);

  if (!cleanedGrade) {
    return routeError_(
      "ROUTE_GRADE_REQUIRED",
      "Kelas belum dipilih."
    );
  }

  if (!cleanedSubject) {
    return routeError_(
      "ROUTE_SUBJECT_REQUIRED",
      "Mata pelajaran belum dipilih."
    );
  }

  if (!cleanedType) {
    return routeError_(
      "ROUTE_TYPE_REQUIRED",
      "Jenis file belum dipilih."
    );
  }

  // ----------------------------------------------------------
  // STEP 1 - Resolve Type -> Storage Category + Upload Mode
  // ----------------------------------------------------------
  var typeRows =
    readSheetObjects_(
      CONFIG.TYPE_ROUTING_SHEET
    );

  var activeTypeMatches =
    typeRows.filter(function(row) {
      return (
        isRoutingActive_(row.active) &&
        normalizeComparable_(row.type) ===
          normalizeComparable_(cleanedType)
      );
    });

  if (
    activeTypeMatches.length === 0
  ) {
    return routeError_(
      "TYPE_ROUTE_NOT_FOUND",
      'TYPE_ROUTING belum memiliki route aktif untuk "' +
        cleanedType +
        '".',
      {
        grade: cleanedGrade,
        subject: cleanedSubject,
        type: cleanedType
      }
    );
  }

  if (
    activeTypeMatches.length > 1
  ) {
    return routeError_(
      "TYPE_ROUTE_AMBIGUOUS",
      'TYPE_ROUTING memiliki lebih dari satu route aktif untuk "' +
        cleanedType +
        '".',
      {
        grade: cleanedGrade,
        subject: cleanedSubject,
        type: cleanedType,
        matchCount:
          activeTypeMatches.length
      }
    );
  }

  var typeRoute =
    activeTypeMatches[0];

  var storageCategory =
    cleanString_(
      typeRoute.storagecategory
    ).toUpperCase();

  var uploadMode =
    cleanString_(
      typeRoute.uploadmode
    ).toUpperCase();

  if (!storageCategory) {
    return routeError_(
      "STORAGE_CATEGORY_EMPTY",
      'Storage_Category untuk "' +
        cleanedType +
        '" masih kosong.'
    );
  }

  if (
    uploadMode !== "FILE" &&
    uploadMode !== "LINK"
  ) {
    return routeError_(
      "UPLOAD_MODE_INVALID",
      'Upload_Mode untuk "' +
        cleanedType +
        '" harus FILE atau LINK.'
    );
  }

  // LINK resources do not require Drive destinations.
  if (uploadMode === "LINK") {
    return {
      success: true,
      uploadMode: "LINK",
      requiresFile: false,
      requiresLink: true,
      grade: cleanedGrade,
      targetGrades:
        getTargetClasses_(cleanedGrade),
      subject: cleanedSubject,
      type: cleanedType,
      storageCategory:
        storageCategory,
      routeId: "",
      folderId: "",
      folderUrl: "",
      folderName: "",
      routeTargets: [],
      targetCount: 0,
      message:
        "Route LINK valid. Resource ini tidak memerlukan folder upload Drive."
    };
  }

  // ----------------------------------------------------------
  // STEP 2 - Shared Grade fan-out
  //
  // Example:
  // 5 Inter - 5 MQ
  //
  // is resolved as TWO physical destinations:
  // 5 Inter + Subject + Storage
  // 5 MQ    + Subject + Storage
  //
  // The selected shared Grade itself is preserved for SUBMISSIONS.
  // ----------------------------------------------------------
  var targetGrades =
    getTargetClasses_(
      cleanedGrade
    );

  if (!targetGrades.length) {
    targetGrades = [cleanedGrade];
  }

  var folderRows =
    readSheetObjects_(
      CONFIG.FOLDER_ROUTING_SHEET
    );

  var routeTargets = [];
  var missingTargets = [];
  var ambiguousTargets = [];

  targetGrades.forEach(
    function(targetGrade) {
      var matches =
        folderRows.filter(
          function(row) {
            return (
              isRoutingActive_(
                row.active
              ) &&
              normalizeComparable_(
                formatGradeValue_(
                  row.grade
                )
              ) ===
                normalizeComparable_(
                  targetGrade
                ) &&
              normalizeComparable_(
                row.subject
              ) ===
                normalizeComparable_(
                  cleanedSubject
                ) &&
              normalizeComparable_(
                row.storagecategory
              ) ===
                normalizeComparable_(
                  storageCategory
                )
            );
          }
        );

      if (matches.length === 0) {
        missingTargets.push(
          targetGrade
        );
        return;
      }

      if (matches.length > 1) {
        ambiguousTargets.push({
          grade: targetGrade,
          count: matches.length
        });
        return;
      }

      var row = matches[0];

      routeTargets.push({
        grade: targetGrade,
        routeId:
          cleanString_(
            row.routeid
          ),
        folderId:
          cleanString_(
            row.folderid
          ),
        folderUrl:
          cleanString_(
            row.folderurl
          ),
        folderName: ""
      });
    }
  );

  if (missingTargets.length) {
    return routeError_(
      "FOLDER_ROUTE_NOT_FOUND",
      "Folder tujuan belum dikonfigurasi untuk: " +
        missingTargets.join(", ") +
        " / " +
        cleanedSubject +
        " / " +
        storageCategory +
        ".",
      {
        grade: cleanedGrade,
        targetGrades: targetGrades,
        missingTargets:
          missingTargets,
        subject:
          cleanedSubject,
        type: cleanedType,
        uploadMode:
          uploadMode,
        storageCategory:
          storageCategory
      }
    );
  }

  if (ambiguousTargets.length) {
    return routeError_(
      "FOLDER_ROUTE_AMBIGUOUS",
      "Terdapat lebih dari satu folder aktif pada target: " +
        ambiguousTargets
          .map(function(item) {
            return (
              item.grade +
              " (" +
              item.count +
              " route)"
            );
          })
          .join(", ") +
        ".",
      {
        grade: cleanedGrade,
        targetGrades: targetGrades,
        ambiguousTargets:
          ambiguousTargets,
        subject:
          cleanedSubject,
        type: cleanedType,
        uploadMode:
          uploadMode,
        storageCategory:
          storageCategory
      }
    );
  }

  // ----------------------------------------------------------
  // STEP 3 - Verify every target Folder_ID can be opened.
  //
  // Fail the whole route if ANY destination is unavailable.
  // No partial "half ready" shared-grade upload.
  // ----------------------------------------------------------
  for (
    var i = 0;
    i < routeTargets.length;
    i++
  ) {
    var target =
      routeTargets[i];

    if (!target.folderId) {
      return routeError_(
        "FOLDER_ID_EMPTY",
        "Folder_ID masih kosong untuk " +
          target.grade +
          " / " +
          cleanedSubject +
          " / " +
          storageCategory +
          ".",
        {
          grade:
            cleanedGrade,
          targetGrade:
            target.grade,
          routeId:
            target.routeId
        }
      );
    }

    try {
      var folder =
        DriveApp.getFolderById(
          target.folderId
        );

      target.folderName =
        folder.getName();

      target.folderUrl =
        target.folderUrl ||
        folder.getUrl();

    } catch (err) {
      return routeError_(
        "FOLDER_ACCESS_FAILED",
        "Folder tujuan untuk " +
          target.grade +
          " ditemukan, tetapi Apps Script tidak dapat membukanya: " +
          (
            err &&
            err.message
              ? err.message
              : String(err)
          ),
        {
          grade:
            cleanedGrade,
          targetGrade:
            target.grade,
          subject:
            cleanedSubject,
          type:
            cleanedType,
          storageCategory:
            storageCategory,
          routeId:
            target.routeId,
          folderId:
            target.folderId
        }
      );
    }
  }

  var primary =
    routeTargets[0];

  var folderSummary =
    routeTargets
      .map(function(target) {
        return (
          target.grade +
          " -> " +
          target.folderName
        );
      })
      .join(" | ");

  return {
    success: true,
    uploadMode: "FILE",
    requiresFile: true,
    requiresLink: false,

    // Selected shared Grade remains unchanged.
    grade: cleanedGrade,

    // New multi-destination metadata.
    targetGrades:
      targetGrades,
    targetCount:
      routeTargets.length,
    routeTargets:
      routeTargets,

    subject:
      cleanedSubject,
    type:
      cleanedType,
    storageCategory:
      storageCategory,

    // Legacy compatibility:
    // first destination remains exposed through old scalar fields.
    routeId:
      primary.routeId,
    folderId:
      primary.folderId,
    folderUrl:
      primary.folderUrl,
    folderName:
      folderSummary,

    message:
      routeTargets.length > 1
        ? (
            "Route JOIN valid. File akan dikirim ke " +
            routeTargets.length +
            " folder: " +
            folderSummary
          )
        : (
            "Route FILE valid: " +
            cleanedGrade +
            " / " +
            cleanedSubject +
            " / " +
            storageCategory +
            " -> " +
            primary.folderName
          )
  };
}


/**
 * Strong test: resolve the route AND make one tiny temporary text file
 * in the destination folder. If creation succeeds, write access is proven.
 *
 * The file is immediately moved to Trash when possible.
 *
 * This function should be used for admin testing, not normal user uploads.
 */

/**
 * Return normalized FILE route targets.
 * Older single-route responses are supported as fallback.
 */
function getUploadRouteTargets_(route) {
  if (
    route &&
    route.routeTargets &&
    route.routeTargets.length
  ) {
    return route.routeTargets.slice();
  }

  if (
    route &&
    route.folderId
  ) {
    return [{
      grade:
        cleanString_(route.grade),
      routeId:
        cleanString_(route.routeId),
      folderId:
        cleanString_(route.folderId),
      folderUrl:
        cleanString_(route.folderUrl),
      folderName:
        cleanString_(route.folderName)
    }];
  }

  return [];
}


/**
 * Create one physical Drive file in EVERY resolved destination.
 *
 * This intentionally duplicates the file physically because the school
 * wants each class folder to contain its own file.
 *
 * The returned primary file is the first target and its URL is used by
 * the single shared SUBMISSIONS row.
 */
function createFilesInUploadTargets_(
  route,
  bytes,
  mimeType,
  fileName
) {
  var targets =
    getUploadRouteTargets_(
      route
    );

  if (!targets.length) {
    throw new Error(
      "Tidak ada folder tujuan upload."
    );
  }

  var created = [];

  try {
    targets.forEach(
      function(target) {
        var folder =
          DriveApp.getFolderById(
            target.folderId
          );

        // New Blob per destination avoids any risk of reusing a consumed Blob.
        var blob =
          Utilities.newBlob(
            bytes,
            mimeType,
            fileName
          );

        var file =
          folder.createFile(
            blob
          );

        created.push({
          grade:
            target.grade,
          routeId:
            target.routeId,
          folderId:
            target.folderId,
          folderName:
            target.folderName ||
            folder.getName(),
          fileId:
            file.getId(),
          fileUrl:
            file.getUrl(),
          file:
            file
        });
      }
    );

    return {
      primary:
        created[0],
      created:
        created
    };

  } catch (err) {
    // Atomic-ish behavior:
    // if target #2 fails, trash target #1 too.
    created.forEach(
      function(item) {
        try {
          item.file.setTrashed(
            true
          );
        } catch (ignoreCleanup) {}
      }
    );

    throw err;
  }
}


function trashCreatedUploadFiles_(
  uploadResult
) {
  if (
    !uploadResult ||
    !uploadResult.created
  ) {
    return;
  }

  uploadResult.created.forEach(
    function(item) {
      try {
        item.file.setTrashed(
          true
        );
      } catch (ignoreCleanup) {}
    }
  );
}


function summarizeCreatedUploadTargets_(
  uploadResult
) {
  if (
    !uploadResult ||
    !uploadResult.created
  ) {
    return "";
  }

  return uploadResult.created
    .map(function(item) {
      return (
        item.grade +
        " -> " +
        item.folderName
      );
    })
    .join(" | ");
}


function joinCreatedUploadField_(
  uploadResult,
  fieldName
) {
  if (
    !uploadResult ||
    !uploadResult.created
  ) {
    return "";
  }

  return uploadResult.created
    .map(function(item) {
      return cleanString_(
        item[fieldName]
      );
    })
    .filter(Boolean)
    .join(" | ");
}


function testUploadRoute(grade, subject, type) {
  var route =
    resolveUploadRoute(
      grade,
      subject,
      type
    );

  if (!route.success) {
    return route;
  }

  if (
    route.uploadMode === "LINK"
  ) {
    route.writeAccess = null;
    route.message =
      "Route valid. Upload_Mode = LINK, jadi pengujian tulis Drive tidak diperlukan.";
    return route;
  }

  var targets =
    getUploadRouteTargets_(
      route
    );

  var testFiles = [];
  var cleanupWarnings = [];

  try {
    for (
      var i = 0;
      i < targets.length;
      i++
    ) {
      var target =
        targets[i];

      var folder =
        DriveApp.getFolderById(
          target.folderId
        );

      var testFile =
        folder.createFile(
          "neo_ilma_route_test_" +
            new Date().getTime() +
            ".txt",
          "NEO ILMA route write test"
        );

      testFiles.push({
        grade:
          target.grade,
        file:
          testFile
      });
    }

    testFiles.forEach(
      function(item) {
        try {
          item.file.setTrashed(
            true
          );
        } catch (cleanupErr) {
          cleanupWarnings.push(
            item.grade
          );
        }
      }
    );

    route.writeAccess = true;
    route.message =
      "ROUTE OK + WRITE ACCESS OK untuk " +
      targets.length +
      " folder: " +
      targets
        .map(function(target) {
          return target.grade;
        })
        .join(", ") +
      (
        cleanupWarnings.length
          ? (
              ". Warning cleanup test file: " +
              cleanupWarnings.join(", ")
            )
          : ""
      );

    return route;

  } catch (err) {
    // Clean up any test files that were already made.
    testFiles.forEach(
      function(item) {
        try {
          item.file.setTrashed(
            true
          );
        } catch (ignoreCleanup) {}
      }
    );

    route.success = false;
    route.writeAccess = false;
    route.code =
      "FOLDER_WRITE_FAILED";
    route.message =
      "Salah satu folder tujuan tidak dapat ditulis: " +
      (
        err &&
        err.message
          ? err.message
          : String(err)
      );

    return route;
  }
}


/**
 * Convenience function for Apps Script Editor.
 *
 * Edit ONLY the 3 values below, then click Run.
 * This performs resolver-only testing and does NOT create a file.
 */
/**
 * X-RAY TRACE for TYPE_ROUTING.
 *
 * Run this BEFORE changing any more database values.
 * It prints:
 * - Spreadsheet ID + name actually opened by CONFIG
 * - TYPE_ROUTING sheet identity
 * - raw headers
 * - normalized headers
 * - every non-empty row
 * - whether each row is Active
 * - exact comparison against "Worksheets PDF"
 */
function debugInspectTypeRouting() {
  setupPortalSheets();

  var ss = getSpreadsheet_();
  var sheet = ss.getSheetByName(CONFIG.TYPE_ROUTING_SHEET);

  Logger.log("========================================");
  Logger.log("NEO ILMA TYPE_ROUTING X-RAY TRACE");
  Logger.log("========================================");
  Logger.log("Spreadsheet Name : " + ss.getName());
  Logger.log("Spreadsheet ID   : " + ss.getId());
  Logger.log("Configured ID    : " + CONFIG.SPREADSHEET_ID);
  Logger.log("Sheet expected   : " + CONFIG.TYPE_ROUTING_SHEET);
  Logger.log("Sheet found?     : " + (!!sheet));

  if (!sheet) {
    Logger.log("STOP: TYPE_ROUTING sheet tidak ditemukan.");
    return {
      success: false,
      code: "TYPE_ROUTING_SHEET_NOT_FOUND",
      spreadsheetName: ss.getName(),
      spreadsheetId: ss.getId(),
      configuredSpreadsheetId: CONFIG.SPREADSHEET_ID
    };
  }

  Logger.log("Sheet actual name: " + sheet.getName());
  Logger.log("Last row         : " + sheet.getLastRow());
  Logger.log("Last column      : " + sheet.getLastColumn());

  if (sheet.getLastRow() < 1 || sheet.getLastColumn() < 1) {
    Logger.log("STOP: Sheet kosong.");
    return {
      success: false,
      code: "TYPE_ROUTING_EMPTY"
    };
  }

  var data = sheet.getDataRange().getValues();
  var rawHeaders = data[0].map(function(v) { return cleanString_(v); });
  var normalizedHeaders = rawHeaders.map(normalizeHeader_);

  Logger.log("Raw headers       : " + JSON.stringify(rawHeaders));
  Logger.log("Normalized headers: " + JSON.stringify(normalizedHeaders));

  var target = "Worksheets PDF";
  var targetNormalized = normalizeComparable_(target);

  Logger.log("----------------------------------------");
  Logger.log("TARGET TYPE        : [" + target + "]");
  Logger.log("TARGET NORMALIZED  : [" + targetNormalized + "]");
  Logger.log("----------------------------------------");

  var inspectedRows = [];

  for (var i = 1; i < data.length; i++) {
    var rawRow = data[i];

    var hasAnyValue = rawRow.some(function(v) {
      return cleanString_(v) !== "";
    });

    if (!hasAnyValue) continue;

    var obj = rowToObject_(rawRow, normalizedHeaders);

    var typeRaw = cleanString_(obj.type);
    var typeNormalized = normalizeComparable_(typeRaw);
    var activeRaw = obj.active;
    var activeResult = isRoutingActive_(activeRaw);
    var typeMatches = typeNormalized === targetNormalized;

    var rowTrace = {
      sheetRow: i + 1,
      rawRow: rawRow.map(function(v) { return cleanString_(v); }),
      parsed: obj,
      typeRaw: typeRaw,
      typeNormalized: typeNormalized,
      activeRaw: activeRaw,
      activeRecognized: activeResult,
      typeMatchesTarget: typeMatches,
      wouldResolverUseThisRow: activeResult && typeMatches
    };

    inspectedRows.push(rowTrace);

    Logger.log(
      "ROW " + (i + 1) +
      " | Type=[" + typeRaw + "]" +
      " | normalized=[" + typeNormalized + "]" +
      " | Active=[" + activeRaw + "]" +
      " | active?=" + activeResult +
      " | typeMatch?=" + typeMatches +
      " | USE?=" + (activeResult && typeMatches)
    );
  }

  var usableRows = inspectedRows.filter(function(row) {
    return row.wouldResolverUseThisRow;
  });

  Logger.log("----------------------------------------");
  Logger.log("Total non-empty rows : " + inspectedRows.length);
  Logger.log("Usable target rows   : " + usableRows.length);
  Logger.log("========================================");

  if (usableRows.length === 0) {
    Logger.log("DIAGNOSIS: Resolver benar-benar tidak melihat active row yang match.");
    Logger.log("Kirim log ini ke ChatGPT; jangan ubah database dulu.");
  } else if (usableRows.length === 1) {
    Logger.log("DIAGNOSIS: TYPE_ROUTING sebenarnya valid.");
    Logger.log("Kalau resolver tetap gagal, kita trace fungsi resolver berikutnya.");
  } else {
    Logger.log("DIAGNOSIS: Ada duplicate active TYPE_ROUTING.");
  }

  return {
    success: true,
    spreadsheetName: ss.getName(),
    spreadsheetId: ss.getId(),
    configuredSpreadsheetId: CONFIG.SPREADSHEET_ID,
    sheetName: sheet.getName(),
    rawHeaders: rawHeaders,
    normalizedHeaders: normalizedHeaders,
    target: target,
    targetNormalized: targetNormalized,
    rows: inspectedRows,
    usableTargetRows: usableRows.length
  };
}


function debugResolveUploadRoute() {
  var TEST_GRADE = "1 Inter";
  var TEST_SUBJECT = "MATH";
  var TEST_TYPE = "Worksheets PDF";

  var result = resolveUploadRoute(
    TEST_GRADE,
    TEST_SUBJECT,
    TEST_TYPE
  );

  Logger.log(JSON.stringify(result, null, 2));
  return result;
}


/**
 * Convenience function for Apps Script Editor.
 *
 * Edit ONLY the 3 values below, then click Run.
 * WARNING: this creates a tiny temporary text file to prove write access,
 * then immediately attempts to move it to Trash.
 */
function debugTestUploadRouteWrite() {
  var TEST_GRADE = "1 Inter";
  var TEST_SUBJECT = "MATH";
  var TEST_TYPE = "Worksheets PDF";

  var result = testUploadRoute(
    TEST_GRADE,
    TEST_SUBJECT,
    TEST_TYPE
  );

  Logger.log(JSON.stringify(result, null, 2));
  return result;
}


/**
 * Reads a sheet using normalized headers, preserving header-based behavior.
 */
function readSheetObjects_(sheetName) {
  var sheet = getSpreadsheet_().getSheetByName(sheetName);

  if (!sheet) {
    throw new Error("Sheet tidak ditemukan: " + sheetName);
  }

  var data = sheet.getDataRange().getValues();
  if (!data || data.length < 2) return [];

  var headers = data[0].map(normalizeHeader_);
  var rows = [];

  for (var i = 1; i < data.length; i++) {
    var obj = rowToObject_(data[i], headers);

    // Ignore completely empty rows.
    var hasValue = false;
    for (var key in obj) {
      if (
        Object.prototype.hasOwnProperty.call(obj, key) &&
        cleanString_(obj[key]) !== ""
      ) {
        hasValue = true;
        break;
      }
    }

    if (hasValue) rows.push(obj);
  }

  return rows;
}


/**
 * Routing rows must be explicitly active.
 * Accepts Google Sheets TRUE booleans as well as common text equivalents.
 */
function isRoutingActive_(value) {
  if (value === true) return true;
  if (value === false || value === null || value === undefined) return false;

  var text = normalizeComparable_(value);

  return (
    text === "true" ||
    text === "1" ||
    text === "yes" ||
    text === "y" ||
    text === "active" ||
    text === "aktif"
  );
}


function routeError_(code, message, extra) {
  var result = {
    success: false,
    code: code,
    message: message
  };

  extra = extra || {};

  Object.keys(extra).forEach(function(key) {
    result[key] = extra[key];
  });

  return result;
}



// ============================================================
// LEGACY DISCOVERY MODE
// For old archives that do not follow current FOLDER_ROUTING.
// ============================================================

/**
 * DISCOVERY MODE
 *
 * Use this for old curriculum folders whose hierarchy is inconsistent.
 *
 * The scanner NEVER silently discards an unknown file.
 * Every Drive file under the root is put into preview unless the File_ID
 * was already encountered in the same recursive walk.
 *
 * It tries to infer:
 * - Grade      from ancestor folder names or DEFAULT_GRADE
 * - Subject    from ancestor folder names / safe aliases
 * - Task_Name  from file name
 * - Type       from storage hints + MIME + active TYPE_ROUTING
 * - Link       from Drive
 * - Uploader   from owner metadata
 *
 * Anything uncertain remains in preview with REVIEW_* status.
 */
function previewLegacyDiscoveryImport() {
  setupPortalSheets();

  var rootRef =
    cleanString_(CONFIG.LEGACY_DISCOVERY_ROOT_FOLDER);

  if (!rootRef) {
    throw new Error(
      "CONFIG.LEGACY_DISCOVERY_ROOT_FOLDER masih kosong. " +
      "Paste URL atau Folder ID arsip lama terlebih dahulu."
    );
  }

  var discoveryAcademicYear =
    normalizeAcademicYear_(
      cleanString_(
        CONFIG.LEGACY_DISCOVERY_ACADEMIC_YEAR
      )
    );

  if (
    !isValidAcademicYear_(
      discoveryAcademicYear
    )
  ) {
    throw new Error(
      'LEGACY_DISCOVERY_ACADEMIC_YEAR tidak valid: "' +
      cleanString_(
        CONFIG.LEGACY_DISCOVERY_ACADEMIC_YEAR
      ) +
      '". Gunakan format YYYY-YYYY.'
    );
  }

  var rootId = extractDriveFolderId_(rootRef);
  var rootFolder;

  try {
    rootFolder = DriveApp.getFolderById(rootId);
  } catch (err) {
    throw new Error(
      "Root folder Discovery Mode tidak dapat dibuka. " +
      "Pastikan ID benar dan akun Apps Script memiliki akses. " +
      (err && err.message ? err.message : String(err))
    );
  }

  var defaultGrade =
    formatGradeValue_(
      cleanString_(CONFIG.LEGACY_DISCOVERY_DEFAULT_GRADE)
    );

  if (
    cleanString_(CONFIG.LEGACY_DISCOVERY_DEFAULT_GRADE) &&
    !defaultGrade
  ) {
    throw new Error(
      'LEGACY_DISCOVERY_DEFAULT_GRADE "' +
      CONFIG.LEGACY_DISCOVERY_DEFAULT_GRADE +
      '" tidak valid.'
    );
  }

  var context = {
    rows: [],
    seenFileIds: {},
    fileCount: 0,
    maxFiles:
      Number(CONFIG.LEGACY_IMPORT_MAX_FILES) || 3000,
    maxDepth:
      Number(CONFIG.LEGACY_IMPORT_MAX_DEPTH) || 15,
    defaultGrade: defaultGrade,
    academicYear: discoveryAcademicYear,
    typeIndex: buildLegacyTypeInferenceIndex_()
  };

  walkLegacyDiscoveryFolder_(
    rootFolder,
    [rootFolder.getName()],
    0,
    context
  );

  var masterIndex =
    buildLegacyMasterDuplicateIndex_();

  classifyLegacyDiscoveryRows_(
    context.rows,
    masterIndex
  );

  writeLegacyFilePreview_(context.rows);

  var summary =
    summarizeLegacyFileImport_(context.rows);

  summary.mode = "DISCOVERY";
  summary.rootFolder = rootFolder.getName();
  summary.message =
    "Discovery scan selesai. Semua file ditemukan dimasukkan ke preview; " +
    "yang belum pasti ditandai REVIEW, bukan dibuang.";

  Logger.log(JSON.stringify(summary, null, 2));
  return summary;
}


function walkLegacyDiscoveryFolder_(
  folder,
  pathParts,
  depth,
  context
) {
  if (depth > context.maxDepth) {
    throw new Error(
      "Discovery scan melebihi LEGACY_IMPORT_MAX_DEPTH = " +
      context.maxDepth +
      ". Folder terakhir: " +
      pathParts.join(" / ")
    );
  }

  var files = folder.getFiles();

  while (files.hasNext()) {
    if (context.fileCount >= context.maxFiles) {
      throw new Error(
        "Discovery scan mencapai batas " +
        context.maxFiles +
        " file. Naikkan CONFIG.LEGACY_IMPORT_MAX_FILES bila perlu."
      );
    }

    var file = files.next();
    context.fileCount++;

    var fileId = cleanString_(file.getId());

    if (fileId && context.seenFileIds[fileId]) {
      continue;
    }

    if (fileId) {
      context.seenFileIds[fileId] = true;
    }

    context.rows.push(
      buildLegacyDiscoveryFileRow_(
        file,
        pathParts,
        context
      )
    );
  }

  var children = folder.getFolders();

  while (children.hasNext()) {
    var child = children.next();

    walkLegacyDiscoveryFolder_(
      child,
      pathParts.concat([child.getName()]),
      depth + 1,
      context
    );
  }
}


function buildLegacyDiscoveryFileRow_(
  file,
  folderPathParts,
  context
) {
  var fileName = cleanString_(file.getName());
  var mimeType = "";

  try {
    mimeType = cleanString_(file.getMimeType());
  } catch (ignoreMime) {}

  var gradeResult =
    detectDiscoveryGradeFromPath_(
      folderPathParts,
      context.defaultGrade
    );

  var subjectResult =
    detectDiscoverySubjectFromPath_(
      folderPathParts
    );

  var storageResult =
    detectDiscoveryStorageCategory_(
      folderPathParts,
      fileName,
      mimeType
    );

  var suggestedType = "";
  var storageCategory =
    storageResult.storageCategory;

  if (storageCategory) {
    suggestedType = inferLegacyType_(
      storageCategory,
      mimeType,
      fileName,
      context.typeIndex
    );
  }

  // If the old structure gives no storage clue, try MIME across all
  // active FILE categories. We accept it only when exactly one Type wins.
  if (!suggestedType) {
    var across =
      inferLegacyTypeAcrossCategories_(
        mimeType,
        fileName,
        context.typeIndex
      );

    if (across.type) {
      suggestedType = across.type;

      if (!storageCategory) {
        storageCategory =
          across.storageCategory;
      }
    }
  }

  var uploaderInfo =
    getLegacyFileUploaderInfo_(file);

  var detectionBits = [];

  if (gradeResult.info) {
    detectionBits.push(
      "Grade=" + gradeResult.info
    );
  }

  if (subjectResult.info) {
    detectionBits.push(
      "Subject=" + subjectResult.info
    );
  }

  if (storageResult.info) {
    detectionBits.push(
      "Storage=" + storageResult.info
    );
  }

  if (suggestedType) {
    detectionBits.push(
      "Type=MIME/TYPE_ROUTING"
    );
  }

  return {
    scanRow: 0,
    id: "",
    sourceMode: "DISCOVERY",
    grade: gradeResult.grade,
    academicYear:
      normalizeAcademicYear_(
        context.academicYear
      ),
    subject: subjectResult.subject,
    chapter: "",
    topic: "",
    taskName:
      legacyTaskNameFromFileName_(fileName),
    type: suggestedType,
    link: cleanString_(file.getUrl()),
    uploader: uploaderInfo.uploader,
    storageCategory: storageCategory,
    routeId: "",
    routeFolderId: "",
    fileId: cleanString_(file.getId()),
    fileName: fileName,
    mimeType: mimeType,
    ownerEmail: uploaderInfo.email,
    relativePath:
      folderPathParts.concat([fileName]).join(" / "),
    detectionInfo: detectionBits.join(" | "),
    routeAmbiguous: false,
    status: "",
    notes: ""
  };
}


/**
 * Detect Grade from nearest ancestor folder.
 *
 * Accepted examples:
 * 1 INTER
 * 1Inter
 * Kelas 1 Inter
 * Class 7 AE
 * Grade 3 MQ
 *
 * Ambiguous names like "Kelas 1" are NOT guessed.
 */
function detectDiscoveryGradeFromPath_(
  pathParts,
  defaultGrade
) {
  for (
    var i = pathParts.length - 1;
    i >= 0;
    i--
  ) {
    var segment =
      cleanString_(pathParts[i]);

    var detected =
      normalizeDiscoveryGradeSegment_(
        segment
      );

    if (detected) {
      return {
        grade: detected,
        info:
          'path "' +
          segment +
          '"'
      };
    }

    // Old archive example: "7 AE-MQ".
    // Do NOT guess whether user wants shared Grade or duplicated rows.
    // Leave Grade blank and make the ambiguity explicit in Detection_Info.
    var combined =
      segment.match(
        /^(?:(?:kelas|class|grade)\s*)?(\d{1,2})\s*(AE|INTER)\s*[-–—\/]\s*(MQ)$/i
      );

    if (combined) {
      return {
        grade: "",
        info:
          'ambiguous combined folder "' +
          segment +
          '" -> isi preview, contoh: ' +
          combined[1] +
          " " +
          combined[2].toUpperCase() +
          ", " +
          combined[1] +
          " MQ"
      };
    }
  }

  if (defaultGrade) {
    return {
      grade: defaultGrade,
      info: "CONFIG default"
    };
  }

  return {
    grade: "",
    info: "not detected"
  };
}


function normalizeDiscoveryGradeSegment_(value) {
  var text = cleanString_(value)
    .replace(/_/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  var match = text.match(
    /^(?:(?:kelas|class|grade)\s*)?(\d{1,2})\s*(INTER|AE|MQ)$/i
  );

  if (!match) return "";

  var number =
    String(parseInt(match[1], 10));

  var program =
    match[2].toUpperCase();

  if (program === "INTER") {
    return number + " Inter";
  }

  return number + " " + program;
}


/**
 * Detect Subject from nearest ancestor folder.
 * Exact canonical names win; safe aliases are supported by
 * normalizeSubjectFolderName_().
 */
function detectDiscoverySubjectFromPath_(
  pathParts
) {
  for (var i = pathParts.length - 1; i >= 0; i--) {
    var detected =
      normalizeSubjectFolderName_(
        pathParts[i]
      );

    if (detected) {
      return {
        subject: detected,
        info:
          'path "' +
          pathParts[i] +
          '"'
      };
    }
  }

  // Second pass: old folders sometimes contain decorations such as:
  // "01 - Math", "Worksheet Math", "Materi Fiqih".
  // Use conservative token matching; very short aliases are excluded.
  var canonical =
    getCanonicalSubjectsForScanner_();

  for (var p = pathParts.length - 1; p >= 0; p--) {
    var segment =
      normalizeScannerName_(pathParts[p]);

    var embedded =
      detectEmbeddedCanonicalSubject_(
        segment,
        canonical
      );

    if (embedded) {
      return {
        subject: embedded,
        info:
          'embedded path "' +
          pathParts[p] +
          '"'
      };
    }
  }

  return {
    subject: "",
    info: "not detected"
  };
}


function detectEmbeddedCanonicalSubject_(
  normalizedSegment,
  canonicalSubjects
) {
  if (!normalizedSegment) return "";

  var aliases = [
    ["matematika", "math"],
    ["mathematics", "math"],
    ["math", "math"],
    ["bahasa inggris", "english"],
    ["english", "english"],
    ["bahasa indonesia", "bahasa indonesia"],
    ["fiqih", "fiqh"],
    ["fiqh", "fiqh"],
    ["bahasa arab", "arabic"],
    ["arabic", "arabic"],
    ["sejarah kebudayaan islam", "ski"],
    ["akidah akhlak", "akidah akhlak"],
    ["aqidah akhlak", "akidah akhlak"],
    ["al quran", "al qur'an"],
    ["al qur'an", "al qur'an"],
    ["tematik mipa", "tematik mipa"],
    ["tematik", "tematik"],
    ["science", "science"],
    ["sains", "science"],
    ["ipa", "ipa"],
    ["pjok", "pe"]
  ];

  // longest alias first to avoid "tematik" beating "tematik mipa"
  aliases.sort(function(a, b) {
    return b[0].length - a[0].length;
  });

  for (var a = 0; a < aliases.length; a++) {
    var alias = aliases[a][0];
    var preferred = aliases[a][1];

    if (
      !containsDiscoveryToken_(
        normalizedSegment,
        alias
      )
    ) {
      continue;
    }

    for (var c = 0; c < canonicalSubjects.length; c++) {
      if (
        normalizeScannerName_(
          canonicalSubjects[c]
        ) === preferred
      ) {
        return canonicalSubjects[c];
      }
    }
  }

  return "";
}


function containsDiscoveryToken_(
  haystack,
  needle
) {
  var h =
    " " +
    cleanString_(haystack)
      .replace(/\s+/g, " ")
      .trim() +
    " ";

  var n =
    " " +
    cleanString_(needle)
      .replace(/\s+/g, " ")
      .trim() +
    " ";

  return h.indexOf(n) !== -1;
}


/**
 * Storage detection priority:
 * 1. exact known storage folder in ancestor path
 * 2. worksheet/material keywords in path + filename
 * 3. obvious presentation MIME -> BAHAN_AJAR
 *
 * Unknown PDFs are NOT blindly labelled worksheet.
 */
function detectDiscoveryStorageCategory_(
  pathParts,
  fileName,
  mimeType
) {
  for (var i = pathParts.length - 1; i >= 0; i--) {
    var exact =
      normalizeStorageFolderName_(
        pathParts[i]
      );

    if (exact) {
      return {
        storageCategory: exact,
        info:
          'exact path "' +
          pathParts[i] +
          '"'
      };
    }
  }

  var combined =
    normalizeScannerName_(
      pathParts.join(" ") +
      " " +
      fileName
    );

  var worksheetKeywords = [
    "worksheet",
    "worksheets",
    "lembar kerja",
    "lkpd",
    "latihan",
    "exercise",
    "exercises",
    "practice",
    "soal",
    "tugas"
  ];

  for (var w = 0; w < worksheetKeywords.length; w++) {
    if (
      containsDiscoveryToken_(
        combined,
        worksheetKeywords[w]
      )
    ) {
      return {
        storageCategory: "WORKSHEET",
        info:
          'keyword "' +
          worksheetKeywords[w] +
          '"'
      };
    }
  }

  var materialKeywords = [
    "bahan ajar",
    "materi ajar",
    "materi",
    "module",
    "modul",
    "power point",
    "powerpoint",
    "presentation",
    "slide",
    "slides"
  ];

  for (var m = 0; m < materialKeywords.length; m++) {
    if (
      containsDiscoveryToken_(
        combined,
        materialKeywords[m]
      )
    ) {
      return {
        storageCategory: "BAHAN_AJAR",
        info:
          'keyword "' +
          materialKeywords[m] +
          '"'
      };
    }
  }

  var kind =
    detectLegacyFileKind_(
      mimeType,
      fileName
    );

  if (kind === "POWERPOINT") {
    return {
      storageCategory: "BAHAN_AJAR",
      info: "presentation MIME"
    };
  }

  return {
    storageCategory: "",
    info: "not detected"
  };
}


/**
 * Try Type inference across ALL active FILE storage categories.
 * A result is accepted only when exactly one unique Type is suggested.
 */
function inferLegacyTypeAcrossCategories_(
  mimeType,
  fileName,
  typeIndex
) {
  var categories =
    Object.keys(typeIndex || {});

  var matches = [];

  categories.forEach(function(category) {
    var type =
      inferLegacyType_(
        category,
        mimeType,
        fileName,
        typeIndex
      );

    if (!type) return;

    matches.push({
      type: type,
      storageCategory: category
    });
  });

  var unique = {};
  var deduped = [];

  matches.forEach(function(item) {
    var key =
      normalizeComparable_(item.type);

    if (unique[key]) return;

    unique[key] = true;
    deduped.push(item);
  });

  if (deduped.length === 1) {
    return deduped[0];
  }

  return {
    type: "",
    storageCategory: ""
  };
}


function classifyLegacyDiscoveryRows_(
  rows,
  masterIndex
) {
  rows.forEach(function(row, index) {
    row.scanRow = index + 1;

    var obj = {
      fileid: row.fileId,
      link: row.link,
      sourcemode: "DISCOVERY",
      routeid: "",
      grade: row.grade,
      academicyear: row.academicYear,
      subject: row.subject,
      taskname: row.taskName,
      type: row.type,
      uploader: row.uploader,
      storagecategory:
        row.storageCategory
    };

    var result =
      validateLegacyPreviewRow_(
        obj,
        masterIndex
      );

    row.status = result.status;
    row.notes = result.notes;
  });
}


/**
 * Convenience diagnostics for old-folder Discovery Mode.
 */

/**
 * Safe scanner Academic Year smoke test.
 * Does not scan Drive and does not write Master.
 */
function testLegacyScannerAcademicYear() {
  var routed =
    normalizeAcademicYear_(
      CONFIG.LEGACY_ROUTED_ACADEMIC_YEAR
    );

  var discovery =
    normalizeAcademicYear_(
      CONFIG.LEGACY_DISCOVERY_ACADEMIC_YEAR
    );

  var result = {
    success:
      isValidAcademicYear_(routed) &&
      isValidAcademicYear_(discovery),
    routedAcademicYear:
      routed,
    routedIsValid:
      isValidAcademicYear_(routed),
    discoveryAcademicYear:
      discovery,
    discoveryIsValid:
      isValidAcademicYear_(discovery),
    expectedMasterHeader:
      "Academic_Year"
  };

  Logger.log(
    JSON.stringify(
      result,
      null,
      2
    )
  );

  return result;
}


function debugLegacyDiscoveryWarnings() {
  return debugLegacyFileImportWarnings();
}


// ============================================================
// LEGACY FILE MIGRATION SCANNER
// ============================================================

/**
 * SAFE MIGRATION WORKFLOW
 *
 * 1. Set:
 *    CONFIG.LEGACY_IMPORT_ROOT_FOLDER
 *    to ONE class folder URL/ID.
 *
 * 2. Run:
 *    previewLegacyClassFileImport()
 *
 * 3. Review:
 *    LEGACY_FILE_IMPORT_PREVIEW
 *
 * 4. If you manually edit Type / Uploader / Chapter / Topic:
 *    run refreshLegacyFileImportStatuses()
 *
 * 5. Run:
 *    applyReadyLegacyFileImport()
 *
 * Only READY rows are imported.
 * Chapter and Topic are intentionally allowed to remain blank.
 */


/**
 * Scan all files recursively under ONE class folder.
 *
 * Mapping rule:
 * - Folder IDs in active FOLDER_ROUTING are the source of truth.
 * - Once scanner enters a routed folder, that Grade/Subject/Storage
 *   mapping is inherited by all descendant folders/files until a more
 *   specific routed folder is encountered.
 *
 * This means files may live inside chapter/topic subfolders and still
 * inherit the correct route.
 */
function previewLegacyClassFileImport() {
  setupPortalSheets();

  var rootRef = cleanString_(CONFIG.LEGACY_IMPORT_ROOT_FOLDER);

  if (!rootRef) {
    throw new Error(
      "CONFIG.LEGACY_IMPORT_ROOT_FOLDER masih kosong. " +
      "Paste URL atau Folder ID kelas terlebih dahulu."
    );
  }

  var routedAcademicYear =
    normalizeAcademicYear_(
      cleanString_(
        CONFIG.LEGACY_ROUTED_ACADEMIC_YEAR
      ) ||
      CONFIG.CURRENT_ACADEMIC_YEAR
    );

  if (
    !isValidAcademicYear_(
      routedAcademicYear
    )
  ) {
    throw new Error(
      'LEGACY_ROUTED_ACADEMIC_YEAR tidak valid: "' +
      cleanString_(
        CONFIG.LEGACY_ROUTED_ACADEMIC_YEAR
      ) +
      '". Gunakan format YYYY-YYYY.'
    );
  }

  var rootId = extractDriveFolderId_(rootRef);
  var rootFolder;

  try {
    rootFolder = DriveApp.getFolderById(rootId);
  } catch (err) {
    throw new Error(
      "Folder kelas tidak dapat dibuka. Pastikan Folder ID benar " +
      "dan akun Apps Script memiliki akses. " +
      (err && err.message ? err.message : String(err))
    );
  }

  var routeIndex = buildLegacyFolderRouteIndex_();
  var typeIndex = buildLegacyTypeInferenceIndex_();
  var masterIndex = buildLegacyMasterDuplicateIndex_();

  var context = {
    routeIndex: routeIndex,
    typeIndex: typeIndex,
    masterIndex: masterIndex,
    rows: [],
    seenFileIds: {},
    fileCount: 0,
    maxFiles: Number(CONFIG.LEGACY_IMPORT_MAX_FILES) || 3000,
    maxDepth: Number(CONFIG.LEGACY_IMPORT_MAX_DEPTH) || 15,
    academicYear: routedAcademicYear
  };

  walkLegacyImportFolder_(
    rootFolder,
    null,
    false,
    [rootFolder.getName()],
    0,
    context
  );

  classifyLegacyImportRows_(context.rows, masterIndex);
  writeLegacyFilePreview_(context.rows);

  var summary = summarizeLegacyFileImport_(context.rows);
  Logger.log(JSON.stringify(summary, null, 2));
  return summary;
}


/**
 * Active Folder_ID -> route map.
 * Multiple active routes on the same Folder_ID are preserved so the
 * scanner can warn instead of guessing.
 */
function buildLegacyFolderRouteIndex_() {
  var rows = readSheetObjects_(CONFIG.FOLDER_ROUTING_SHEET);
  var index = {};

  rows.forEach(function(row) {
    if (!isRoutingActive_(row.active)) return;

    var folderId = cleanString_(row.folderid);
    if (!folderId) return;

    if (!index[folderId]) index[folderId] = [];

    index[folderId].push({
      routeId: cleanString_(row.routeid),
      grade: formatGradeValue_(cleanString_(row.grade)),
      subject: cleanString_(row.subject),
      storageCategory: cleanString_(row.storagecategory).toUpperCase(),
      folderId: folderId
    });
  });

  return index;
}


/**
 * Active FILE Type routes grouped by Storage_Category.
 * Used only for a conservative Type suggestion.
 */
function buildLegacyTypeInferenceIndex_() {
  var rows = readSheetObjects_(CONFIG.TYPE_ROUTING_SHEET);
  var index = {};

  rows.forEach(function(row) {
    if (!isRoutingActive_(row.active)) return;

    var mode = cleanString_(row.uploadmode).toUpperCase();
    if (mode !== "FILE") return;

    var category = cleanString_(row.storagecategory).toUpperCase();
    var type = cleanString_(row.type);

    if (!category || !type) return;

    if (!index[category]) index[category] = [];
    index[category].push(type);
  });

  return index;
}


/**
 * Build duplicate index from MASTER.
 * File ID is preferred when it can be extracted from a Drive URL.
 * Normalized link is the fallback.
 */
function buildLegacyMasterDuplicateIndex_() {
  var byFileId = {};
  var byLink = {};
  var byAcademicYearGradeFileId = {};
  var byAcademicYearGradeLink = {};

  readMasterResources_().forEach(function(resource) {
    var link =
      cleanString_(resource.link);

    var fileId =
      extractGoogleDriveItemIdFromUrl_(
        link
      );

    var normalizedLink =
      normalizeResourceLink_(
        link
      );

    var academicYear =
      normalizeAcademicYear_(
        resource.academicYear
      );

    var grades =
      parseLegacyPreviewGrades_(
        cleanString_(resource.grade)
      );

    if (fileId) {
      byFileId[fileId] =
        resource.id || true;
    }

    if (normalizedLink) {
      byLink[normalizedLink] =
        resource.id || true;
    }

    if (!academicYear) return;

    grades.forEach(function(grade) {
      if (fileId) {
        byAcademicYearGradeFileId[
          buildLegacyAcademicYearGradeDuplicateKey_(
            academicYear,
            grade,
            fileId
          )
        ] = resource.id || true;
      }

      if (normalizedLink) {
        byAcademicYearGradeLink[
          buildLegacyAcademicYearGradeDuplicateKey_(
            academicYear,
            grade,
            normalizedLink
          )
        ] = resource.id || true;
      }
    });
  });

  return {
    byFileId: byFileId,
    byLink: byLink,
    byAcademicYearGradeFileId:
      byAcademicYearGradeFileId,
    byAcademicYearGradeLink:
      byAcademicYearGradeLink
  };
}


/**
 * Recursive folder walk.
 *
 * routeAmbiguous means the current inherited route cannot safely be used.
 * A child folder with one exact FOLDER_ROUTING match overrides that state.
 */
function walkLegacyImportFolder_(
  folder,
  inheritedRoute,
  routeAmbiguous,
  pathParts,
  depth,
  context
) {
  if (depth > context.maxDepth) {
    throw new Error(
      "Scan dihentikan karena melebihi LEGACY_IMPORT_MAX_DEPTH = " +
      context.maxDepth +
      ". Folder terakhir: " +
      pathParts.join(" / ")
    );
  }

  var folderId = folder.getId();
  var routeMatches = context.routeIndex[folderId] || [];
  var currentRoute = inheritedRoute;
  var currentAmbiguous = routeAmbiguous;

  if (routeMatches.length === 1) {
    currentRoute = routeMatches[0];
    currentAmbiguous = false;
  } else if (routeMatches.length > 1) {
    currentRoute = null;
    currentAmbiguous = true;
  }

  var files = folder.getFiles();

  while (files.hasNext()) {
    if (context.fileCount >= context.maxFiles) {
      throw new Error(
        "Scan dihentikan karena mencapai batas " +
        context.maxFiles +
        " file. Naikkan CONFIG.LEGACY_IMPORT_MAX_FILES jika memang diperlukan."
      );
    }

    var file = files.next();
    context.fileCount++;

    var fileId = cleanString_(file.getId());

    if (fileId && context.seenFileIds[fileId]) {
      continue;
    }

    if (fileId) {
      context.seenFileIds[fileId] = true;
    }

    context.rows.push(
      buildLegacyFileRow_(
        file,
        currentRoute,
        currentAmbiguous,
        pathParts.concat([file.getName()]),
        context.typeIndex,
        context.academicYear
      )
    );
  }

  var children = folder.getFolders();

  while (children.hasNext()) {
    var child = children.next();

    walkLegacyImportFolder_(
      child,
      currentRoute,
      currentAmbiguous,
      pathParts.concat([child.getName()]),
      depth + 1,
      context
    );
  }
}


function buildLegacyFileRow_(
  file,
  route,
  routeAmbiguous,
  pathParts,
  typeIndex,
  academicYear
) {
  var fileName = cleanString_(file.getName());
  var mimeType = "";

  try {
    mimeType = cleanString_(file.getMimeType());
  } catch (ignoreMime) {}

  var uploaderInfo = getLegacyFileUploaderInfo_(file);

  var suggestedType = "";

  if (route && !routeAmbiguous) {
    suggestedType = inferLegacyType_(
      route.storageCategory,
      mimeType,
      fileName,
      typeIndex
    );
  }

  return {
    scanRow: 0,
    id: "",
    sourceMode: "ROUTED",
    grade: route && !routeAmbiguous ? route.grade : "",
    academicYear:
      normalizeAcademicYear_(
        academicYear
      ),
    subject: route && !routeAmbiguous ? route.subject : "",
    chapter: "",
    topic: "",
    taskName: legacyTaskNameFromFileName_(fileName),
    type: suggestedType,
    link: cleanString_(file.getUrl()),
    uploader: uploaderInfo.uploader,
    storageCategory:
      route && !routeAmbiguous ? route.storageCategory : "",
    routeId:
      route && !routeAmbiguous ? route.routeId : "",
    routeFolderId:
      route && !routeAmbiguous ? route.folderId : "",
    fileId: cleanString_(file.getId()),
    fileName: fileName,
    mimeType: mimeType,
    ownerEmail: uploaderInfo.email,
    relativePath: pathParts.join(" / "),
    detectionInfo:
      route && !routeAmbiguous
        ? "FOLDER_ROUTING: " + route.routeId
        : "",
    routeAmbiguous: !!routeAmbiguous,
    status: "",
    notes: ""
  };
}


/**
 * Conservative Type inference.
 *
 * It never invents a Type. It only selects an ACTIVE FILE Type already
 * present in TYPE_ROUTING and only when the match is uniquely convincing.
 */
function inferLegacyType_(
  storageCategory,
  mimeType,
  fileName,
  typeIndex
) {
  var category = cleanString_(storageCategory).toUpperCase();
  var candidates = (typeIndex[category] || []).slice();

  if (!candidates.length) return "";

  var fileKind = detectLegacyFileKind_(mimeType, fileName);

  var keywordsByKind = {
    PDF: ["pdf"],
    WORD: ["word", "doc", "document"],
    POWERPOINT: ["powerpoint", "power point", "ppt", "slide"],
    IMAGE: ["image", "gambar", "foto", "photo"],
    SPREADSHEET: ["excel", "spreadsheet", "sheet", "xlsx", "xls"]
  };

  var keywords = keywordsByKind[fileKind] || [];

  if (!keywords.length) return "";

  var scored = candidates
    .map(function(type) {
      var key = normalizeScannerName_(type);
      var score = 0;

      keywords.forEach(function(keyword) {
        if (key.indexOf(keyword) !== -1) score++;
      });

      return {
        type: type,
        score: score
      };
    })
    .filter(function(item) {
      return item.score > 0;
    })
    .sort(function(a, b) {
      if (a.score !== b.score) return b.score - a.score;
      return a.type.localeCompare(b.type);
    });

  if (!scored.length) return "";

  if (
    scored.length === 1 ||
    scored[0].score > scored[1].score
  ) {
    return scored[0].type;
  }

  return "";
}


function detectLegacyFileKind_(mimeType, fileName) {
  var mime = cleanString_(mimeType).toLowerCase();
  var name = cleanString_(fileName).toLowerCase();

  if (
    mime === "application/pdf" ||
    /\.pdf$/i.test(name)
  ) {
    return "PDF";
  }

  if (
    mime === "application/vnd.google-apps.presentation" ||
    mime.indexOf("presentation") !== -1 ||
    mime.indexOf("powerpoint") !== -1 ||
    /\.(ppt|pptx)$/i.test(name)
  ) {
    return "POWERPOINT";
  }

  if (
    mime === "application/vnd.google-apps.document" ||
    mime.indexOf("wordprocessingml") !== -1 ||
    mime.indexOf("msword") !== -1 ||
    /\.(doc|docx)$/i.test(name)
  ) {
    return "WORD";
  }

  if (
    mime === "application/vnd.google-apps.spreadsheet" ||
    mime.indexOf("spreadsheet") !== -1 ||
    mime.indexOf("excel") !== -1 ||
    /\.(xls|xlsx)$/i.test(name)
  ) {
    return "SPREADSHEET";
  }

  if (
    mime.indexOf("image/") === 0 ||
    /\.(png|jpg|jpeg|gif|webp|bmp)$/i.test(name)
  ) {
    return "IMAGE";
  }

  return "OTHER";
}


/**
 * Owner metadata is used as the best available migration hint.
 *
 * Important:
 * Drive owner is not guaranteed to equal the historical original uploader,
 * especially after copies/transfers/shared-drive moves.
 */
function getLegacyFileUploaderInfo_(file) {
  var email = "";
  var ownerName = "";

  try {
    var owner = file.getOwner();

    if (owner) {
      try {
        email = cleanString_(owner.getEmail());
      } catch (ignoreEmail) {}

      try {
        ownerName = cleanString_(owner.getName());
      } catch (ignoreName) {}
    }
  } catch (ignoreOwner) {}

  // IMPORTANT:
  // Uploader must be a CANONICAL value from LOOKUPS / teacher dropdown.
  // We do not write an arbitrary Drive display name into Master.
  var canonicalUploader =
    resolveCanonicalLegacyUploader_(
      email,
      ownerName,
      ""
    );

  return {
    uploader: canonicalUploader,
    email: email,
    ownerName: ownerName
  };
}


function legacyDisplayNameFromEmail_(email) {
  var local = cleanString_(email).split("@")[0];

  if (!local) return "";

  local = local
    .replace(/[._-]+/g, " ")
    .replace(/\d+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!local) return "";

  return local
    .split(" ")
    .map(function(part) {
      if (!part) return "";
      return part.charAt(0).toUpperCase() + part.substring(1).toLowerCase();
    })
    .join(" ");
}



/**
 * Return the exact canonical teacher/uploader values used by the portal.
 * LOOKUPS wins because that is the dropdown source.
 */
function getLegacyCanonicalUploaderNames_() {
  if (LEGACY_UPLOADER_CANONICAL_CACHE_ !== null) {
    return LEGACY_UPLOADER_CANONICAL_CACHE_.slice();
  }

  var names = getTeacherNames_();

  LEGACY_UPLOADER_CANONICAL_CACHE_ =
    uniqueCaseInsensitive_(names || []);

  return LEGACY_UPLOADER_CANONICAL_CACHE_.slice();
}


/**
 * Resolve Drive owner metadata / preview text to the EXACT uploader value
 * used by the dropdown.
 *
 * Matching strategy:
 * 1. exact case-insensitive canonical match
 * 2. safe identity match after removing common honorifics / punctuation
 *
 * A fuzzy identity match is accepted ONLY when it resolves to exactly
 * one canonical uploader. If ambiguous, return blank.
 */
function resolveCanonicalLegacyUploader_(
  email,
  ownerName,
  explicitValue
) {
  var canonical =
    getLegacyCanonicalUploaderNames_();

  if (!canonical.length) {
    // No controlled uploader list exists: preserve legacy behavior.
    var fallback =
      cleanString_(explicitValue) ||
      cleanString_(ownerName) ||
      legacyDisplayNameFromEmail_(email);

    return fallback;
  }

  var probes = [];

  [
    explicitValue,
    ownerName,
    legacyDisplayNameFromEmail_(email)
  ].forEach(function(value) {
    var cleaned = cleanString_(value);

    if (
      cleaned &&
      probes.indexOf(cleaned) === -1
    ) {
      probes.push(cleaned);
    }
  });

  // 1) Exact canonical match first.
  for (var p = 0; p < probes.length; p++) {
    var exactKey =
      normalizeComparable_(probes[p]);

    for (var c = 0; c < canonical.length; c++) {
      if (
        normalizeComparable_(canonical[c]) ===
        exactKey
      ) {
        return canonical[c];
      }
    }
  }

  // 2) Safe identity matching.
  for (var q = 0; q < probes.length; q++) {
    var probeKey =
      normalizeLegacyPersonIdentity_(
        probes[q]
      );

    if (!probeKey) continue;

    var matches = [];

    for (var j = 0; j < canonical.length; j++) {
      var teacherKey =
        normalizeLegacyPersonIdentity_(
          canonical[j]
        );

      if (
        teacherKey &&
        teacherKey === probeKey
      ) {
        matches.push(canonical[j]);
      }
    }

    matches =
      uniqueCaseInsensitive_(matches);

    if (matches.length === 1) {
      return matches[0];
    }
  }

  return "";
}


/**
 * Normalization only for owner->teacher matching.
 * Common titles are intentionally ignored so:
 *   ahmad.fauzan@... -> Ahmad Fauzan
 * can safely match:
 *   Ust. Ahmad Fauzan
 *
 * It is NOT used when writing the final value; final value always comes
 * from the canonical dropdown list.
 */
function normalizeLegacyPersonIdentity_(value) {
  var text =
    cleanString_(value).toLowerCase();

  if (!text) return "";

  // If an email was supplied directly, keep only the local part.
  if (text.indexOf("@") !== -1) {
    text = text.split("@")[0];
  }

  text = text
    .replace(/[._-]+/g, " ")
    .replace(/\d+/g, " ")
    .replace(/[^\w\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!text) return "";

  var ignored = {
    "ust": true,
    "ustadz": true,
    "ustad": true,
    "ustadzah": true,
    "ustazah": true,
    "mr": true,
    "mrs": true,
    "ms": true,
    "miss": true,
    "teacher": true,
    "pak": true,
    "bapak": true,
    "bu": true,
    "ibu": true
  };

  return text
    .split(" ")
    .filter(function(part) {
      return part && !ignored[part];
    })
    .join(" ")
    .trim();
}


/**
 * Canonicalize one preview uploader.
 *
 * Priority:
 * - current manually edited Uploader
 * - Owner_Email
 *
 * Manual dropdown choice therefore always wins.
 */
function canonicalizeLegacyPreviewUploader_(
  currentUploader,
  ownerEmail
) {
  return resolveCanonicalLegacyUploader_(
    ownerEmail,
    "",
    currentUploader
  );
}


/**
 * Add the same controlled teacher dropdown to Uploader column
 * in LEGACY_FILE_IMPORT_PREVIEW.
 */
function applyLegacyPreviewUploaderValidation_(sheet) {
  if (!sheet) return;

  var headers =
    getNormalizedSheetHeaders_(sheet);

  var uploaderIndex =
    headers.indexOf("uploader");

  if (uploaderIndex === -1) return;

  var teachers =
    getLegacyCanonicalUploaderNames_();

  if (!teachers.length) return;

  var rowCount =
    Math.max(sheet.getMaxRows() - 1, 1);

  var targetRange =
    sheet.getRange(
      2,
      uploaderIndex + 1,
      rowCount,
      1
    );

  // Prefer LOOKUPS range so dropdown remains synced with teacher master data.
  var lookupRange =
    getLegacyTeacherLookupRange_();

  var rule;

  if (lookupRange) {
    rule =
      SpreadsheetApp
        .newDataValidation()
        .requireValueInRange(
          lookupRange,
          true
        )
        .setAllowInvalid(false)
        .setHelpText(
          "Pilih Uploader dari daftar guru."
        )
        .build();
  } else {
    rule =
      SpreadsheetApp
        .newDataValidation()
        .requireValueInList(
          teachers,
          true
        )
        .setAllowInvalid(false)
        .setHelpText(
          "Pilih Uploader dari daftar guru."
        )
        .build();
  }

  targetRange.setDataValidation(rule);
}


function getLegacyTeacherLookupRange_() {
  var sheet =
    getSpreadsheet_().getSheetByName(
      CONFIG.LOOKUPS_SHEET
    );

  if (!sheet || sheet.getLastRow() < 2) {
    return null;
  }

  var headers =
    sheet
      .getRange(
        1,
        1,
        1,
        sheet.getLastColumn()
      )
      .getValues()[0]
      .map(function(value) {
        return cleanString_(value);
      });

  var columnIndex =
    findHeaderAliasIndex_(
      headers,
      CONFIG.TEACHER_HEADER_ALIASES
    );

  if (columnIndex === -1) {
    return null;
  }

  return sheet.getRange(
    2,
    columnIndex + 1,
    sheet.getLastRow() - 1,
    1
  );
}


/**
 * Repair current preview without rescanning Drive.
 *
 * It tries:
 * 1. current Uploader cell
 * 2. Owner_Email
 *
 * When a canonical teacher is found, Uploader is replaced with the exact
 * dropdown value. Otherwise it is left blank for manual dropdown selection.
 */
function normalizeLegacyPreviewUploaders() {
  setupPortalSheets();

  // Force fresh teacher list for this execution.
  LEGACY_UPLOADER_CANONICAL_CACHE_ = null;

  var sheet =
    getSpreadsheet_().getSheetByName(
      CONFIG.LEGACY_FILE_PREVIEW_SHEET
    );

  if (!sheet || sheet.getLastRow() < 2) {
    throw new Error(
      "LEGACY_FILE_IMPORT_PREVIEW kosong."
    );
  }

  var data =
    sheet.getDataRange().getValues();

  var headers =
    data[0].map(normalizeHeader_);

  var uploaderIndex =
    headers.indexOf("uploader");

  var ownerEmailIndex =
    headers.indexOf("owneremail");

  if (uploaderIndex === -1) {
    throw new Error(
      "Kolom Uploader tidak ditemukan di preview."
    );
  }

  var resolved = 0;
  var unresolved = 0;

  for (var i = 1; i < data.length; i++) {
    var current =
      cleanString_(data[i][uploaderIndex]);

    var ownerEmail =
      ownerEmailIndex === -1
        ? ""
        : cleanString_(
            data[i][ownerEmailIndex]
          );

    var canonical =
      canonicalizeLegacyPreviewUploader_(
        current,
        ownerEmail
      );

    if (canonical) {
      data[i][uploaderIndex] =
        canonical;
      resolved++;
    } else {
      // Do not keep an invalid arbitrary owner display name.
      data[i][uploaderIndex] = "";
      unresolved++;
    }
  }

  sheet
    .getRange(
      1,
      1,
      data.length,
      data[0].length
    )
    .setValues(data);

  applyLegacyPreviewUploaderValidation_(sheet);

  var refreshed =
    refreshLegacyFileImportStatuses();

  return {
    success: true,
    resolved: resolved,
    unresolved: unresolved,
    refreshed: refreshed
  };
}


function legacyTaskNameFromFileName_(fileName) {
  var value = cleanString_(fileName);

  // Keep Google native file names intact.
  // Strip only common physical file extensions.
  return value.replace(
    /\.(pdf|doc|docx|ppt|pptx|xls|xlsx|png|jpg|jpeg|gif|webp|bmp)$/i,
    ""
  );
}


/**
 * Initial classification after scan.
 */
function classifyLegacyImportRows_(rows, masterIndex) {
  var scanFileIds = {};

  rows.forEach(function(row) {
    if (row.fileId) {
      scanFileIds[row.fileId] =
        (
          scanFileIds[row.fileId] ||
          0
        ) + 1;
    }
  });

  rows.forEach(function(row, index) {
    row.scanRow = index + 1;
    row.notes = "";

    if (row.routeAmbiguous) {
      row.status =
        "WARNING_ROUTE_AMBIGUOUS";

      row.notes =
        "File berada di bawah Folder_ID yang memiliki lebih dari satu route aktif.";

      return;
    }

    if (
      !row.routeId ||
      !row.grade ||
      !row.subject
    ) {
      row.status =
        "WARNING_UNMAPPED_PATH";

      row.notes =
        "File tidak berada di bawah Folder_ID aktif yang dikenali FOLDER_ROUTING.";

      return;
    }

    if (
      row.fileId &&
      scanFileIds[row.fileId] > 1
    ) {
      row.status =
        "DUPLICATE_SCAN";

      row.notes =
        "File yang sama ditemukan lebih dari sekali dalam scan.";

      return;
    }

    var result =
      validateLegacyPreviewRow_(
        {
          sourcemode:
            row.sourceMode,
          grade:
            row.grade,
          academicyear:
            row.academicYear,
          subject:
            row.subject,
          taskname:
            row.taskName,
          type:
            row.type,
          link:
            row.link,
          uploader:
            row.uploader,
          owneremail:
            row.ownerEmail,
          storagecategory:
            row.storageCategory,
          routeid:
            row.routeId,
          fileid:
            row.fileId
        },
        masterIndex
      );

    row.status =
      result.status;

    row.notes =
      result.notes;
  });
}


/**
 * Revalidate preview after manual edits.
 *
 * Editable migration fields:
 * Grade, Subject, Chapter, Topic, Task_Name, Type, Link, Uploader
 *
 * Chapter and Topic are optional.
 */
function refreshLegacyFileImportStatuses() {
  setupPortalSheets();

  LEGACY_UPLOADER_CANONICAL_CACHE_ = null;

  var sheet =
    getSpreadsheet_().getSheetByName(
      CONFIG.LEGACY_FILE_PREVIEW_SHEET
    );

  if (
    !sheet ||
    sheet.getLastRow() < 2
  ) {
    throw new Error(
      "LEGACY_FILE_IMPORT_PREVIEW kosong. Jalankan " +
      "previewLegacyClassFileImport() atau previewLegacyDiscoveryImport() terlebih dahulu."
    );
  }

  var data =
    sheet.getDataRange().getValues();

  var headers =
    data[0].map(normalizeHeader_);

  var masterIndex =
    buildLegacyMasterDuplicateIndex_();

  for (var i = 1; i < data.length; i++) {
    var obj =
      rowToObject_(
        data[i],
        headers
      );

    var currentStatus =
      cleanString_(
        obj.status
      ).toUpperCase();

    if (
      currentStatus === "IMPORTED" ||
      currentStatus === "DUPLICATE_EXISTING"
    ) {
      continue;
    }

    var canonicalAcademicYear =
      normalizeAcademicYear_(
        obj.academicyear
      );

    setArrayValueByHeader_(
      data[i],
      headers,
      "academicyear",
      canonicalAcademicYear
    );

    obj.academicyear =
      canonicalAcademicYear;

    // Convert current manual value / Owner_Email into exact dropdown value.
    var canonicalUploader =
      canonicalizeLegacyPreviewUploader_(
        obj.uploader,
        obj.owneremail
      );

    setArrayValueByHeader_(
      data[i],
      headers,
      "uploader",
      canonicalUploader
    );

    obj.uploader =
      canonicalUploader;

    var statusResult =
      validateLegacyPreviewRow_(
        obj,
        masterIndex
      );

    setArrayValueByHeader_(
      data[i],
      headers,
      "status",
      statusResult.status
    );

    setArrayValueByHeader_(
      data[i],
      headers,
      "notes",
      statusResult.notes
    );
  }

  sheet
    .getRange(
      1,
      1,
      data.length,
      data[0].length
    )
    .setValues(data);

  applyLegacyPreviewUploaderValidation_(
    sheet
  );

  var result =
    summarizeLegacyPreviewSheet_();

  Logger.log(
    JSON.stringify(
      result,
      null,
      2
    )
  );

  return result;
}



/**
 * MULTI-GRADE LEGACY IMPORT
 *
 * Preview Grade may contain:
 *   7 AE
 * or
 *   7 AE, 7 MQ
 *
 * One preview row can therefore expand into multiple MASTER rows.
 *
 * IMPORTANT:
 * We first test the whole value as one canonical Grade so values such as
 * "1 Inter - 1 MQ" remain a single shared-grade value when that format is
 * already valid in the system.
 */
function parseLegacyPreviewGrades_(value) {
  var raw = cleanString_(value);

  if (!raw) return [];

  // IMPORTANT:
  // Treat the whole cell as ONE Grade only when it is a real canonical
  // Grade already accepted by the application.
  //
  // Example:
  //   "7 AE - 7 MQ" -> one shared Grade
  //
  // But:
  //   "7 AE, 7 MQ"  -> NOT a canonical single Grade
  //                  -> split into two Master rows
  if (isValidGradeValue_(raw)) {
    return [
      formatGradeValue_(raw)
    ];
  }

  var parts = raw
    .split(/[,;\n]+/)
    .map(function(part) {
      return cleanString_(part);
    })
    .filter(Boolean);

  var result = [];
  var seen = {};

  parts.forEach(function(part) {
    if (!isValidGradeValue_(part)) {
      return;
    }

    var grade =
      formatGradeValue_(part);

    var key =
      normalizeComparable_(grade);

    if (seen[key]) return;

    seen[key] = true;
    result.push(grade);
  });

  return result;
}


/**
 * Validate that EVERY textual grade token was recognized.
 */
function validateLegacyPreviewGradeList_(value) {
  var raw = cleanString_(value);

  if (!raw) {
    return {
      valid: false,
      grades: [],
      invalidParts: [""]
    };
  }

  // A canonical shared Grade such as:
  // 7 AE - 7 MQ
  // remains ONE Grade.
  if (isValidGradeValue_(raw)) {
    return {
      valid: true,
      grades: [
        formatGradeValue_(raw)
      ],
      invalidParts: []
    };
  }

  // Comma / semicolon / newline means:
  // expand into multiple independent Master rows.
  var parts = raw
    .split(/[,;\n]+/)
    .map(function(part) {
      return cleanString_(part);
    })
    .filter(Boolean);

  var grades = [];
  var invalid = [];
  var seen = {};

  parts.forEach(function(part) {
    if (!isValidGradeValue_(part)) {
      invalid.push(part);
      return;
    }

    var grade =
      formatGradeValue_(part);

    var key =
      normalizeComparable_(grade);

    if (!seen[key]) {
      seen[key] = true;
      grades.push(grade);
    }
  });

  return {
    valid:
      parts.length > 0 &&
      invalid.length === 0 &&
      grades.length > 0,
    grades: grades,
    invalidParts: invalid
  };
}



/**
 * Quick parser test.
 * Does NOT write anything.
 *
 * Expected:
 * "7 AE, 7 MQ"  -> ["7 AE", "7 MQ"]
 * "7 AE - 7 MQ" -> ["7 AE - 7 MQ"]
 */
function testLegacyMultiGradeParser() {
  var samples = [
    "7 AE, 7 MQ",
    "7 AE; 7 MQ",
    "7 AE\n7 MQ",
    "7 AE - 7 MQ",
    "5 Inter - 5 MQ",
    "7 AE",
    "7 AE, SALAH"
  ];

  var results = samples.map(
    function(sample) {
      return {
        input: sample,
        parsed:
          parseLegacyPreviewGrades_(
            sample
          ),
        validation:
          validateLegacyPreviewGradeList_(
            sample
          )
      };
    }
  );

  Logger.log(
    JSON.stringify(
      results,
      null,
      2
    )
  );

  return results;
}


function buildLegacyAcademicYearGradeDuplicateKey_(
  academicYear,
  grade,
  value
) {
  return (
    normalizeComparable_(
      normalizeAcademicYear_(
        academicYear
      )
    ) +
    "||" +
    normalizeComparable_(grade) +
    "||" +
    cleanString_(value)
  );
}


/**
 * Returns duplicate info only when the SAME file/link is already present
 * for the SAME Grade.
 *
 * This intentionally allows:
 *   7 AE + same link
 *   7 MQ + same link
 *
 * as two legitimate MASTER rows.
 */
function findLegacyGradeDuplicate_(
  academicYear,
  grades,
  fileId,
  link,
  masterIndex
) {
  var year =
    normalizeAcademicYear_(
      academicYear
    );

  var normalizedLink =
    normalizeResourceLink_(
      link
    );

  for (
    var i = 0;
    i < grades.length;
    i++
  ) {
    var grade = grades[i];

    if (fileId) {
      var fileKey =
        buildLegacyAcademicYearGradeDuplicateKey_(
          year,
          grade,
          fileId
        );

      if (
        masterIndex.byAcademicYearGradeFileId &&
        masterIndex.byAcademicYearGradeFileId[
          fileKey
        ]
      ) {
        return {
          academicYear: year,
          grade: grade,
          masterId:
            masterIndex.byAcademicYearGradeFileId[
              fileKey
            ],
          kind: "FILE_ID"
        };
      }
    }

    if (normalizedLink) {
      var linkKey =
        buildLegacyAcademicYearGradeDuplicateKey_(
          year,
          grade,
          normalizedLink
        );

      if (
        masterIndex.byAcademicYearGradeLink &&
        masterIndex.byAcademicYearGradeLink[
          linkKey
        ]
      ) {
        return {
          academicYear: year,
          grade: grade,
          masterId:
            masterIndex.byAcademicYearGradeLink[
              linkKey
            ],
          kind: "LINK"
        };
      }
    }
  }

  return null;
}


/**
 * Register one newly imported Grade + file/link pair in the live duplicate
 * index so a later preview row cannot import the same resource twice for
 * that same Grade during the same execution.
 */
function registerLegacyGradeDuplicate_(
  academicYear,
  grade,
  fileId,
  link,
  masterId,
  masterIndex
) {
  if (
    !masterIndex.byAcademicYearGradeFileId
  ) {
    masterIndex.byAcademicYearGradeFileId = {};
  }

  if (
    !masterIndex.byAcademicYearGradeLink
  ) {
    masterIndex.byAcademicYearGradeLink = {};
  }

  var year =
    normalizeAcademicYear_(
      academicYear
    );

  if (fileId) {
    masterIndex.byAcademicYearGradeFileId[
      buildLegacyAcademicYearGradeDuplicateKey_(
        year,
        grade,
        fileId
      )
    ] = masterId;
  }

  var normalizedLink =
    normalizeResourceLink_(link);

  if (normalizedLink) {
    masterIndex.byAcademicYearGradeLink[
      buildLegacyAcademicYearGradeDuplicateKey_(
        year,
        grade,
        normalizedLink
      )
    ] = masterId;
  }
}


function validateLegacyPreviewRow_(obj, masterIndex) {
  var fileId =
    cleanString_(obj.fileid);

  var link =
    cleanString_(obj.link);

  var sourceMode =
    cleanString_(
      obj.sourcemode
    ).toUpperCase() ||
    "ROUTED";

  var academicYear =
    normalizeAcademicYear_(
      obj.academicyear
    );

  var gradeValidation =
    validateLegacyPreviewGradeList_(
      obj.grade
    );

  var grades =
    gradeValidation.grades;

  // Duplicate protection is:
  // Academic_Year + Grade + File_ID / Link.
  //
  // Therefore:
  // 2025-2026 + 7 AE + link X
  // 2026-2027 + 7 AE + link X
  // are both allowed.
  if (
    isValidAcademicYear_(
      academicYear
    ) &&
    grades.length
  ) {
    var duplicate =
      findLegacyGradeDuplicate_(
        academicYear,
        grades,
        fileId,
        link,
        masterIndex
      );

    if (duplicate) {
      return {
        status:
          "DUPLICATE_EXISTING",
        notes:
          "Resource sudah ada untuk " +
          duplicate.academicYear +
          " / Grade " +
          duplicate.grade +
          ": " +
          duplicate.masterId
      };
    }
  }

  var routeId =
    cleanString_(obj.routeid);

  if (
    sourceMode !== "DISCOVERY" &&
    !routeId
  ) {
    return {
      status:
        "WARNING_UNMAPPED_PATH",
      notes:
        "ROUTED mode tanpa Route_ID. Mapping path ini perlu treatment manual."
    };
  }

  var subject =
    cleanString_(obj.subject);

  var taskName =
    cleanString_(obj.taskname);

  var type =
    cleanString_(obj.type);

  var rawUploader =
    cleanString_(obj.uploader);

  var ownerEmail =
    cleanString_(obj.owneremail);

  var canonicalUploader =
    canonicalizeLegacyPreviewUploader_(
      rawUploader,
      ownerEmail
    );

  var storageCategory =
    cleanString_(
      obj.storagecategory
    ).toUpperCase();

  var issues = [];

  var missingAcademicYear =
    !isValidAcademicYear_(
      academicYear
    );

  var missingGrade =
    !gradeValidation.valid;

  var missingSubject =
    !subject;

  var missingType =
    !type;

  var missingUploader =
    !canonicalUploader;

  if (missingAcademicYear) {
    issues.push(
      'Academic_Year tidak valid. Gunakan format seperti "2025-2026".'
    );
  }

  if (missingGrade) {
    if (
      gradeValidation.invalidParts.length
    ) {
      issues.push(
        "Grade tidak valid: " +
        gradeValidation.invalidParts.join(", ") +
        '. Gunakan contoh "7 AE" atau "7 AE, 7 MQ".'
      );
    } else {
      issues.push(
        "Grade kosong / belum terdeteksi."
      );
    }
  }

  if (missingSubject) {
    issues.push(
      "Subject kosong / belum terdeteksi."
    );
  }

  if (!taskName) {
    issues.push(
      "Task_Name kosong."
    );
  }

  if (!link) {
    issues.push(
      "Link kosong."
    );
  }

  if (missingUploader) {
    if (rawUploader) {
      issues.push(
        'Uploader "' +
        rawUploader +
        '" tidak cocok dengan daftar dropdown guru. Pilih nama dari dropdown.'
      );
    } else {
      issues.push(
        "Uploader kosong. Pilih nama guru dari dropdown."
      );
    }
  }

  if (missingType) {
    issues.push(
      "Type kosong / belum dapat ditentukan."
    );
  } else {
    var typeRoute;

    try {
      typeRoute =
        getActiveTypeRouteByName_(
          type
        );
    } catch (err) {
      issues.push(
        err.message ||
        String(err)
      );

      typeRoute = null;
    }

    if (!typeRoute) {
      issues.push(
        'Type "' +
        type +
        '" tidak memiliki TYPE_ROUTING aktif.'
      );
    } else {
      if (
        typeRoute.uploadMode !== "FILE"
      ) {
        issues.push(
          'Type "' +
          type +
          '" bukan Upload_Mode FILE.'
        );
      }

      if (
        storageCategory &&
        normalizeComparable_(
          typeRoute.storageCategory
        ) !==
        normalizeComparable_(
          storageCategory
        )
      ) {
        issues.push(
          'Type "' +
          type +
          '" berada di Storage_Category "' +
          typeRoute.storageCategory +
          '", bukan "' +
          storageCategory +
          '".'
        );
      }
    }
  }

  if (issues.length) {
    var missingCount =
      (
        missingAcademicYear
          ? 1
          : 0
      ) +
      (
        missingGrade
          ? 1
          : 0
      ) +
      (
        missingSubject
          ? 1
          : 0
      ) +
      (
        missingType
          ? 1
          : 0
      ) +
      (
        missingUploader
          ? 1
          : 0
      );

    var status =
      "REVIEW_REQUIRED";

    if (
      missingCount === 1
    ) {
      if (
        missingAcademicYear
      ) {
        status =
          "REVIEW_ACADEMIC_YEAR";
      } else if (
        missingGrade
      ) {
        status =
          "REVIEW_GRADE";
      } else if (
        missingSubject
      ) {
        status =
          "REVIEW_SUBJECT";
      } else if (
        missingType
      ) {
        status =
          "REVIEW_TYPE";
      } else if (
        missingUploader
      ) {
        status =
          "WARNING_UPLOADER";
      }
    } else if (
      missingType &&
      missingUploader &&
      !missingAcademicYear &&
      !missingGrade &&
      !missingSubject
    ) {
      status =
        "REVIEW_TYPE_UPLOADER";
    }

    return {
      status: status,
      notes: issues.join(" "),
      canonicalUploader:
        canonicalUploader,
      academicYear:
        academicYear,
      grades: grades
    };
  }

  return {
    status: "READY",
    notes:
      grades.length > 1
        ? (
            "Siap import menjadi " +
            grades.length +
            " row Master untuk " +
            academicYear +
            ": " +
            grades.join(", ") +
            ". Chapter dan Topic boleh kosong."
          )
        : (
            "Siap import untuk " +
            academicYear +
            ". Chapter dan Topic boleh kosong."
          ),
    canonicalUploader:
      canonicalUploader,
    academicYear:
      academicYear,
    grades: grades
  };
}


/**
 * Import ONLY READY rows into MASTER.
 *
 * Safety:
 * - ScriptLock
 * - live duplicate recheck
 * - 6-digit Master IDs through CONFIG.MASTER_ID_DIGITS
 * - batch append
 * - preview row becomes IMPORTED after success
 */
function applyReadyLegacyFileImport() {
  setupPortalSheets();

  var lock =
    LockService.getScriptLock();

  try {
    lock.waitLock(60000);

    LEGACY_UPLOADER_CANONICAL_CACHE_ = null;

    var ss =
      getSpreadsheet_();

    var previewSheet =
      ss.getSheetByName(
        CONFIG.LEGACY_FILE_PREVIEW_SHEET
      );

    if (
      !previewSheet ||
      previewSheet.getLastRow() < 2
    ) {
      throw new Error(
        "LEGACY_FILE_IMPORT_PREVIEW kosong. Jalankan " +
        "previewLegacyClassFileImport() atau previewLegacyDiscoveryImport() terlebih dahulu."
      );
    }

    var previewData =
      previewSheet.getDataRange().getValues();

    var previewHeaders =
      previewData[0].map(normalizeHeader_);

    var masterSheet =
      getMasterSheet_();

    ensureMasterUploaderColumn_();

    var masterData =
      masterSheet.getDataRange().getValues();

    var masterHeaders =
      masterData[0].map(normalizeHeader_);

    var masterIndex =
      buildLegacyMasterDuplicateIndex_();

    var prefix =
      CONFIG.MASTER_ID_PREFIX;

    var escapedPrefix =
      prefix.replace(
        /[.*+?^${}()|[\]\\]/g,
        "\\$&"
      );

    var idRegex =
      new RegExp(
        "^" +
        escapedPrefix +
        "(\\d+)$",
        "i"
      );

    var maxNumber = 0;

    for (
      var m = 1;
      m < masterData.length;
      m++
    ) {
      var masterObj =
        rowToObject_(
          masterData[m],
          masterHeaders
        );

      var match =
        cleanString_(
          masterObj.id
        ).match(idRegex);

      if (!match) continue;

      var n =
        parseInt(match[1], 10);

      if (
        !isNaN(n) &&
        n > maxNumber
      ) {
        maxNumber = n;
      }
    }

    var nextNumber =
      maxNumber + 1;

    var rowsToAppend = [];
    var importedMasterRows = 0;
    var importedPreviewRows = 0;
    var skipped = 0;

    for (
      var i = 1;
      i < previewData.length;
      i++
    ) {
      var obj =
        rowToObject_(
          previewData[i],
          previewHeaders
        );

      var status =
        cleanString_(
          obj.status
        ).toUpperCase();

      if (status !== "READY") {
        continue;
      }

      // Force Uploader to exact canonical dropdown value.
      var canonicalUploader =
        canonicalizeLegacyPreviewUploader_(
          obj.uploader,
          obj.owneremail
        );

      setArrayValueByHeader_(
        previewData[i],
        previewHeaders,
        "uploader",
        canonicalUploader
      );

      obj.uploader =
        canonicalUploader;

      var canonicalAcademicYear =
        normalizeAcademicYear_(
          obj.academicyear
        );

      setArrayValueByHeader_(
        previewData[i],
        previewHeaders,
        "academicyear",
        canonicalAcademicYear
      );

      obj.academicyear =
        canonicalAcademicYear;

      var validation =
        validateLegacyPreviewRow_(
          obj,
          masterIndex
        );

      if (
        validation.status !== "READY"
      ) {
        setArrayValueByHeader_(
          previewData[i],
          previewHeaders,
          "status",
          validation.status
        );

        setArrayValueByHeader_(
          previewData[i],
          previewHeaders,
          "notes",
          validation.notes
        );

        skipped++;
        continue;
      }

      var grades =
        validation.grades || [];

      var createdIds = [];
      var failedByLiveDuplicate = false;

      // Live grade-aware duplicate recheck per target grade.
      for (
        var gCheck = 0;
        gCheck < grades.length;
        gCheck++
      ) {
        var liveDuplicate =
          findLegacyGradeDuplicate_(
            validation.academicYear,
            [grades[gCheck]],
            cleanString_(obj.fileid),
            cleanString_(obj.link),
            masterIndex
          );

        if (liveDuplicate) {
          failedByLiveDuplicate = true;

          setArrayValueByHeader_(
            previewData[i],
            previewHeaders,
            "status",
            "DUPLICATE_EXISTING"
          );

          setArrayValueByHeader_(
            previewData[i],
            previewHeaders,
            "notes",
            "Resource sudah ada untuk Grade " +
            liveDuplicate.grade +
            ": " +
            liveDuplicate.masterId
          );

          skipped++;
          break;
        }
      }

      if (failedByLiveDuplicate) {
        continue;
      }

      for (
        var g = 0;
        g < grades.length;
        g++
      ) {
        var targetGrade =
          grades[g];

        // Final safety guard:
        // never let an illegal Grade value reach the MASTER dropdown.
        if (
          !isValidGradeValue_(
            targetGrade
          )
        ) {
          throw new Error(
            'Legacy import mencoba menulis Grade tidak valid ke MASTER: "' +
            targetGrade +
            '". Preview row: ' +
            (i + 1)
          );
        }

        var masterId =
          prefix +
          padNumber_(
            nextNumber,
            CONFIG.MASTER_ID_DIGITS
          );

        nextNumber++;

        var row =
          new Array(
            masterHeaders.length
          ).fill("");

        setRowValueByHeader_(
          row,
          masterHeaders,
          "id",
          masterId
        );

        setRowValueByHeader_(
          row,
          masterHeaders,
          "grade",
          targetGrade
        );

        setRowValueByHeader_(
          row,
          masterHeaders,
          "academicyear",
          validation.academicYear
        );

        setRowValueByHeader_(
          row,
          masterHeaders,
          "subject",
          cleanString_(obj.subject)
        );

        setRowValueByHeader_(
          row,
          masterHeaders,
          "chapter",
          cleanString_(obj.chapter)
        );

        setRowValueByHeader_(
          row,
          masterHeaders,
          "topic",
          cleanString_(obj.topic)
        );

        setRowValueByHeader_(
          row,
          masterHeaders,
          "taskname",
          cleanString_(obj.taskname)
        );

        setRowValueByHeader_(
          row,
          masterHeaders,
          "type",
          cleanString_(obj.type)
        );

        setRowValueByHeader_(
          row,
          masterHeaders,
          "link",
          cleanString_(obj.link)
        );

        setRowValueByHeader_(
          row,
          masterHeaders,
          "uploader",
          canonicalUploader
        );

        rowsToAppend.push(row);
        createdIds.push(
          masterId +
          " (" +
          validation.academicYear +
          " / " +
          targetGrade +
          ")"
        );

        registerLegacyGradeDuplicate_(
          validation.academicYear,
          targetGrade,
          cleanString_(obj.fileid),
          cleanString_(obj.link),
          masterId,
          masterIndex
        );

        importedMasterRows++;
      }

      setArrayValueByHeader_(
        previewData[i],
        previewHeaders,
        "id",
        createdIds
          .map(function(value) {
            return value.split(" ")[0];
          })
          .join(", ")
      );

      setArrayValueByHeader_(
        previewData[i],
        previewHeaders,
        "status",
        "IMPORTED"
      );

      setArrayValueByHeader_(
        previewData[i],
        previewHeaders,
        "notes",
        "Imported ke MASTER: " +
        createdIds.join(", ")
      );

      importedPreviewRows++;
    }

    if (rowsToAppend.length) {
      masterSheet
        .getRange(
          masterSheet.getLastRow() + 1,
          1,
          rowsToAppend.length,
          masterHeaders.length
        )
        .setValues(rowsToAppend);
    }

    previewSheet
      .getRange(
        1,
        1,
        previewData.length,
        previewData[0].length
      )
      .setValues(previewData);

    applyLegacyPreviewUploaderValidation_(
      previewSheet
    );

    var result = {
      success: true,
      importedPreviewRows:
        importedPreviewRows,
      importedMasterRows:
        importedMasterRows,
      skippedDuringLiveValidation:
        skipped,
      masterSheet:
        CONFIG.MASTER_SHEET,
      previewSheet:
        CONFIG.LEGACY_FILE_PREVIEW_SHEET
    };

    Logger.log(
      JSON.stringify(
        result,
        null,
        2
      )
    );

    return result;

  } finally {
    try {
      lock.releaseLock();
    } catch (ignoreLock) {}
  }
}


function writeLegacyFilePreview_(rows) {
  var ss = getSpreadsheet_();
  var sheet = ss.getSheetByName(
    CONFIG.LEGACY_FILE_PREVIEW_SHEET
  );

  if (!sheet) {
    sheet = ss.insertSheet(
      CONFIG.LEGACY_FILE_PREVIEW_SHEET
    );
  }

  sheet.clearContents();

  sheet
    .getRange(
      1,
      1,
      1,
      LEGACY_FILE_PREVIEW_HEADERS.length
    )
    .setValues([LEGACY_FILE_PREVIEW_HEADERS]);

  if (rows.length) {
    var values = rows.map(function(row) {
      return [
        row.scanRow,
        row.id,
        row.sourceMode || "ROUTED",
        row.grade,
        row.academicYear,
        row.subject,
        row.chapter,
        row.topic,
        row.taskName,
        row.type,
        row.link,
        row.uploader,
        row.storageCategory,
        row.routeId,
        row.routeFolderId,
        row.fileId,
        row.fileName,
        row.mimeType,
        row.ownerEmail,
        row.relativePath,
        row.detectionInfo || "",
        row.status,
        row.notes
      ];
    });

    sheet
      .getRange(
        2,
        1,
        values.length,
        LEGACY_FILE_PREVIEW_HEADERS.length
      )
      .setValues(values);
  }

  sheet.setFrozenRows(1);
  sheet.autoResizeColumns(
    1,
    LEGACY_FILE_PREVIEW_HEADERS.length
  );

  applyLegacyPreviewUploaderValidation_(sheet);
}


function summarizeLegacyFileImport_(rows) {
  var counts = {};

  rows.forEach(function(row) {
    var key =
      cleanString_(
        row.status
      ).toUpperCase() ||
      "UNKNOWN";

    counts[key] =
      (
        counts[key] ||
        0
      ) + 1;
  });

  return {
    success: true,
    scanned: rows.length,
    ready:
      counts.READY || 0,
    reviewAcademicYear:
      counts.REVIEW_ACADEMIC_YEAR || 0,
    reviewGrade:
      counts.REVIEW_GRADE || 0,
    reviewSubject:
      counts.REVIEW_SUBJECT || 0,
    reviewType:
      counts.REVIEW_TYPE || 0,
    warningUploader:
      counts.WARNING_UPLOADER || 0,
    reviewTypeUploader:
      counts.REVIEW_TYPE_UPLOADER || 0,
    reviewRequired:
      counts.REVIEW_REQUIRED || 0,
    warningUnmappedPath:
      counts.WARNING_UNMAPPED_PATH || 0,
    warningRouteAmbiguous:
      counts.WARNING_ROUTE_AMBIGUOUS || 0,
    duplicateExisting:
      counts.DUPLICATE_EXISTING || 0,
    duplicateScan:
      counts.DUPLICATE_SCAN || 0,
    previewSheet:
      CONFIG.LEGACY_FILE_PREVIEW_SHEET,
    message:
      "Scan selesai. Review preview, edit field jika perlu, " +
      "lalu jalankan refreshLegacyFileImportStatuses()."
  };
}


function summarizeLegacyPreviewSheet_() {
  var rows =
    readSheetObjects_(
      CONFIG.LEGACY_FILE_PREVIEW_SHEET
    );

  var counts = {};

  rows.forEach(function(row) {
    var key =
      cleanString_(
        row.status
      ).toUpperCase() ||
      "UNKNOWN";

    counts[key] =
      (
        counts[key] ||
        0
      ) + 1;
  });

  return {
    success: true,
    total: rows.length,
    ready:
      counts.READY || 0,
    imported:
      counts.IMPORTED || 0,
    duplicateExisting:
      counts.DUPLICATE_EXISTING || 0,
    reviewAcademicYear:
      counts.REVIEW_ACADEMIC_YEAR || 0,
    reviewGrade:
      counts.REVIEW_GRADE || 0,
    reviewSubject:
      counts.REVIEW_SUBJECT || 0,
    reviewType:
      counts.REVIEW_TYPE || 0,
    warningUploader:
      counts.WARNING_UPLOADER || 0,
    reviewTypeUploader:
      counts.REVIEW_TYPE_UPLOADER || 0,
    reviewRequired:
      counts.REVIEW_REQUIRED || 0,
    warningUnmappedPath:
      counts.WARNING_UNMAPPED_PATH || 0,
    warningRouteAmbiguous:
      counts.WARNING_ROUTE_AMBIGUOUS || 0
  };
}


/**
 * Small helper for editing an in-memory spreadsheet row by normalized header.
 */
function setArrayValueByHeader_(row, headers, key, value) {
  var index = headers.indexOf(key);
  if (index !== -1) {
    row[index] = value;
  }
}


/**
 * Extract file/folder ID from common Google Drive URL shapes.
 */
function extractGoogleDriveItemIdFromUrl_(value) {
  var text = cleanString_(value);
  if (!text) return "";

  var patterns = [
    /\/d\/([a-zA-Z0-9_-]+)/i,
    /\/folders\/([a-zA-Z0-9_-]+)/i,
    /[?&]id=([a-zA-Z0-9_-]+)/i
  ];

  for (var i = 0; i < patterns.length; i++) {
    var match = text.match(patterns[i]);

    if (match && match[1]) {
      return match[1];
    }
  }

  return "";
}


/**
 * Diagnostics: show only rows that are not READY / IMPORTED.
 */
function debugLegacyFileImportWarnings() {
  var rows = readSheetObjects_(
    CONFIG.LEGACY_FILE_PREVIEW_SHEET
  );

  var warnings = rows
    .filter(function(row) {
      var status =
        cleanString_(row.status).toUpperCase();

      return (
        status !== "READY" &&
        status !== "IMPORTED"
      );
    })
    .map(function(row) {
      return {
        path: cleanString_(row.relativepath),
        fileName: cleanString_(row.filename),
        status: cleanString_(row.status),
        notes: cleanString_(row.notes)
      };
    });

  var result = {
    success: true,
    count: warnings.length,
    warnings: warnings
  };

  Logger.log(JSON.stringify(result, null, 2));
  return result;
}


// ============================================================
// CURRICULUM DRIVE FOLDER SCANNER
// ============================================================

/**
 * Main safe workflow:
 *
 * 1. Put the root folder URL/ID into:
 *    CONFIG.CURRICULUM_ROOT_FOLDER
 *
 * 2. Run:
 *    previewCurriculumFolderRouting()
 *
 * 3. Review FOLDER_SCAN_PREVIEW.
 *
 * 4. Run:
 *    applyReadyFolderRouting()
 *
 * Existing FOLDER_ROUTING rows are NEVER overwritten.
 */


/**
 * Scan expected hierarchy:
 *
 * ROOT
 *   -> Grade
 *      -> Subject
 *         -> Storage folder
 *
 * Example:
 * Learning Material (SD)
 *   -> 1 INTER
 *      -> Math
 *         -> Worksheet
 *         -> Bahan Ajar
 *
 * Extra folders inside Worksheet/Bahan Ajar do not matter because
 * the scanner stops once it recognizes the storage category folder.
 */
function previewCurriculumFolderRouting() {
  setupPortalSheets();

  var rootRef = cleanString_(CONFIG.CURRICULUM_ROOT_FOLDER);

  if (!rootRef) {
    throw new Error(
      "CONFIG.CURRICULUM_ROOT_FOLDER masih kosong. " +
      "Paste URL atau Folder ID root Drive terlebih dahulu."
    );
  }

  var rootId = extractDriveFolderId_(rootRef);
  var rootFolder;

  try {
    rootFolder = DriveApp.getFolderById(rootId);
  } catch (err) {
    throw new Error(
      "Root folder tidak dapat dibuka. Pastikan Folder ID benar dan akun Apps Script memiliki akses. " +
      (err && err.message ? err.message : String(err))
    );
  }

  var scanRows = scanCurriculumHierarchy_(rootFolder);
  var classifiedRows = classifyScannedRoutes_(scanRows);

  writeFolderScanPreview_(classifiedRows);

  var summary = summarizeFolderScan_(classifiedRows);

  Logger.log(JSON.stringify(summary, null, 2));
  return summary;
}


/**
 * Append ONLY READY rows from FOLDER_SCAN_PREVIEW into FOLDER_ROUTING.
 *
 * Safety:
 * - existing route key is not overwritten
 * - existing Folder_ID is not duplicated
 * - UNMAPPED / AMBIGUOUS / DUPLICATE rows are skipped
 * - Active is TRUE for newly appended routes
 */
function applyReadyFolderRouting() {
  setupPortalSheets();

  var ss = getSpreadsheet_();
  var previewSheet = ss.getSheetByName(CONFIG.FOLDER_SCAN_PREVIEW_SHEET);
  var routingSheet = ss.getSheetByName(CONFIG.FOLDER_ROUTING_SHEET);

  if (!previewSheet || previewSheet.getLastRow() < 2) {
    throw new Error(
      "FOLDER_SCAN_PREVIEW kosong. Jalankan previewCurriculumFolderRouting() terlebih dahulu."
    );
  }

  var previewRows = readSheetObjects_(CONFIG.FOLDER_SCAN_PREVIEW_SHEET);
  var existingRows = readSheetObjects_(CONFIG.FOLDER_ROUTING_SHEET);

  var existingKeys = {};
  var existingFolderIds = {};

  existingRows.forEach(function(row) {
    var key = buildFolderRouteKey_(
      row.grade,
      row.subject,
      row.storagecategory
    );

    if (key) existingKeys[key] = true;

    var folderId = cleanString_(row.folderid);
    if (folderId) existingFolderIds[folderId] = true;
  });

  var routingHeaders = getNormalizedSheetHeaders_(routingSheet);
  var nextRouteNumber = getNextRouteNumber_(existingRows);

  var appended = [];
  var skipped = [];

  previewRows.forEach(function(row) {
    var status = cleanString_(row.status).toUpperCase();

    if (status !== "READY") {
      // Warnings are non-blocking during scan, but never auto-applied.
      skipped.push({
        path: cleanString_(row.relativepath),
        reason: status || "NOT_READY"
      });
      return;
    }

    var grade = formatGradeValue_(cleanString_(row.grade));
    var subject = cleanString_(row.subject);
    var storageCategory = cleanString_(row.storagecategory).toUpperCase();
    var folderId = cleanString_(row.folderid);
    var folderUrl = cleanString_(row.folderurl);
    var relativePath = cleanString_(row.relativepath);

    var key = buildFolderRouteKey_(
      grade,
      subject,
      storageCategory
    );

    if (existingKeys[key]) {
      skipped.push({
        path: relativePath,
        reason: "ROUTE_ALREADY_EXISTS"
      });
      return;
    }

    if (existingFolderIds[folderId]) {
      skipped.push({
        path: relativePath,
        reason: "FOLDER_ID_ALREADY_EXISTS"
      });
      return;
    }

    var routeId = "R-" + padNumber_(nextRouteNumber, 4);
    nextRouteNumber++;

    routingSheet.appendRow(
      buildRowFromObject_(routingHeaders, {
        routeid: routeId,
        grade: grade,
        subject: subject,
        storagecategory: storageCategory,
        folderid: folderId,
        folderurl: folderUrl,
        active: true,
        notes: "Auto scan | " + relativePath
      })
    );

    existingKeys[key] = true;
    existingFolderIds[folderId] = true;

    appended.push({
      routeId: routeId,
      grade: grade,
      subject: subject,
      storageCategory: storageCategory,
      folderId: folderId
    });
  });

  var result = {
    success: true,
    appended: appended.length,
    skipped: skipped.length,
    appendedRoutes: appended,
    skippedRows: skipped
  };

  Logger.log(JSON.stringify(result, null, 2));
  return result;
}


/**
 * Core scanner: expected depth is Grade -> Subject -> Storage.
 */
function scanCurriculumHierarchy_(rootFolder) {
  var rows = [];

  var gradeFolders = rootFolder.getFolders();

  while (gradeFolders.hasNext()) {
    var gradeFolder = gradeFolders.next();
    var rawGrade = cleanString_(gradeFolder.getName());
    var normalizedGrade = normalizeGradeFolderName_(rawGrade);

    var subjectFolders = gradeFolder.getFolders();

    while (subjectFolders.hasNext()) {
      var subjectFolder = subjectFolders.next();
      var rawSubject = cleanString_(subjectFolder.getName());
      var normalizedSubject = normalizeSubjectFolderName_(rawSubject);

      var storageFolders = subjectFolder.getFolders();
      var storageFound = false;

      while (storageFolders.hasNext()) {
        storageFound = true;

        var storageFolder = storageFolders.next();
        var rawStorage = cleanString_(storageFolder.getName());
        var storageCategory = normalizeStorageFolderName_(rawStorage);

        rows.push({
          rawGrade: rawGrade,
          grade: normalizedGrade,
          rawSubject: rawSubject,
          subject: normalizedSubject,
          rawStorage: rawStorage,
          storageCategory: storageCategory,
          folderName: rawStorage,
          folderId: storageFolder.getId(),
          folderUrl: storageFolder.getUrl(),
          relativePath:
            rawGrade + " / " +
            rawSubject + " / " +
            rawStorage,
          warningHint: ""
        });
      }

      if (!storageFound) {
        rows.push({
          rawGrade: rawGrade,
          grade: normalizedGrade,
          rawSubject: rawSubject,
          subject: normalizedSubject,
          rawStorage: "",
          storageCategory: "",
          folderName: "",
          folderId: "",
          folderUrl: "",
          relativePath:
            rawGrade + " / " +
            rawSubject,
          warningHint: "EMPTY_SUBJECT"
        });
      }
    }
  }

  return rows;
}


/**
 * Compare scan output to existing FOLDER_ROUTING and classify safety status.
 */
function classifyScannedRoutes_(scanRows) {
  var existingRows = readSheetObjects_(CONFIG.FOLDER_ROUTING_SHEET);

  var existingKeys = {};
  var existingFolderIds = {};

  existingRows.forEach(function(row) {
    var key = buildFolderRouteKey_(
      row.grade,
      row.subject,
      row.storagecategory
    );

    if (key) {
      if (!existingKeys[key]) existingKeys[key] = [];
      existingKeys[key].push(cleanString_(row.routeid));
    }

    var folderId = cleanString_(row.folderid);

    if (folderId) {
      if (!existingFolderIds[folderId]) existingFolderIds[folderId] = [];
      existingFolderIds[folderId].push(cleanString_(row.routeid));
    }
  });

  var scannedKeyCount = {};

  scanRows.forEach(function(row) {
    var key = buildFolderRouteKey_(
      row.grade,
      row.subject,
      row.storageCategory
    );

    if (key) {
      scannedKeyCount[key] = (scannedKeyCount[key] || 0) + 1;
    }
  });

  return scanRows.map(function(row, index) {
    var notes = [];
    var status = "READY";

    if (row.warningHint === "EMPTY_SUBJECT") {
      status = "WARNING_EMPTY_SUBJECT";
      notes.push(
        'Folder mapel "' + row.rawSubject +
        '" tidak memiliki subfolder storage.'
      );
    }

    if (!row.grade) {
      status = "WARNING_GRADE";
      notes.push(
        'Grade folder "' + row.rawGrade +
        '" belum dikenali oleh scanner.'
      );
    }

    if (!row.subject) {
      status = "WARNING_SUBJECT";
      notes.push(
        'Subject folder "' + row.rawSubject +
        '" belum ditemukan di LOOKUPS / MASTER.'
      );
    }

    if (
      row.warningHint !== "EMPTY_SUBJECT" &&
      !row.storageCategory
    ) {
      status = "WARNING_STORAGE";
      notes.push(
        'Storage folder "' + row.rawStorage +
        '" tidak dikenali sebagai WORKSHEET atau BAHAN_AJAR.'
      );
    }

    var key = buildFolderRouteKey_(
      row.grade,
      row.subject,
      row.storageCategory
    );

    if (
      status === "READY" &&
      key &&
      scannedKeyCount[key] > 1
    ) {
      status = "AMBIGUOUS";
      notes.push(
        "Lebih dari satu folder hasil scan menghasilkan route key yang sama."
      );
    }

    if (
      status === "READY" &&
      key &&
      existingKeys[key] &&
      existingKeys[key].length > 0
    ) {
      status = "DUPLICATE_EXISTING";
      notes.push(
        "Route sudah ada: " + existingKeys[key].join(", ")
      );
    }

    if (
      status === "READY" &&
      row.folderId &&
      existingFolderIds[row.folderId] &&
      existingFolderIds[row.folderId].length > 0
    ) {
      status = "DUPLICATE_EXISTING";
      notes.push(
        "Folder_ID sudah dipakai oleh route: " +
        existingFolderIds[row.folderId].join(", ")
      );
    }

    return {
      scanRow: index + 1,
      grade: row.grade || "",
      subject: row.subject || "",
      storageCategory: row.storageCategory || "",
      folderName: row.folderName || "",
      folderId: row.folderId || "",
      folderUrl: row.folderUrl || "",
      relativePath: row.relativePath,
      status: status,
      notes: notes.join(" ")
    };
  });
}


function writeFolderScanPreview_(rows) {
  var ss = getSpreadsheet_();
  var sheet = ss.getSheetByName(CONFIG.FOLDER_SCAN_PREVIEW_SHEET);

  if (!sheet) {
    sheet = ss.insertSheet(CONFIG.FOLDER_SCAN_PREVIEW_SHEET);
  }

  sheet.clearContents();

  sheet
    .getRange(1, 1, 1, FOLDER_SCAN_PREVIEW_HEADERS.length)
    .setValues([FOLDER_SCAN_PREVIEW_HEADERS]);

  if (rows.length > 0) {
    var values = rows.map(function(row) {
      return [
        row.scanRow,
        row.grade,
        row.subject,
        row.storageCategory,
        row.folderName,
        row.folderId,
        row.folderUrl,
        row.relativePath,
        row.status,
        row.notes
      ];
    });

    sheet
      .getRange(2, 1, values.length, FOLDER_SCAN_PREVIEW_HEADERS.length)
      .setValues(values);
  }

  sheet.setFrozenRows(1);
  sheet.autoResizeColumns(1, FOLDER_SCAN_PREVIEW_HEADERS.length);
}


/**
 * Grade normalization.
 *
 * Supports common folder forms:
 * 1 INTER -> 1 Inter
 * 1Inter  -> 1 Inter
 * 7 AE    -> 7 AE
 * 1 MQ    -> 1 MQ
 *
 * Unknown folders return empty string and become UNMAPPED.
 */
function normalizeGradeFolderName_(value) {
  var text = cleanString_(value)
    .replace(/_/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  var match = text.match(
    /^(\d{1,2})\s*(INTER|AE|MQ)$/i
  );

  if (!match) return "";

  var number = String(parseInt(match[1], 10));
  var program = match[2].toUpperCase();

  if (program === "INTER") {
    return number + " Inter";
  }

  return number + " " + program;
}


/**
 * Subject normalization uses LOOKUPS + MASTER as canonical vocabulary.
 *
 * Matching is case-insensitive and punctuation/spacing tolerant.
 * If no canonical subject matches, returns empty string -> UNMAPPED.
 */
function normalizeSubjectFolderName_(value) {
  var raw = cleanString_(value);

  if (!raw) return "";

  var canonicalSubjects = getCanonicalSubjectsForScanner_();
  var rawKey = normalizeScannerName_(raw);

  // Exact canonical match always wins.
  for (var i = 0; i < canonicalSubjects.length; i++) {
    var subject = canonicalSubjects[i];

    if (
      normalizeScannerName_(subject) === rawKey
    ) {
      return subject;
    }
  }

  // Folder aliases -> canonical database vocabulary.
  // Preferred key should match the normalized canonical Subject.
  var aliases = {
    "math": [
      "math", "mathematics", "matematika"
    ],
    "science": [
      "science", "sains"
    ],
    "ipa": [
      "ipa", "ilmu pengetahuan alam"
    ],
    "english": [
      "english", "bahasa inggris", "b inggris"
    ],
    "bahasa indonesia": [
      "bahasa indonesia", "b indonesia", "indonesian"
    ],
    "fiqh": [
      "fiqh", "fiqih", "fiqh islam", "fiqih islam"
    ],
    "arabic": [
      "arabic", "bahasa arab", "b arab"
    ],
    "pe": [
      "pe", "pjok", "physical education",
      "penjas", "pendidikan jasmani"
    ],
    "ski": [
      "ski", "sejarah kebudayaan islam"
    ],
    "al qur'an": [
      "al qur'an", "al quran", "alquran", "quran"
    ],
    "akidah akhlak": [
      "akidah akhlak", "aqidah akhlak",
      "akidah", "aqidah"
    ],
    "tematik": [
      "tematik"
    ],
    "tematik mipa": [
      "tematik mipa"
    ]
  };

  var aliasKeys = Object.keys(aliases);

  for (var a = 0; a < aliasKeys.length; a++) {
    var preferred = aliasKeys[a];
    var names = aliases[preferred];

    if (names.indexOf(rawKey) === -1) continue;

    for (var j = 0; j < canonicalSubjects.length; j++) {
      if (
        normalizeScannerName_(canonicalSubjects[j]) === preferred
      ) {
        return canonicalSubjects[j];
      }
    }
  }

  return "";
}


function getCanonicalSubjectsForScanner_() {
  var fromLookup = getLookupValues_(CONFIG.SUBJECT_HEADER_ALIASES);
  var fromMaster = readMasterResources_().map(function(resource) {
    return resource.subject;
  });

  return naturalSort_(
    uniqueCaseInsensitive_(
      fromLookup.concat(fromMaster)
    )
  );
}


/**
 * Storage folders intentionally use a SMALL whitelist.
 * Unknown names are NEVER guessed.
 */
function normalizeStorageFolderName_(value) {
  var key = normalizeScannerName_(value);

  var worksheetNames = [
    "worksheet",
    "worksheets",
    "lembar kerja"
  ];

  var teachingMaterialNames = [
    "bahan ajar",
    "materi ajar",
    "learning material",
    "learning materials",
    "power point pdf",
    "powerpoint pdf",
    "power point",
    "powerpoint"
  ];

  if (worksheetNames.indexOf(key) !== -1) {
    return "WORKSHEET";
  }

  if (teachingMaterialNames.indexOf(key) !== -1) {
    return "BAHAN_AJAR";
  }

  return "";
}


function normalizeScannerName_(value) {
  return cleanString_(value)
    .toLowerCase()
    .replace(/[_\-]+/g, " ")
    .replace(/[()]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}


function buildFolderRouteKey_(grade, subject, storageCategory) {
  var g = normalizeComparable_(
    formatGradeValue_(cleanString_(grade))
  );

  var s = normalizeComparable_(subject);

  var c = normalizeComparable_(
    cleanString_(storageCategory).toUpperCase()
  );

  if (!g || !s || !c) return "";

  return g + "||" + s + "||" + c;
}


function getNextRouteNumber_(rows) {
  var max = 0;

  rows.forEach(function(row) {
    var id = cleanString_(row.routeid);
    var match = id.match(/^R-(\d+)$/i);

    if (!match) return;

    var value = parseInt(match[1], 10);

    if (!isNaN(value) && value > max) {
      max = value;
    }
  });

  return max + 1;
}


function summarizeFolderScan_(rows) {
  var counts = {
    READY: 0,
    WARNING_GRADE: 0,
    WARNING_SUBJECT: 0,
    WARNING_STORAGE: 0,
    WARNING_EMPTY_SUBJECT: 0,
    AMBIGUOUS: 0,
    DUPLICATE_EXISTING: 0
  };

  rows.forEach(function(row) {
    var status = cleanString_(row.status).toUpperCase();

    if (counts[status] === undefined) {
      counts[status] = 0;
    }

    counts[status]++;
  });

  var warningTotal =
    (counts.WARNING_GRADE || 0) +
    (counts.WARNING_SUBJECT || 0) +
    (counts.WARNING_STORAGE || 0) +
    (counts.WARNING_EMPTY_SUBJECT || 0);

  return {
    success: true,
    scanned: rows.length,
    ready: counts.READY || 0,
    warnings: warningTotal,
    warningGrade: counts.WARNING_GRADE || 0,
    warningSubject: counts.WARNING_SUBJECT || 0,
    warningStorage: counts.WARNING_STORAGE || 0,
    warningEmptySubject: counts.WARNING_EMPTY_SUBJECT || 0,
    ambiguous: counts.AMBIGUOUS || 0,
    duplicateExisting: counts.DUPLICATE_EXISTING || 0,
    previewSheet: CONFIG.FOLDER_SCAN_PREVIEW_SHEET,
    message:
      "Scan selesai tanpa berhenti pada warning. Review sheet " +
      CONFIG.FOLDER_SCAN_PREVIEW_SHEET +
      " sebelum menjalankan applyReadyFolderRouting()."
  };
}


/**
 * Quick diagnostic after preview scan.
 * Returns only non-READY rows so admin does not need to inspect
 * hundreds of READY rows manually.
 */
function debugFolderScanWarnings() {
  var rows = readSheetObjects_(CONFIG.FOLDER_SCAN_PREVIEW_SHEET);

  var warnings = rows
    .filter(function(row) {
      return cleanString_(row.status).toUpperCase() !== "READY";
    })
    .map(function(row) {
      return {
        path: cleanString_(row.relativepath),
        status: cleanString_(row.status),
        notes: cleanString_(row.notes)
      };
    });

  var result = {
    success: true,
    count: warnings.length,
    warnings: warnings
  };

  Logger.log(JSON.stringify(result, null, 2));
  return result;
}


/**
 * Accepts either:
 * - raw folder ID
 * - https://drive.google.com/drive/folders/<ID>
 * - https://drive.google.com/drive/u/0/folders/<ID>
 */
function extractDriveFolderId_(value) {
  var text = cleanString_(value);

  if (!text) {
    throw new Error("Folder URL / ID kosong.");
  }

  if (/^[a-zA-Z0-9_-]{10,}$/.test(text)) {
    return text;
  }

  var match = text.match(
    /\/folders\/([a-zA-Z0-9_-]+)/i
  );

  if (match && match[1]) {
    return match[1];
  }

  throw new Error(
    "Format Folder URL / ID tidak dikenali: " + text
  );
}


/**
 * Optional X-ray: prints full folder tree names + IDs.
 * Useful if the real hierarchy turns out different from Grade/Subject/Storage.
 *
 * It does NOT write FOLDER_ROUTING.
 */
function debugPrintCurriculumFolderTree() {
  var rootRef = cleanString_(CONFIG.CURRICULUM_ROOT_FOLDER);

  if (!rootRef) {
    throw new Error(
      "CONFIG.CURRICULUM_ROOT_FOLDER masih kosong."
    );
  }

  var rootFolder = DriveApp.getFolderById(
    extractDriveFolderId_(rootRef)
  );

  var output = [];

  walkDriveFolderTree_(
    rootFolder,
    0,
    output,
    4
  );

  Logger.log(output.join("\n"));

  return {
    success: true,
    lines: output.length,
    tree: output
  };
}


function walkDriveFolderTree_(folder, depth, output, maxDepth) {
  var indent = new Array(depth + 1).join("  ");

  output.push(
    indent +
    folder.getName() +
    " | " +
    folder.getId()
  );

  if (depth >= maxDepth) return;

  var children = folder.getFolders();

  while (children.hasNext()) {
    walkDriveFolderTree_(
      children.next(),
      depth + 1,
      output,
      maxDepth
    );
  }
}


function buildCascadeIndex_(resources) {
  var subjectMap = {};
  var chapterMap = {};

  resources.forEach(function(resource) {
    var targets = getTargetClasses_(resource.grade);

    targets.forEach(function(className) {
      var classKey = normalizeComparable_(className);

      if (!subjectMap[classKey]) subjectMap[classKey] = [];
      pushUniqueCaseInsensitive_(subjectMap[classKey], resource.subject);

      var subjectKey = classKey + "||" + normalizeComparable_(resource.subject);
      if (!chapterMap[subjectKey]) chapterMap[subjectKey] = [];
      pushUniqueCaseInsensitive_(chapterMap[subjectKey], resource.chapter);
    });
  });

  Object.keys(subjectMap).forEach(function(key) {
    subjectMap[key] = naturalSort_(subjectMap[key]);
  });

  Object.keys(chapterMap).forEach(function(key) {
    chapterMap[key] = naturalSort_(chapterMap[key]);
  });

  return {
    subjectsByClass: subjectMap,
    chaptersByClassSubject: chapterMap
  };
}

function readMasterResources_() {
  var sheet = getMasterSheet_();
  var data = sheet.getDataRange().getValues();

  if (!data || data.length < 2) {
    return [];
  }

  var normalizedHeaders =
    data[0].map(normalizeHeader_);

  var required = [
    "id",
    "grade",
    "subject",
    "chapter",
    "topic",
    "type",
    "link"
  ];

  required.forEach(function(key) {
    if (
      normalizedHeaders.indexOf(key) === -1
    ) {
      throw new Error(
        "Master database tidak memiliki kolom wajib: " +
        key
      );
    }
  });

  var resources = [];

  for (
    var i = 1;
    i < data.length;
    i++
  ) {
    var obj =
      rowToObject_(
        data[i],
        normalizedHeaders
      );

    if (!obj.id && !obj.link) {
      continue;
    }

    resources.push({
      id: cleanString_(obj.id),
      academicYear:
        normalizeAcademicYear_(
          obj.academicyear
        ),
      semester:
        normalizeSemester_(
          obj.semester
        ),
      grade: cleanString_(obj.grade),
      subject: cleanString_(obj.subject),
      chapter: cleanString_(obj.chapter),
      topic: cleanString_(obj.topic),
      taskName: cleanString_(obj.taskname),
      type: cleanString_(obj.type),
      link: cleanString_(obj.link),
      uploader: cleanString_(obj.uploader)
    });
  }

  return resources;
}

// ============================================================
// V3.7.2 — PORTAL APPROVAL REVISION WRITER
// ============================================================
// Shared spreadsheet tab, identical to V3.7.1 reader contract.
// A1:C1 = Revision | Updated_At | Complete_Coverage
// A2:C2 = opaque token | ISO UTC timestamp | FALSE until ALL MASTER
// writers (scanner, manual edits, etc.) are reliably instrumented.
//
// IMPORTANT: No revision is published from PENDING/REJECTED submissions
// or upload staging. Only appendToMaster_ calls this after appendRow.
// Do not use PropertiesService, because the reader is a separate script.
var NEO_ILMA_PORTAL_REVISION_SHEET_NAME_ = "NEO_ILMA_REVISION";

function getOrCreateNeoIlmaPortalRevisionSheet_() {
  var ss = getSpreadsheet_();
  var sheet = ss.getSheetByName(NEO_ILMA_PORTAL_REVISION_SHEET_NAME_);
  if (!sheet) sheet = ss.insertSheet(NEO_ILMA_PORTAL_REVISION_SHEET_NAME_);

  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, 3).setValues([[
      "Revision", "Updated_At", "Complete_Coverage"
    ]]);
  } else {
    // Fail safely rather than overwriting an unrelated sheet.
    var headers = sheet.getRange(1, 1, 1, 3).getValues()[0];
    if (
      String(headers[0]).trim() !== "Revision" ||
      String(headers[1]).trim() !== "Updated_At" ||
      String(headers[2]).trim() !== "Complete_Coverage"
    ) {
      throw new Error("Header NEO_ILMA_REVISION tidak sesuai kontrak V3.7.1.");
    }
  }

  if (sheet.getLastRow() < 2) {
    sheet.getRange(2, 1, 1, 3).setValues([["", "", false]]);
  }

  return sheet;
}

/**
 * Called AFTER a successful MASTER append, while the existing portal
 * ScriptLock is still held. A failed revision write MUST NOT turn an
 * already-committed approval into a retryable failure / duplicate.
 * The caller receives a warning, and we try to force coverage FALSE.
 *
 * This is NOT universal revision coverage yet; the scanner has its own
 * direct batch write path and manual edits remain out-of-scope.
 */
function publishNeoIlmaPortalRevisionAfterMasterCommit_() {
  var sheet = null;
  try {
    // Flush the MASTER write before publishing its marker.
    SpreadsheetApp.flush();
    sheet = getOrCreateNeoIlmaPortalRevisionSheet_();
    var now = new Date();
    var compact = Utilities.formatDate(now, "GMT", "yyyyMMdd_HHmmss_SSS");
    var nonce = String(Utilities.getUuid()).replace(/[^a-zA-Z0-9]/g, "").slice(0, 16);
    var revision = "r" + compact + "_" + nonce;

    // Deliberately touch ONLY columns A:B. C2 retains its existing
    // value (normally FALSE until scanner and manual edit are wired).
    sheet.getRange(2, 1, 1, 2).setValues([[
      revision,
      now.toISOString()
    ]]);
    SpreadsheetApp.flush();

    return { updated: true, revision: revision, warning: null };
  } catch (error) {
    var message = error && error.message ? error.message : String(error);
    // Fail closed if possible. Keep the portal approval successful because
    // the MASTER row has already been appended.
    try {
      if (!sheet) {
        sheet = getSpreadsheet_().getSheetByName(NEO_ILMA_PORTAL_REVISION_SHEET_NAME_);
      }
      if (sheet) {
        sheet.getRange(2, 3).setValue(false);
        SpreadsheetApp.flush();
      }
    } catch (ignore) {}
    try { Logger.log("NEO ILMA revision warning after MASTER commit: " + message); } catch (ignore2) {}
    return {
      updated: false,
      revision: null,
      warning: "MASTER berhasil ditulis, tetapi revisi gagal: " + message
    };
  }
}

/** Read-only smoke test in the Submission Portal Apps Script editor. */
function inspectNeoIlmaPortalRevisionTracker() {
  var ss = getSpreadsheet_();
  var sheet = ss.getSheetByName(NEO_ILMA_PORTAL_REVISION_SHEET_NAME_);
  if (!sheet || sheet.getLastRow() < 2) {
    return { exists: false, ready: false, reason: "tracker_missing" };
  }
  var data = sheet.getRange(2, 1, 1, 3).getValues()[0];
  var coverage = data[2] === true || String(data[2]).toLowerCase() === "true";
  return {
    exists: true,
    ready: coverage,
    revision: String(data[0] || ""),
    updatedAt: data[1] instanceof Date ? data[1].toISOString() : String(data[1] || ""),
    completeCoverage: coverage,
    reason: coverage ? null : "coverage_incomplete"
  };
}

function appendToMaster_(resource) {
  var sheet = getMasterSheet_();

  ensureMasterUploaderColumn_();

  var data =
    sheet.getDataRange().getValues();

  var headers =
    data[0].map(normalizeHeader_);

  var row =
    new Array(
      headers.length
    ).fill("");

  setRowValueByHeader_(
    row,
    headers,
    "id",
    resource.id
  );

  setRowValueByHeader_(
    row,
    headers,
    "grade",
    resource.grade
  );

  setRowValueByHeader_(
    row,
    headers,
    "subject",
    resource.subject
  );

  setRowValueByHeader_(
    row,
    headers,
    "chapter",
    resource.chapter
  );

  setRowValueByHeader_(
    row,
    headers,
    "topic",
    resource.topic
  );

  setRowValueByHeader_(
    row,
    headers,
    "taskname",
    resource.taskName
  );

  setRowValueByHeader_(
    row,
    headers,
    "type",
    resource.type
  );

  setRowValueByHeader_(
    row,
    headers,
    "link",
    resource.link
  );

  setRowValueByHeader_(
    row,
    headers,
    "uploader",
    resource.uploader
  );

  setRowValueByHeader_(
    row,
    headers,
    "academicyear",
    normalizeAcademicYear_(
      resource.academicYear
    )
  );

  setRowValueByHeader_(
    row,
    headers,
    "semester",
    normalizeSemester_(
      resource.semester
    )
  );

  // Only this append path is used by approveSubmission / approveAllPending.
  // The legacy scanner writes MASTER through a DIFFERENT batch path and
  // remains untracked until V3.7.3. Never set Complete_Coverage to TRUE here.
  sheet.appendRow(row);
  return publishNeoIlmaPortalRevisionAfterMasterCommit_();
}

function getTeacherNames_() {
  var lookupValues = getLookupValues_(CONFIG.TEACHER_HEADER_ALIASES);
  if (lookupValues.length > 0) return naturalSort_(uniqueCaseInsensitive_(lookupValues));

  return naturalSort_(
    uniqueCaseInsensitive_(
      readMasterResources_().map(function(r) { return r.uploader; })
    )
  );
}

function getLookupValues_(aliases) {
  var sheet = getSpreadsheet_().getSheetByName(CONFIG.LOOKUPS_SHEET);
  if (!sheet) return [];

  var data = sheet.getDataRange().getValues();
  if (!data || data.length < 2) return [];

  var headers = data[0].map(function(h) { return cleanString_(h); });
  var columnIndex = findHeaderAliasIndex_(headers, aliases);
  if (columnIndex === -1) return [];

  var values = [];
  for (var i = 1; i < data.length; i++) {
    var value = cleanString_(data[i][columnIndex]);
    if (value) values.push(value);
  }

  return uniqueCaseInsensitive_(values);
}

function validateTeacher_(teacherName) {
  var teachers = getTeacherNames_();
  if (teachers.length === 0) return { ok: true };

  var target = normalizeComparable_(teacherName);
  for (var i = 0; i < teachers.length; i++) {
    if (normalizeComparable_(teachers[i]) === target) return { ok: true };
  }

  return { ok: false, message: "Nama guru tidak ditemukan di daftar uploader." };
}

function normalizeSubmissionPayload_(payload) {
  payload = payload || {};

  var rawAcademicYear =
    cleanString_(payload.academicYear) ||
    getCurrentAcademicYear_();

  var rawSemester =
    cleanString_(payload.semester) ||
    getCurrentSemester_();

  return {
    uploader: cleanString_(payload.uploader),
    academicYear: normalizeAcademicYear_(rawAcademicYear),
    semester: normalizeSemester_(rawSemester),
    grade: formatGradeValue_(cleanString_(payload.grade)),
    subject: cleanString_(payload.subject),
    chapter: cleanString_(payload.chapter),
    topic: cleanString_(payload.topic),
    taskName: cleanString_(payload.taskName),
    type: cleanString_(payload.type),
    link: cleanString_(payload.link)
  };
}

function validateSubmissionMetadata_(payload) {
  if (!payload.uploader) {
    return { ok: false, message: "Pilih nama guru." };
  }

  if (!payload.academicYear) {
    return {
      ok: false,
      message: "Tahun ajaran belum diisi."
    };
  }

  if (!isValidAcademicYear_(payload.academicYear)) {
    return {
      ok: false,
      message:
        'Format Tahun Ajaran tidak valid. Gunakan format seperti "2026-2027".'
    };
  }

  if (!payload.semester) {
    return { ok: false, message: "Pilih Semester." };
  }

  if (!isValidSemester_(payload.semester)) {
    return { ok: false, message: "Semester harus 1 atau 2." };
  }

  if (!payload.grade) {
    return { ok: false, message: "Pilih kelas." };
  }

  if (!isValidGradeValue_(payload.grade)) {
    return { ok: false, message: "Nilai kelas tidak valid." };
  }

  if (!payload.subject) {
    return { ok: false, message: "Pilih mata pelajaran." };
  }

  if (!payload.chapter) {
    return { ok: false, message: "Isi atau pilih bab." };
  }

  if (!payload.topic) {
    return { ok: false, message: "Isi topik / sub-bab." };
  }

  if (!payload.taskName) {
    return { ok: false, message: "Isi nama tugas." };
  }

  if (!payload.type) {
    return { ok: false, message: "Pilih jenis file." };
  }

  return { ok: true };
}

function validateSubmission_(payload) {
  var metadataValidation = validateSubmissionMetadata_(payload);
  if (!metadataValidation.ok) return metadataValidation;

  if (!payload.link) return { ok: false, message: "Masukkan link resource." };
  if (!/^https?:\/\//i.test(payload.link)) {
    return { ok: false, message: "Link harus diawali http:// atau https://" };
  }

  return { ok: true };
}



// ============================================================
// ACADEMIC YEAR HELPERS
// ============================================================

function normalizeAcademicYear_(value) {
  var text = cleanString_(value)
    .replace(/\s+/g, "");

  if (!text) return "";

  var match = text.match(
    /^(\d{4})-(\d{4})$/
  );

  if (!match) return text;

  return match[1] + "-" + match[2];
}


function isValidAcademicYear_(value) {
  var normalized =
    normalizeAcademicYear_(value);

  var match = normalized.match(
    /^(\d{4})-(\d{4})$/
  );

  if (!match) return false;

  var start =
    parseInt(match[1], 10);

  var finish =
    parseInt(match[2], 10);

  if (
    isNaN(start) ||
    isNaN(finish)
  ) {
    return false;
  }

  return finish === start + 1;
}


function getPortalDateParts_() {
  var timezone = Session.getScriptTimeZone() || "Asia/Jakarta";
  var now = new Date();

  return {
    year: parseInt(Utilities.formatDate(now, timezone, "yyyy"), 10),
    month: parseInt(Utilities.formatDate(now, timezone, "M"), 10)
  };
}

function getCurrentAcademicYear_() {
  var parts = getPortalDateParts_();
  var startYear = parts.month >= 7 ? parts.year : parts.year - 1;
  return startYear + "-" + (startYear + 1);
}

function getCurrentSemester_() {
  var parts = getPortalDateParts_();
  return parts.month >= 7 ? "1" : "2";
}

function normalizeSemester_(value) {
  var text = cleanString_(value).toLowerCase().replace(/\s+/g, " ");
  if (!text) return "";

  if (text === "1" || text === "semester 1" || text === "semester1" || text === "ganjil") return "1";
  if (text === "2" || text === "semester 2" || text === "semester2" || text === "genap") return "2";

  return cleanString_(value);
}

function isValidSemester_(value) {
  var normalized = normalizeSemester_(value);
  return normalized === "1" || normalized === "2";
}

function getAcademicYearOptions_() {
  var values = [];
  var current = getCurrentAcademicYear_();

  if (isValidAcademicYear_(current)) values.push(current);

  readMasterResources_().forEach(function(resource) {
    var year = normalizeAcademicYear_(resource.academicYear);
    if (isValidAcademicYear_(year)) values.push(year);
  });

  return uniqueCaseInsensitive_(values).sort(function(a, b) {
    var aStart = parseInt(String(a).substring(0, 4), 10) || 0;
    var bStart = parseInt(String(b).substring(0, 4), 10) || 0;
    return bStart - aStart;
  });
}


function buildAcademicYearLinkKey_(
  academicYear,
  link
) {
  var year =
    normalizeAcademicYear_(
      academicYear
    );

  var linkKey =
    normalizeResourceLink_(link);

  if (!year || !linkKey) return "";

  return (
    normalizeComparable_(year) +
    "||" +
    linkKey
  );
}


/**
 * Safe backend-only smoke test.
 * It only verifies schema/config; it does NOT create a submission.
 */
function testAcademicYearBackend() {
  setupPortalSheets();

  var master = getMasterSheet_();
  var submissions = getSpreadsheet_().getSheetByName(CONFIG.SUBMISSIONS_SHEET);
  var masterHeaders = getNormalizedSheetHeaders_(master);
  var submissionHeaders = getNormalizedSheetHeaders_(submissions);

  var result = {
    success: true,
    currentAcademicYear: getCurrentAcademicYear_(),
    currentSemester: getCurrentSemester_(),
    currentAcademicYearIsValid: isValidAcademicYear_(getCurrentAcademicYear_()),
    currentSemesterIsValid: isValidSemester_(getCurrentSemester_()),
    masterHasAcademicYear: masterHeaders.indexOf("academicyear") !== -1,
    masterHasSemester: masterHeaders.indexOf("semester") !== -1,
    submissionsHasAcademicYear: submissionHeaders.indexOf("academicyear") !== -1,
    submissionsHasSemester: submissionHeaders.indexOf("semester") !== -1,
    academicYearOptions: getAcademicYearOptions_()
  };

  Logger.log(JSON.stringify(result, null, 2));
  return result;
}



// ============================================================
// AUTO NUMBERING TASK NAME
// ============================================================
function buildTopicSequenceRegistry_() {
  var registry = {};

  readMasterResources_().forEach(function(resource) {
    registerExistingTaskName_(registry, {
      academicYear: resource.academicYear,
      grade: resource.grade,
      subject: resource.subject,
      chapter: resource.chapter,
      topic: resource.topic,
      taskName: resource.taskName || resource.topic,
      type: resource.type
    });
  });

  var sheet = getSpreadsheet_().getSheetByName(CONFIG.SUBMISSIONS_SHEET);
  if (sheet && sheet.getLastRow() >= 2) {
    var data = sheet.getDataRange().getValues();
    var headers = data[0].map(normalizeHeader_);

    for (var i = 1; i < data.length; i++) {
      var obj = rowToObject_(data[i], headers);
      if (normalizeComparable_(obj.status) !== "pending") continue;

      registerExistingTaskName_(registry, {
        academicYear: obj.academicyear,
        grade: obj.grade,
        subject: obj.subject,
        chapter: obj.chapter,
        topic: obj.topic,
        taskName: obj.taskname || obj.topic,
        type: obj.type
      });
    }
  }

  return registry;
}

function registerExistingTaskName_(registry, resource) {
  var originalTaskName = cleanString_(resource.taskName);
  if (!originalTaskName) return;

  var baseTaskName = getBaseTaskName_(originalTaskName);
  var key = buildTaskSequenceKey_(
    resource.academicYear,
    resource.grade,
    resource.subject,
    resource.chapter,
    resource.topic,
    baseTaskName,
    resource.type
  );

  var sequenceNumber = getTaskSequenceNumber_(originalTaskName);
  if (!registry[key]) registry[key] = { maxNumber: 0 };
  if (sequenceNumber > registry[key].maxNumber) registry[key].maxNumber = sequenceNumber;
}

function allocateSequencedTopic_(resource, registry) {
  var baseTaskName = getBaseTaskName_(resource.taskName);
  if (!baseTaskName) return "";

  var key = buildTaskSequenceKey_(
    resource.academicYear,
    resource.grade,
    resource.subject,
    resource.chapter,
    resource.topic,
    baseTaskName,
    resource.type
  );

  var currentMax = registry[key] ? (registry[key].maxNumber || 0) : 0;
  var nextNumber = currentMax + 1;
  var finalTaskName = nextNumber <= 1 ? baseTaskName : baseTaskName + " #" + nextNumber;

  registry[key] = { maxNumber: nextNumber <= 1 ? 1 : nextNumber };
  return finalTaskName;
}

function getBaseTaskName_(taskName) {
  return cleanString_(taskName).replace(/\s+#\d+\s*$/i, "").trim();
}

function getTaskSequenceNumber_(taskName) {
  var text = cleanString_(taskName);
  var match = text.match(/\s+#(\d+)\s*$/i);
  if (!match) return 1;
  var number = parseInt(match[1], 10);
  return (!isNaN(number) && number >= 1) ? number : 1;
}

function buildTaskSequenceKey_(
  academicYear,
  grade,
  subject,
  chapter,
  topic,
  baseTaskName,
  type
) {
  return [
    normalizeComparable_(
      normalizeAcademicYear_(
        academicYear
      )
    ),
    normalizeComparable_(
      formatGradeValue_(grade)
    ),
    normalizeComparable_(subject),
    normalizeComparable_(chapter),
    normalizeComparable_(topic),
    normalizeComparable_(baseTaskName),
    normalizeComparable_(type)
  ].join("||");
}


function findDuplicateLink_(
  link,
  academicYear
) {
  var masterDuplicate =
    findDuplicateInMaster_(
      link,
      academicYear
    );

  if (masterDuplicate) {
    return {
      source: "MASTER",
      id: masterDuplicate.id
    };
  }

  var submissionDuplicate =
    findDuplicateInPendingSubmissions_(
      link,
      academicYear
    );

  if (submissionDuplicate) {
    return {
      source: "SUBMISSION",
      id: submissionDuplicate.submissionId
    };
  }

  return null;
}

function findDuplicateInMaster_(
  link,
  academicYear
) {
  var targetKey =
    buildAcademicYearLinkKey_(
      academicYear,
      link
    );

  if (!targetKey) return null;

  var resources =
    readMasterResources_();

  for (
    var i = 0;
    i < resources.length;
    i++
  ) {
    var resourceKey =
      buildAcademicYearLinkKey_(
        resources[i].academicYear,
        resources[i].link
      );

    if (
      resourceKey &&
      resourceKey === targetKey
    ) {
      return resources[i];
    }
  }

  return null;
}

function findDuplicateInPendingSubmissions_(
  link,
  academicYear
) {
  var targetKey =
    buildAcademicYearLinkKey_(
      academicYear,
      link
    );

  if (!targetKey) return null;

  var sheet =
    getSpreadsheet_().getSheetByName(
      CONFIG.SUBMISSIONS_SHEET
    );

  var data =
    sheet.getDataRange().getValues();

  if (data.length < 2) return null;

  var headers =
    data[0].map(normalizeHeader_);

  for (
    var i = 1;
    i < data.length;
    i++
  ) {
    var obj =
      rowToObject_(
        data[i],
        headers
      );

    if (
      normalizeComparable_(
        obj.status
      ) !== "pending"
    ) {
      continue;
    }

    var pendingKey =
      buildAcademicYearLinkKey_(
        obj.academicyear,
        obj.link
      );

    if (
      pendingKey &&
      pendingKey === targetKey
    ) {
      return {
        submissionId:
          cleanString_(
            obj.submissionid
          )
      };
    }
  }

  return null;
}

function getAllRegisteredLinkKeys_() {
  var map = {};

  readMasterResources_()
    .forEach(function(resource) {
      var key =
        buildAcademicYearLinkKey_(
          resource.academicYear,
          resource.link
        );

      if (key) {
        map[key] = true;
      }
    });

  var sheet =
    getSpreadsheet_().getSheetByName(
      CONFIG.SUBMISSIONS_SHEET
    );

  var data =
    sheet.getDataRange().getValues();

  if (data.length >= 2) {
    var headers =
      data[0].map(normalizeHeader_);

    for (
      var i = 1;
      i < data.length;
      i++
    ) {
      var obj =
        rowToObject_(
          data[i],
          headers
        );

      if (
        normalizeComparable_(
          obj.status
        ) !== "pending"
      ) {
        continue;
      }

      var key =
        buildAcademicYearLinkKey_(
          obj.academicyear,
          obj.link
        );

      if (key) {
        map[key] = true;
      }
    }
  }

  return map;
}

function normalizeResourceLink_(url) {
  var text = cleanString_(url);
  if (!text) return "";

  var idMatch = text.match(/[?&]id=([^&#]+)/i) || text.match(/\/d\/([^/]+)/i);
  if (idMatch && idMatch[1]) return "gdrive:" + idMatch[1];

  return text.replace(/#.*$/, "").replace(/\/+$/, "").toLowerCase();
}

function findSubmissionRow_(submissionId) {
  var sheet = getSpreadsheet_().getSheetByName(CONFIG.SUBMISSIONS_SHEET);
  var data = sheet.getDataRange().getValues();
  if (data.length < 2) return null;

  var headers = data[0].map(normalizeHeader_);

  for (var i = 1; i < data.length; i++) {
    var obj = rowToObject_(data[i], headers);
    if (normalizeComparable_(obj.submissionid) === normalizeComparable_(submissionId)) {
      return { rowNumber: i + 1, data: obj };
    }
  }

  return null;
}

function updateSubmissionReview_(rowNumber, status, reviewer, reviewNote, masterId) {
  var sheet = getSpreadsheet_().getSheetByName(CONFIG.SUBMISSIONS_SHEET);
  var headers = sheet.getRange(1, 1, 1, sheet.getLastColumn())
    .getValues()[0]
    .map(normalizeHeader_);

  setCellByHeader_(sheet, rowNumber, headers, "status", status);
  setCellByHeader_(sheet, rowNumber, headers, "reviewer", reviewer);
  setCellByHeader_(sheet, rowNumber, headers, "reviewnote", reviewNote);
  setCellByHeader_(sheet, rowNumber, headers, "masterid", masterId);
}

function serializeSubmission_(obj) {
  return {
    submissionId: cleanString_(obj.submissionid),
    timestamp: serializeDate_(obj.timestamp),
    uploader: cleanString_(obj.uploader),
    academicYear:
      normalizeAcademicYear_(
        obj.academicyear
      ),
    semester:
      normalizeSemester_(
        obj.semester
      ),
    grade: cleanString_(obj.grade),
    subject: cleanString_(obj.subject),
    chapter: cleanString_(obj.chapter),
    topic: cleanString_(obj.topic),
    taskName: cleanString_(obj.taskname),
    type: cleanString_(obj.type),
    link: cleanString_(obj.link),
    status: cleanString_(obj.status),
    reviewer: cleanString_(obj.reviewer),
    reviewNote: cleanString_(obj.reviewnote),
    masterId: cleanString_(obj.masterid),
    source: cleanString_(obj.source),
    originalFileName: cleanString_(obj.originalfilename),
    driveFileId: cleanString_(obj.drivefileid),
    driveFolderId: cleanString_(obj.drivefolderid),
    mimeType: cleanString_(obj.mimetype),
    fileSize: Number(obj.filesize) || 0
  };
}

function createSubmissionId_() {
  var stamp = Utilities.formatDate(
    new Date(),
    Session.getScriptTimeZone() || "Asia/Jakarta",
    "yyyyMMdd-HHmmss"
  );

  var suffix = Utilities.getUuid().replace(/-/g, "").substring(0, 6).toUpperCase();
  return "S-" + stamp + "-" + suffix;
}

function generateNextMasterId_() {
  var resources = readMasterResources_();
  var prefix = CONFIG.MASTER_ID_PREFIX;
  var maxNumber = 0;

  var escapedPrefix = prefix.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  var regex = new RegExp("^" + escapedPrefix + "(\\d+)$", "i");

  resources.forEach(function(resource) {
    var match = cleanString_(resource.id).match(regex);
    if (match) {
      var number = parseInt(match[1], 10);
      if (!isNaN(number) && number > maxNumber) maxNumber = number;
    }
  });

  return prefix + padNumber_(maxNumber + 1, CONFIG.MASTER_ID_DIGITS);
}

function getTargetClasses_(gradeValue) {
  var text = cleanString_(gradeValue);
  if (!text) return [];

  return text
    .split(/\s+[-–—]\s+/)
    .map(function(value) { return formatSingleClassName_(value); })
    .filter(function(value) { return !!value; });
}

function formatGradeValue_(gradeValue) {
  return getTargetClasses_(gradeValue).join(" - ");
}

function formatSingleClassName_(value) {
  var text = cleanString_(value).replace(/\s+/g, " ");
  var match = text.match(/^(\d+)\s+(inter|mq|ae)$/i);
  if (!match) return text;

  var number = match[1];
  var program = match[2].toLowerCase();

  if (program === "inter") return number + " Inter";
  if (program === "mq") return number + " MQ";
  if (program === "ae") return number + " AE";
  return text;
}

function isValidGradeValue_(gradeValue) {
  var target = normalizeComparable_(formatGradeValue_(gradeValue));

  for (var i = 0; i < GRADE_OPTIONS.length; i++) {
    if (normalizeComparable_(formatGradeValue_(GRADE_OPTIONS[i])) === target) return true;
  }

  return false;
}

function normalizeHeader_(header) {
  var text = cleanString_(header).toLowerCase().replace(/\s+/g, " ");

  if (text === "id") return "id";
  if (text === "grade" || text === "kelas" || text === "class") return "grade";
  if (text === "subject" || text === "mata pelajaran" || text === "matapelajaran" || text === "mapel") return "subject";
  if (text === "chapter" || text === "bab") return "chapter";
  if (text === "topic" || text === "topik" || text === "sub-bab" || text === "sub bab" || text === "subbab") return "topic";
  if (text === "task_name" || text === "task name" || text === "taskname" || text === "nama tugas" || text === "judul tugas") return "taskname";
  if (text === "type" || text === "tipe" || text === "jenis file" || text === "jenis" || text === "format") return "type";
  if (text === "link" || text === "url") return "link";
  if (text === "uploader" || text === "teacher" || text === "guru" || text === "nama guru" || text === "nama pengajar") return "uploader";
  if (
    text === "academic_year" ||
    text === "academic year" ||
    text === "academicyear" ||
    text === "tahun ajaran" ||
    text === "tahun_ajaran"
  ) return "academicyear";
  if (text === "semester" || text === "sem") return "semester";
  if (text === "submissionid" || text === "submission id") return "submissionid";
  if (text === "timestamp") return "timestamp";
  if (text === "status") return "status";
  if (text === "reviewer") return "reviewer";
  if (text === "reviewnote" || text === "review note") return "reviewnote";
  if (text === "masterid" || text === "master id") return "masterid";

  // Upload routing
  if (text === "route_id" || text === "route id" || text === "routeid") return "routeid";
  if (text === "storage_category" || text === "storage category" || text === "storagecategory") return "storagecategory";
  if (text === "upload_mode" || text === "upload mode" || text === "uploadmode") return "uploadmode";
  if (text === "folder_id" || text === "folder id" || text === "folderid") return "folderid";
  if (text === "folder_url" || text === "folder url" || text === "folderurl") return "folderurl";
  if (text === "active" || text === "aktif") return "active";
  if (text === "notes" || text === "note" || text === "catatan") return "notes";

  // File-upload metadata in SUBMISSIONS
  if (text === "source" || text === "sumber") return "source";
  if (text === "original_file_name" || text === "original file name" || text === "originalfilename") return "originalfilename";
  if (text === "drive_file_id" || text === "drive file id" || text === "drivefileid") return "drivefileid";
  if (text === "drive_folder_id" || text === "drive folder id" || text === "drivefolderid") return "drivefolderid";
  if (text === "mime_type" || text === "mime type" || text === "mimetype") return "mimetype";
  if (text === "file_size" || text === "file size" || text === "filesize") return "filesize";

  // Folder scanner preview
  if (text === "scan_row" || text === "scan row" || text === "scanrow") return "scanrow";
  if (text === "folder_name" || text === "folder name" || text === "foldername") return "foldername";
  if (text === "relative_path" || text === "relative path" || text === "relativepath") return "relativepath";

  // Legacy migration preview
  if (text === "route_folder_id" || text === "route folder id" || text === "routefolderid") return "routefolderid";
  if (text === "file_id" || text === "file id" || text === "fileid") return "fileid";
  if (text === "file_name" || text === "file name" || text === "filename") return "filename";
  if (text === "owner_email" || text === "owner email" || text === "owneremail") return "owneremail";
  if (text === "source_mode" || text === "source mode" || text === "sourcemode") return "sourcemode";
  if (text === "detection_info" || text === "detection info" || text === "detectioninfo") return "detectioninfo";

  return text;
}

function getSpreadsheet_() {
  if (CONFIG.SPREADSHEET_ID && String(CONFIG.SPREADSHEET_ID).trim() !== "") {
    return SpreadsheetApp.openById(String(CONFIG.SPREADSHEET_ID).trim());
  }

  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    throw new Error("Spreadsheet tidak ditemukan. Isi CONFIG.SPREADSHEET_ID untuk standalone Apps Script.");
  }

  return ss;
}

function getMasterSheet_() {
  var ss = getSpreadsheet_();
  var sheet = ss.getSheetByName(CONFIG.MASTER_SHEET);
  if (sheet) return sheet;

  var firstSheet = ss.getSheets()[0];
  if (!firstSheet) throw new Error("Master resource sheet tidak ditemukan.");
  return firstSheet;
}

function ensureSheetWithHeaders_(ss, sheetName, headers) {
  var sheet = ss.getSheetByName(sheetName);
  if (!sheet) sheet = ss.insertSheet(sheetName);

  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    sheet.setFrozenRows(1);
    return sheet;
  }

  var existingHeaders = sheet
    .getRange(1, 1, 1, Math.max(sheet.getLastColumn(), headers.length))
    .getValues()[0]
    .map(normalizeHeader_);

  headers.forEach(function(header) {
    var normalized = normalizeHeader_(header);
    if (existingHeaders.indexOf(normalized) === -1) {
      var nextColumn = sheet.getLastColumn() + 1;
      sheet.getRange(1, nextColumn).setValue(header);
      existingHeaders.push(normalized);
    }
  });

  sheet.setFrozenRows(1);
  return sheet;
}

function ensureMasterUploaderColumn_() {
  var sheet =
    getMasterSheet_();

  if (sheet.getLastRow() === 0) {
    throw new Error(
      "Master sheet kosong. Buat header " +
      "ID | Grade | Subject | Chapter | Topic | Task_Name | Type | Link | Uploader | Academic_Year | Semester terlebih dahulu."
    );
  }

  var headers =
    sheet
      .getRange(
        1,
        1,
        1,
        sheet.getLastColumn()
      )
      .getValues()[0]
      .map(normalizeHeader_);

  if (
    headers.indexOf(
      "uploader"
    ) === -1
  ) {
    sheet
      .getRange(
        1,
        sheet.getLastColumn() + 1
      )
      .setValue("Uploader");

    headers.push("uploader");
  }

  if (
    headers.indexOf(
      "academicyear"
    ) === -1
  ) {
    sheet
      .getRange(
        1,
        sheet.getLastColumn() + 1
      )
      .setValue("Academic_Year");

    headers.push("academicyear");
  }

  if (headers.indexOf("semester") === -1) {
    sheet
      .getRange(
        1,
        sheet.getLastColumn() + 1
      )
      .setValue("Semester");
  }
}

function getNormalizedSheetHeaders_(sheet) {
  if (!sheet || sheet.getLastColumn() < 1) return [];

  return sheet
    .getRange(1, 1, 1, sheet.getLastColumn())
    .getValues()[0]
    .map(normalizeHeader_);
}

function buildRowFromObject_(normalizedHeaders, data) {
  return normalizedHeaders.map(function(key) {
    return Object.prototype.hasOwnProperty.call(data, key)
      ? data[key]
      : "";
  });
}

function rowToObject_(row, normalizedHeaders) {
  var obj = {};
  for (var i = 0; i < normalizedHeaders.length; i++) {
    var key = normalizedHeaders[i];
    if (!key) continue;
    obj[key] = row[i];
  }
  return obj;
}

function setRowValueByHeader_(row, headers, key, value) {
  var index = headers.indexOf(key);
  if (index !== -1) row[index] = value;
}

function setCellByHeader_(sheet, rowNumber, headers, key, value) {
  var index = headers.indexOf(key);
  if (index === -1) throw new Error("Kolom tidak ditemukan: " + key);
  sheet.getRange(rowNumber, index + 1).setValue(value);
}

function findHeaderAliasIndex_(headers, aliases) {
  var normalizedAliases = aliases.map(normalizeComparable_);
  for (var i = 0; i < headers.length; i++) {
    if (normalizedAliases.indexOf(normalizeComparable_(headers[i])) !== -1) return i;
  }
  return -1;
}

function verifyAdminPin_(pin) {
  var configured = String(CONFIG.ADMIN_PIN || "");
  if (!configured) throw new Error("Admin Review belum diaktifkan.");
  if (String(pin || "") !== configured) throw new Error("PIN admin salah.");
}

function logAction_(action, submissionId, uploader, details) {
  var sheet = getSpreadsheet_().getSheetByName(CONFIG.LOG_SHEET);
  if (!sheet) return;
  sheet.appendRow([new Date(), action, submissionId || "", uploader || "", details || ""]);
}

function cleanString_(value) {
  if (value === null || value === undefined) return "";
  return String(value).trim();
}

function normalizeComparable_(value) {
  return cleanString_(value).replace(/\s+/g, " ").toLowerCase();
}

function uniqueCaseInsensitive_(values) {
  var seen = {};
  var result = [];

  (values || []).forEach(function(value) {
    var cleaned = cleanString_(value);
    if (!cleaned) return;
    var key = normalizeComparable_(cleaned);
    if (!seen[key]) {
      seen[key] = true;
      result.push(cleaned);
    }
  });

  return result;
}

function pushUniqueCaseInsensitive_(array, value) {
  var cleaned = cleanString_(value);
  if (!cleaned) return;

  var key = normalizeComparable_(cleaned);
  for (var i = 0; i < array.length; i++) {
    if (normalizeComparable_(array[i]) === key) return;
  }
  array.push(cleaned);
}

function naturalSort_(values) {
  return (values || []).slice().sort(function(a, b) {
    return String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: "base" });
  });
}

function padNumber_(number, digits) {
  var text = String(number);
  while (text.length < digits) text = "0" + text;
  return text;
}

function serializeDate_(value) {
  if (value instanceof Date) {
    return Utilities.formatDate(
      value,
      Session.getScriptTimeZone() || "Asia/Jakarta",
      "yyyy-MM-dd HH:mm:ss"
    );
  }
  return cleanString_(value);
}

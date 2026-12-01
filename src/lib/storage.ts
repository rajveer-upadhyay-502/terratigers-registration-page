import fs from "fs";
import os from "os";
import path from "path";
import { Readable } from "stream";
import { google, sheets_v4 } from "googleapis";
import { APP_CONFIG } from "./config";
import {
  RegistrationRecord,
  RegistrationFormData,
  RegistrationStatus,
  ParticipantSex,
  BloodGroup,
  FuelType,
  RallyCategory,
} from "@/types";

const FILES_SHEET_TITLE = "_Files";
const SHEET_CHUNK_SIZE = 45000; // Google Sheets cell limit is 50,000 chars

const SHEET_HEADERS = [
  "ID",
  "Created At",
  "Status",
  "Full Name",
  "Email",
  "Phone",
  "Age",
  "Sex",
  "DOB",
  "Blood Group",
  "Medical Issues",
  "Medication",
  "Emergency Contact Name",
  "Emergency Contact Relation",
  "Emergency Contact Number",
  "Vehicle Name",
  "Plate Number",
  "Fuel Type",
  "Displacement",
  "Category",
  "Driving License Number",
  "Driving License Document",
  "Insurance Policy Number",
  "Insurance Expiry Date",
  "Insurance Document",
  "UTR / Transaction ID",
  "Paid Amount",
  "Paid At",
  "Rejection Reason",
  "Admin Notes",
  "Verified At",
  "Payment Screenshot",
];

// In-memory fallback cache for serverless runtimes when local FS is read-only and Sheets is unconfigured
let memoryCache: RegistrationRecord[] = [];
const memoryFiles = new Map<string, { buffer: Buffer; mimeType: string; fileName: string }>();

function getWritableDataDir(): string {
  const localDataDir = path.join(process.cwd(), "data");
  try {
    if (!fs.existsSync(localDataDir)) {
      fs.mkdirSync(localDataDir, { recursive: true });
    }
    fs.accessSync(localDataDir, fs.constants.W_OK);
    return localDataDir;
  } catch {
    const tmpDataDir = path.join(os.tmpdir(), "terratigers-data");
    try {
      if (!fs.existsSync(tmpDataDir)) {
        fs.mkdirSync(tmpDataDir, { recursive: true });
      }
    } catch {
      // Ignore
    }
    return tmpDataDir;
  }
}

function getWritableUploadsDir(): { dir: string; isPublic: boolean } {
  const localUploadsDir = path.join(process.cwd(), "public", "uploads");
  try {
    if (!fs.existsSync(localUploadsDir)) {
      fs.mkdirSync(localUploadsDir, { recursive: true });
    }
    fs.accessSync(localUploadsDir, fs.constants.W_OK);
    return { dir: localUploadsDir, isPublic: true };
  } catch {
    const tmpUploadsDir = path.join(os.tmpdir(), "terratigers-uploads");
    try {
      if (!fs.existsSync(tmpUploadsDir)) {
        fs.mkdirSync(tmpUploadsDir, { recursive: true });
      }
    } catch {
      // Ignore
    }
    return { dir: tmpUploadsDir, isPublic: false };
  }
}

function readLocalRegistrations(): RegistrationRecord[] {
  try {
    const dataFile = path.join(getWritableDataDir(), "registrations.json");
    if (fs.existsSync(dataFile)) {
      const raw = fs.readFileSync(dataFile, "utf-8");
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        memoryCache = parsed as RegistrationRecord[];
        return memoryCache;
      }
    }
  } catch (err) {
    console.error("[Local Read Error]:", err);
  }
  return memoryCache;
}

function writeLocalRegistrations(list: RegistrationRecord[]) {
  memoryCache = list;
  try {
    const dataDir = getWritableDataDir();
    const dataFile = path.join(dataDir, "registrations.json");
    fs.writeFileSync(dataFile, JSON.stringify(list, null, 2), "utf-8");
  } catch (err) {
    console.error("[Local Write Warning - non-fatal]:", err);
  }
}

// Check if Google Cloud Service Account is active
export function isGoogleConfigured(): boolean {
  return Boolean(
    APP_CONFIG.google.serviceAccountEmail &&
      APP_CONFIG.google.privateKey &&
      APP_CONFIG.google.sheetId
  );
}

// Google Service Account Auth Client
function getGoogleAuth() {
  if (!isGoogleConfigured()) return null;
  return new google.auth.JWT({
    email: APP_CONFIG.google.serviceAccountEmail,
    key: APP_CONFIG.google.privateKey,
    scopes: [
      "https://www.googleapis.com/auth/spreadsheets",
      "https://www.googleapis.com/auth/drive",
    ],
  });
}

// Optional OAuth2 User Auth Client (for personal Google Drive uploads)
function getGoogleOAuthDriveClient() {
  const { oauthClientId, oauthClientSecret, oauthRefreshToken } = APP_CONFIG.google;
  if (!oauthClientId || !oauthClientSecret || !oauthRefreshToken) return null;
  const oauth2Client = new google.auth.OAuth2(oauthClientId, oauthClientSecret);
  oauth2Client.setCredentials({ refresh_token: oauthRefreshToken });
  return google.drive({ version: "v3", auth: oauth2Client });
}

// Ensure first sheet has >= 35 columns and optional hidden _Files tab exists
async function ensureSpreadsheetStructure(
  sheets: sheets_v4.Sheets,
  spreadsheetId: string,
  ensureFilesTab = false
): Promise<string> {
  const meta = await sheets.spreadsheets.get({
    spreadsheetId,
    fields: "sheets.properties",
  });

  const sheetList = meta.data.sheets || [];
  const firstSheet = sheetList[0]?.properties;
  const firstSheetTitle = firstSheet?.title || "Sheet1";

  const requests: sheets_v4.Schema$Request[] = [];

  if (firstSheet && (firstSheet.gridProperties?.columnCount || 0) < 35) {
    requests.push({
      updateSheetProperties: {
        properties: {
          sheetId: firstSheet.sheetId,
          gridProperties: {
            columnCount: 35,
            rowCount: Math.max(firstSheet.gridProperties?.rowCount || 1000, 1000),
          },
        },
        fields: "gridProperties(columnCount,rowCount)",
      },
    });
  }

  if (ensureFilesTab) {
    const hasFilesTab = sheetList.some((s) => s.properties?.title === FILES_SHEET_TITLE);
    if (!hasFilesTab) {
      requests.push({
        addSheet: {
          properties: {
            title: FILES_SHEET_TITLE,
            hidden: true,
            gridProperties: {
              rowCount: 1000,
              columnCount: 120,
            },
          },
        },
      });
    }
  }

  if (requests.length > 0) {
    await sheets.spreadsheets.batchUpdate({
      spreadsheetId,
      requestBody: { requests },
    });
  }

  return firstSheetTitle;
}

function rowToRecord(row: string[]): RegistrationRecord {
  const paidAmountRaw = row[26] || "";
  const paidAmountNum = parseInt(String(paidAmountRaw).replace(/[^0-9]/g, ""), 10) || 0;
  const utr = (row[25] || "").trim();
  const paidAt = (row[27] || "").trim();
  const paymentScreenshotUrl = (row[31] || "").trim();

  return {
    id: (row[0] || "").trim(),
    createdAt: (row[1] || new Date().toISOString()).trim(),
    status: ((row[2] || "PENDING_VERIFICATION").trim() as RegistrationStatus),
    name: (row[3] || "").trim(),
    email: (row[4] || "").trim().toLowerCase(),
    phone: (row[5] || "").trim(),
    age: parseInt(row[6] || "18", 10) || 18,
    sex: ((row[7] || "Male").trim() as ParticipantSex),
    dob: (row[8] || "").trim(),
    bloodGroup: ((row[9] || "O+").trim() as BloodGroup),
    medicalIssues: (row[10] || "None").trim(),
    medication: (row[11] || "None").trim(),
    emergencyContactName: (row[12] || "").trim(),
    emergencyContactRelation: (row[13] || "").trim(),
    emergencyContactNumber: (row[14] || "").trim(),
    vehicleName: (row[15] || "").trim(),
    vehiclePlateNumber: (row[16] || "").trim().toUpperCase(),
    fuelType: ((row[17] || "Diesel").trim() as FuelType),
    displacement: (row[18] || "").trim(),
    category: ((row[19] || "R1").trim() as RallyCategory),
    drivingLicenseNumber: (row[20] || "").trim().toUpperCase(),
    drivingLicenseFileUrl: (row[21] || "").trim(),
    insurancePolicyNumber: (row[22] || "").trim().toUpperCase(),
    insuranceExpiryDate: (row[23] || "").trim(),
    insuranceFileUrl: (row[24] || "").trim(),
    rejectionReason: row[28] ? row[28].trim() : undefined,
    adminNotes: row[29] ? row[29].trim() : undefined,
    verifiedAt: row[30] ? row[30].trim() : undefined,
    paymentDetails:
      utr || paidAmountNum > 0 || paymentScreenshotUrl
        ? {
            utrNumber: utr,
            paidAmount: paidAmountNum,
            paidAt: paidAt || new Date().toISOString(),
            paymentScreenshotUrl: paymentScreenshotUrl || undefined,
          }
        : undefined,
  };
}

function recordToRow(record: RegistrationRecord): (string | number)[] {
  return [
    record.id,
    record.createdAt,
    record.status,
    record.name,
    record.email,
    record.phone,
    record.age,
    record.sex,
    record.dob,
    record.bloodGroup,
    record.medicalIssues || "None",
    record.medication || "None",
    record.emergencyContactName,
    record.emergencyContactRelation,
    record.emergencyContactNumber,
    record.vehicleName,
    record.vehiclePlateNumber,
    record.fuelType,
    record.displacement,
    record.category,
    record.drivingLicenseNumber,
    record.drivingLicenseFileUrl,
    record.insurancePolicyNumber,
    record.insuranceExpiryDate,
    record.insuranceFileUrl,
    record.paymentDetails?.utrNumber || "",
    record.paymentDetails?.paidAmount ? `INR ${record.paymentDetails.paidAmount}` : "",
    record.paymentDetails?.paidAt || "",
    record.rejectionReason || "",
    record.adminNotes || "",
    record.verifiedAt || "",
    record.paymentDetails?.paymentScreenshotUrl || "",
  ];
}

// Read all rows directly from Google Sheets
async function readFromGoogleSheet(): Promise<RegistrationRecord[] | null> {
  const auth = getGoogleAuth();
  if (!auth || !APP_CONFIG.google.sheetId) return null;

  try {
    const sheets = google.sheets({ version: "v4", auth });
    const res = await sheets.spreadsheets.values.get({
      spreadsheetId: APP_CONFIG.google.sheetId,
      range: "A:AF",
    });

    const rows = res.data.values || [];
    if (rows.length === 0) return [];

    const startIndex = rows[0]?.[0]?.toString().trim().toUpperCase() === "ID" ? 1 : 0;
    const records = rows
      .slice(startIndex)
      .filter((r) => r && r[0] && String(r[0]).trim() !== "")
      .map((r) => rowToRecord(r.map((cell) => String(cell ?? ""))));

    records.sort(
      (a, b) =>
        (new Date(b.createdAt).getTime() || 0) - (new Date(a.createdAt).getTime() || 0)
    );
    writeLocalRegistrations(records);
    return records;
  } catch (err) {
    console.error("[Google Sheets Read Error]:", err);
    return null;
  }
}

// Save file binary (as base64 chunks) into hidden _Files tab in Google Sheets
async function saveFileToSheetStore(
  fileKey: string,
  fileName: string,
  mimeType: string,
  rawBase64: string
): Promise<boolean> {
  const auth = getGoogleAuth();
  if (!auth || !APP_CONFIG.google.sheetId) return false;

  try {
    const sheets = google.sheets({ version: "v4", auth });
    const sheetId = APP_CONFIG.google.sheetId;
    await ensureSpreadsheetStructure(sheets, sheetId, true);

    const chunks: string[] = [];
    for (let i = 0; i < rawBase64.length; i += SHEET_CHUNK_SIZE) {
      chunks.push(rawBase64.slice(i, i + SHEET_CHUNK_SIZE));
    }

    const existing = await sheets.spreadsheets.values.get({
      spreadsheetId: sheetId,
      range: `${FILES_SHEET_TITLE}!A:A`,
    });
    const rows = existing.data.values || [];
    const targetRow = rows.length + 1;

    const row = [fileKey, fileName, mimeType, new Date().toISOString(), ...chunks];
    const lastColLetter = (colNum: number) => {
      let s = "";
      let n = colNum;
      while (n > 0) {
        const m = (n - 1) % 26;
        s = String.fromCharCode(65 + m) + s;
        n = Math.floor((n - m) / 26);
      }
      return s;
    };

    const endCol = lastColLetter(row.length);
    await sheets.spreadsheets.values.update({
      spreadsheetId: sheetId,
      range: `${FILES_SHEET_TITLE}!A${targetRow}:${endCol}${targetRow}`,
      valueInputOption: "RAW",
      requestBody: { values: [row] },
    });

    return true;
  } catch (err) {
    console.error("[Sheet File Store Error]:", err);
    return false;
  }
}

// Retrieve stored file from memory, Google Sheet _Files tab, or local/tmp disk
export async function getStoredFile(
  fileKey: string
): Promise<{ buffer: Buffer; mimeType: string; fileName: string } | null> {
  // 1. Check in-memory cache
  const mem = memoryFiles.get(fileKey);
  if (mem) return mem;

  // 2. Check local public/uploads or os.tmpdir uploads
  const candidates = [
    path.join(process.cwd(), "public", "uploads", fileKey),
    path.join(os.tmpdir(), "terratigers-uploads", fileKey),
  ];
  for (const p of candidates) {
    try {
      if (fs.existsSync(p)) {
        const buffer = fs.readFileSync(p);
        const ext = path.extname(fileKey).toLowerCase();
        const mimeType =
          ext === ".pdf"
            ? "application/pdf"
            : ext === ".png"
              ? "image/png"
              : ext === ".webp"
                ? "image/webp"
                : "image/jpeg";
        return { buffer, mimeType, fileName: fileKey };
      }
    } catch {
      // Ignore
    }
  }

  // 3. Check Google Sheet _Files tab
  const auth = getGoogleAuth();
  if (auth && APP_CONFIG.google.sheetId) {
    try {
      const sheets = google.sheets({ version: "v4", auth });
      const res = await sheets.spreadsheets.values.get({
        spreadsheetId: APP_CONFIG.google.sheetId,
        range: `${FILES_SHEET_TITLE}!A:DZ`,
      });
      const rows = res.data.values || [];
      const match = rows.find((r) => r && r[0] === fileKey);
      if (match) {
        const fileName = String(match[1] || fileKey);
        const mimeType = String(match[2] || "application/octet-stream");
        const base64 = match.slice(4).join("");
        const buffer = Buffer.from(base64, "base64");
        const result = { buffer, mimeType, fileName };
        memoryFiles.set(fileKey, result);
        return result;
      }
    } catch (err) {
      console.error("[Sheet File Retrieve Error]:", err);
    }
  }

  return null;
}

// Upload via Google Apps Script Web App (supports personal Google Drive folders)
async function uploadViaAppsScript(
  fileName: string,
  mimeType: string,
  rawBase64: string
): Promise<string | null> {
  const webhookUrl = APP_CONFIG.google.driveWebhookUrl;
  if (!webhookUrl) return null;

  try {
    const res = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fileName,
        mimeType,
        base64: rawBase64,
        folderId: APP_CONFIG.google.driveFolderId,
      }),
      redirect: "follow",
    });

    const text = await res.text();
    const data = JSON.parse(text);
    if (data.success && (data.webViewLink || data.fileId)) {
      return (
        data.webViewLink ||
        `https://drive.google.com/file/d/${data.fileId}/view`
      );
    }
    console.error("[Apps Script Upload Error]:", data);
  } catch (err) {
    console.error("[Apps Script Request Failed]:", err);
  }
  return null;
}

// Helper: Upload file to Google Drive, Sheet _Files fallback, or local uploads
export async function uploadFile(
  base64Data: string,
  fileName: string,
  participantId: string,
  originUrl?: string
): Promise<string> {
  const matches = base64Data.match(/^data:([^;]+);base64,(.+)$/);
  const mimeType = matches ? matches[1] : "application/octet-stream";
  const rawBase64 = matches ? matches[2] : base64Data;
  const buffer = Buffer.from(rawBase64, "base64");

  const sanitizedFileName = `${participantId}_${Date.now()}_${fileName.replace(/[^a-zA-Z0-9.-]/g, "_")}`;
  memoryFiles.set(sanitizedFileName, { buffer, mimeType, fileName: sanitizedFileName });

  // 1. Try Apps Script Webhook (best for personal Google Drive folders)
  const appsScriptUrl = await uploadViaAppsScript(sanitizedFileName, mimeType, rawBase64);
  if (appsScriptUrl) return appsScriptUrl;

  // 2. Try Google OAuth2 Drive Client or Service Account Drive Client
  const oauthDrive = getGoogleOAuthDriveClient();
  const saAuth = getGoogleAuth();
  const driveClients = [
    ...(oauthDrive ? [oauthDrive] : []),
    ...(saAuth ? [google.drive({ version: "v3", auth: saAuth })] : []),
  ];

  if (APP_CONFIG.google.driveFolderId) {
    for (const drive of driveClients) {
      try {
        const stream = new Readable();
        stream.push(buffer);
        stream.push(null);

        const response = await drive.files.create({
          requestBody: {
            name: sanitizedFileName,
            parents: [APP_CONFIG.google.driveFolderId],
          },
          media: {
            mimeType,
            body: stream,
          },
          supportsAllDrives: true,
          fields: "id, webViewLink, webContentLink",
        });

        const fileId = response.data.id;
        if (fileId) {
          try {
            await drive.permissions.create({
              fileId,
              supportsAllDrives: true,
              requestBody: {
                role: "reader",
                type: "anyone",
              },
            });
          } catch (permErr) {
            console.warn("[Google Drive Permission Warning]:", permErr);
          }
        }

        return (
          response.data.webViewLink ||
          response.data.webContentLink ||
          `https://drive.google.com/file/d/${fileId}/view`
        );
      } catch (err: any) {
        console.warn("[Google Drive Upload Fallback]:", err?.message || err);
      }
    }
  }

  // 3. Save locally if writable (helps local dev speed)
  try {
    const { dir } = getWritableUploadsDir();
    fs.writeFileSync(path.join(dir, sanitizedFileName), buffer);
  } catch {
    // Non-fatal on read-only serverless
  }

  // 4. Persist file chunks in Google Sheet _Files tab so website (/api/files/[id]) serves it reliably on Vercel
  if (isGoogleConfigured()) {
    const savedInSheet = await saveFileToSheetStore(
      sanitizedFileName,
      sanitizedFileName,
      mimeType,
      rawBase64
    );
    if (savedInSheet) {
      const apiPath = `/api/files/${encodeURIComponent(sanitizedFileName)}`;
      return originUrl ? `${originUrl}${apiPath}` : apiPath;
    }
  }

  // 5. Fallback API path
  const apiPath = `/api/files/${encodeURIComponent(sanitizedFileName)}`;
  return originUrl ? `${originUrl}${apiPath}` : apiPath;
}

// Read all registrations (Google Sheets primary when configured, local fallback)
export async function getAllRegistrations(): Promise<RegistrationRecord[]> {
  if (isGoogleConfigured()) {
    const sheetRecords = await readFromGoogleSheet();
    if (sheetRecords !== null) {
      return sheetRecords;
    }
  }
  return readLocalRegistrations();
}

// Append or update row in Google Sheets
async function syncToGoogleSheet(record: RegistrationRecord): Promise<void> {
  const auth = getGoogleAuth();
  if (!auth || !APP_CONFIG.google.sheetId) return;

  try {
    const sheets = google.sheets({ version: "v4", auth });
    const sheetId = APP_CONFIG.google.sheetId;
    const sheetTitle = await ensureSpreadsheetStructure(sheets, sheetId, false);

    // Ensure every header cell A1:AF1 matches expected schema (prevents blank-column table splits)
    const headerCheck = await sheets.spreadsheets.values.get({
      spreadsheetId: sheetId,
      range: `${sheetTitle}!A1:AF1`,
    });

    const headerRow = headerCheck.data.values?.[0] || [];
    const headersMatch = SHEET_HEADERS.every((h, idx) => headerRow[idx] === h);
    if (!headersMatch) {
      await sheets.spreadsheets.values.update({
        spreadsheetId: sheetId,
        range: `${sheetTitle}!A1:AF1`,
        valueInputOption: "RAW",
        requestBody: { values: [SHEET_HEADERS] },
      });
    }

    const row = recordToRow(record);

    // Read all populated rows across A:AF so explicit row updates never shift columns
    const allRows = await sheets.spreadsheets.values.get({
      spreadsheetId: sheetId,
      range: `${sheetTitle}!A:AF`,
    });

    const existingRows = allRows.data.values || [];
    const rowIndex = existingRows.findIndex((r) => r && r[0] === record.id);
    const targetRow =
      rowIndex > -1 ? rowIndex + 1 : Math.max(existingRows.length, 1) + 1;

    await sheets.spreadsheets.values.update({
      spreadsheetId: sheetId,
      range: `${sheetTitle}!A${targetRow}:AF${targetRow}`,
      valueInputOption: "RAW",
      requestBody: { values: [row] },
    });
  } catch (err) {
    console.error("[Google Sheets Sync Error]:", err);
  }
}

// Generate sequential ID safely based on max existing suffix: TT-2026-001, TT-2026-002, etc.
function generateRegistrationId(existing: RegistrationRecord[]): string {
  let maxNum = 0;
  for (const r of existing) {
    const match = r.id?.match(/(\d+)$/);
    if (match) {
      const n = parseInt(match[1], 10);
      if (n > maxNum) maxNum = n;
    }
  }
  const nextNum = Math.max(maxNum, existing.length) + 1;
  return `TT-2026-${nextNum.toString().padStart(3, "0")}`;
}

// Create new registration
export async function createRegistration(
  data: RegistrationFormData,
  originUrl?: string
): Promise<RegistrationRecord> {
  const all = await getAllRegistrations();
  const id = generateRegistrationId(all);

  // Upload Driving License and Insurance files
  let dlUrl = "";
  if (data.drivingLicenseFileBase64) {
    dlUrl = await uploadFile(
      data.drivingLicenseFileBase64,
      data.drivingLicenseFileName || "driving_license.jpg",
      id,
      originUrl
    );
  }

  let insuranceUrl = "";
  if (data.insuranceFileBase64) {
    insuranceUrl = await uploadFile(
      data.insuranceFileBase64,
      data.insuranceFileName || "insurance_policy.pdf",
      id,
      originUrl
    );
  }

  const newRecord: RegistrationRecord = {
    id,
    createdAt: new Date().toISOString(),
    name: data.name.trim(),
    email: data.email.trim().toLowerCase(),
    phone: data.phone.trim(),
    age: parseInt(data.age, 10) || 18,
    sex: data.sex,
    dob: data.dob,
    bloodGroup: data.bloodGroup,
    medicalIssues: data.medicalIssues.trim(),
    medication: data.medication.trim(),
    emergencyContactName: data.emergencyContactName.trim(),
    emergencyContactRelation: data.emergencyContactRelation.trim(),
    emergencyContactNumber: data.emergencyContactNumber.trim(),

    vehicleName: data.vehicleName.trim(),
    vehiclePlateNumber: data.vehiclePlateNumber.trim().toUpperCase(),
    fuelType: data.fuelType,
    displacement: data.displacement.trim(),
    category: data.category,

    drivingLicenseNumber: data.drivingLicenseNumber.trim().toUpperCase(),
    drivingLicenseFileUrl: dlUrl,
    insurancePolicyNumber: data.insurancePolicyNumber.trim().toUpperCase(),
    insuranceExpiryDate: data.insuranceExpiryDate,
    insuranceFileUrl: insuranceUrl,

    status: "PENDING_VERIFICATION",
  };

  all.unshift(newRecord);
  writeLocalRegistrations(all);

  await syncToGoogleSheet(newRecord);

  return newRecord;
}

export async function getRegistrationById(
  id: string
): Promise<RegistrationRecord | null> {
  const all = await getAllRegistrations();
  return all.find((r) => r.id.toLowerCase() === id.trim().toLowerCase()) || null;
}

export async function getRegistrationByEmail(
  email: string
): Promise<RegistrationRecord | null> {
  const all = await getAllRegistrations();
  return (
    all.find((r) => r.email.toLowerCase() === email.trim().toLowerCase()) ||
    null
  );
}

export async function updateRegistrationStatus(
  id: string,
  status: RegistrationStatus,
  rejectionReason?: string,
  adminNotes?: string
): Promise<RegistrationRecord | null> {
  const all = await getAllRegistrations();
  const index = all.findIndex((r) => r.id.toLowerCase() === id.trim().toLowerCase());

  if (index === -1) return null;

  const updated: RegistrationRecord = {
    ...all[index],
    status,
    rejectionReason: rejectionReason !== undefined ? rejectionReason : all[index].rejectionReason,
    adminNotes: adminNotes !== undefined ? adminNotes : all[index].adminNotes,
    verifiedAt: new Date().toISOString(),
  };

  all[index] = updated;
  writeLocalRegistrations(all);
  await syncToGoogleSheet(updated);

  return updated;
}

export async function submitPaymentDetails(
  id: string,
  utrNumber: string,
  amount: number,
  screenshotBase64?: string,
  screenshotFileName?: string,
  originUrl?: string
): Promise<RegistrationRecord | null> {
  const all = await getAllRegistrations();
  const index = all.findIndex((r) => r.id.toLowerCase() === id.trim().toLowerCase());

  if (index === -1) return null;

  let screenshotUrl = "";
  if (screenshotBase64) {
    screenshotUrl = await uploadFile(
      screenshotBase64,
      screenshotFileName || "payment_receipt.jpg",
      id,
      originUrl
    );
  }

  const updated: RegistrationRecord = {
    ...all[index],
    status: "PAYMENT_PENDING_VERIFICATION",
    paymentDetails: {
      utrNumber: utrNumber.trim(),
      paymentScreenshotUrl: screenshotUrl || all[index].paymentDetails?.paymentScreenshotUrl,
      paidAmount: amount,
      paidAt: new Date().toISOString(),
    },
  };

  all[index] = updated;
  writeLocalRegistrations(all);
  await syncToGoogleSheet(updated);

  return updated;
}

export async function confirmPayment(
  id: string,
  adminNotes?: string
): Promise<RegistrationRecord | null> {
  return updateRegistrationStatus(id, "CONFIRMED", undefined, adminNotes);
}

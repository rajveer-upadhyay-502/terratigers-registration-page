import fs from "fs";
import os from "os";
import path from "path";
import { Readable } from "stream";
import { google } from "googleapis";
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
      // Ignore if tmp creation fails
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

// Google Auth Client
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

    // Skip header row if present
    const startIndex = rows[0]?.[0]?.toString().trim().toUpperCase() === "ID" ? 1 : 0;
    const records = rows
      .slice(startIndex)
      .filter((r) => r && r[0] && String(r[0]).trim() !== "")
      .map((r) => rowToRecord(r.map((cell) => String(cell ?? ""))));

    // Sort newest first by createdAt
    records.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    writeLocalRegistrations(records);
    return records;
  } catch (err) {
    console.error("[Google Sheets Read Error]:", err);
    return null;
  }
}

// Helper: Upload file to Google Drive or fallback to writable uploads directory
export async function uploadFile(
  base64Data: string,
  fileName: string,
  participantId: string
): Promise<string> {
  const matches = base64Data.match(/^data:([A-Za-z-+/]+);base64,(.+)$/);
  const mimeType = matches ? matches[1] : "application/octet-stream";
  const rawBase64 = matches ? matches[2] : base64Data;
  const buffer = Buffer.from(rawBase64, "base64");

  const sanitizedFileName = `${participantId}_${Date.now()}_${fileName.replace(/[^a-zA-Z0-9.-]/g, "_")}`;

  const auth = getGoogleAuth();
  if (auth && APP_CONFIG.google.driveFolderId) {
    try {
      const drive = google.drive({ version: "v3", auth });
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
    } catch (err) {
      console.error("[Google Drive Upload Error, falling back to local]:", err);
    }
  }

  // Fallback to writable local/tmp directory
  try {
    const { dir, isPublic } = getWritableUploadsDir();
    const filePath = path.join(dir, sanitizedFileName);
    fs.writeFileSync(filePath, buffer);
    return isPublic ? `/uploads/${sanitizedFileName}` : `local-tmp://${sanitizedFileName}`;
  } catch (fsErr) {
    console.error("[Local Upload Warning]:", fsErr);
    return "";
  }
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

    // Check if header row exists
    const headerCheck = await sheets.spreadsheets.values.get({
      spreadsheetId: sheetId,
      range: "A1:AF1",
    });

    if (
      !headerCheck.data.values ||
      headerCheck.data.values.length === 0 ||
      headerCheck.data.values[0].length < SHEET_HEADERS.length
    ) {
      await sheets.spreadsheets.values.update({
        spreadsheetId: sheetId,
        range: "A1:AF1",
        valueInputOption: "RAW",
        requestBody: { values: [SHEET_HEADERS] },
      });
    }

    const row = recordToRow(record);

    // Find if row with this ID already exists
    const allRows = await sheets.spreadsheets.values.get({
      spreadsheetId: sheetId,
      range: "A:A",
    });

    const existingRows = allRows.data.values || [];
    const rowIndex = existingRows.findIndex((r) => r[0] === record.id);

    if (rowIndex > -1) {
      await sheets.spreadsheets.values.update({
        spreadsheetId: sheetId,
        range: `A${rowIndex + 1}:AF${rowIndex + 1}`,
        valueInputOption: "USER_ENTERED",
        requestBody: { values: [row] },
      });
    } else {
      await sheets.spreadsheets.values.append({
        spreadsheetId: sheetId,
        range: "A:AF",
        valueInputOption: "USER_ENTERED",
        requestBody: { values: [row] },
      });
    }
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
  data: RegistrationFormData
): Promise<RegistrationRecord> {
  const all = await getAllRegistrations();
  const id = generateRegistrationId(all);

  // Upload Driving License and Insurance files
  let dlUrl = "";
  if (data.drivingLicenseFileBase64) {
    dlUrl = await uploadFile(
      data.drivingLicenseFileBase64,
      data.drivingLicenseFileName || "driving_license.jpg",
      id
    );
  }

  let insuranceUrl = "";
  if (data.insuranceFileBase64) {
    insuranceUrl = await uploadFile(
      data.insuranceFileBase64,
      data.insuranceFileName || "insurance_policy.pdf",
      id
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

  // Await Google Sheets sync so serverless functions finish before closing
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
  screenshotFileName?: string
): Promise<RegistrationRecord | null> {
  const all = await getAllRegistrations();
  const index = all.findIndex((r) => r.id.toLowerCase() === id.trim().toLowerCase());

  if (index === -1) return null;

  let screenshotUrl = "";
  if (screenshotBase64) {
    screenshotUrl = await uploadFile(
      screenshotBase64,
      screenshotFileName || "payment_receipt.jpg",
      id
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

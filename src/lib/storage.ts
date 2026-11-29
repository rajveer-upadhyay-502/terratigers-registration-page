import fs from "fs";
import path from "path";
import { Readable } from "stream";
import { google } from "googleapis";
import { APP_CONFIG } from "./config";
import {
  RegistrationRecord,
  RegistrationFormData,
  RegistrationStatus,
} from "@/types";

const DATA_DIR = path.join(process.cwd(), "data");
const UPLOADS_DIR = path.join(process.cwd(), "public", "uploads");
const REGISTRATIONS_FILE = path.join(DATA_DIR, "registrations.json");

// Ensure data & upload directories exist
function ensureDirs() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
  if (!fs.existsSync(REGISTRATIONS_FILE)) {
    fs.writeFileSync(REGISTRATIONS_FILE, JSON.stringify([], null, 2), "utf-8");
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
      "https://www.googleapis.com/auth/drive.file",
    ],
  });
}

// Helper: Upload file to Google Drive or fallback to local uploads
export async function uploadFile(
  base64Data: string,
  fileName: string,
  participantId: string
): Promise<string> {
  ensureDirs();

  // Strip data URL header if present (e.g. data:image/jpeg;base64,...)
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

      const fileMetadata = {
        name: sanitizedFileName,
        parents: [APP_CONFIG.google.driveFolderId],
      };

      const media = {
        mimeType,
        body: stream,
      };

      const response = await drive.files.create({
        requestBody: fileMetadata,
        media,
        fields: "id, webViewLink, webContentLink",
      });

      const fileId = response.data.id;
      if (fileId) {
        // Set public read permission so admin and participant can preview
        await drive.permissions.create({
          fileId,
          requestBody: {
            role: "reader",
            type: "anyone",
          },
        });
      }

      return response.data.webViewLink || response.data.webContentLink || `https://drive.google.com/file/d/${fileId}/view`;
    } catch (err) {
      console.error("[Google Drive Upload Error, falling back to local]:", err);
    }
  }

  // Local fallback: save to public/uploads
  const filePath = path.join(UPLOADS_DIR, sanitizedFileName);
  fs.writeFileSync(filePath, buffer);
  return `/uploads/${sanitizedFileName}`;
}

// Read all registrations from local JSON cache
export async function getAllRegistrations(): Promise<RegistrationRecord[]> {
  ensureDirs();
  try {
    const data = fs.readFileSync(REGISTRATIONS_FILE, "utf-8");
    return JSON.parse(data) as RegistrationRecord[];
  } catch {
    return [];
  }
}

// Save all registrations to local JSON
function writeLocalRegistrations(list: RegistrationRecord[]) {
  ensureDirs();
  fs.writeFileSync(REGISTRATIONS_FILE, JSON.stringify(list, null, 2), "utf-8");
}

// Append or update row in Google Sheets
async function syncToGoogleSheet(record: RegistrationRecord) {
  const auth = getGoogleAuth();
  if (!auth || !APP_CONFIG.google.sheetId) return;

  try {
    const sheets = google.sheets({ version: "v4", auth });
    const sheetId = APP_CONFIG.google.sheetId;

    // Check if header row exists
    const headerCheck = await sheets.spreadsheets.values.get({
      spreadsheetId: sheetId,
      range: "Sheet1!A1:AD1",
    });

    const headers = [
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
    ];

    if (!headerCheck.data.values || headerCheck.data.values.length === 0) {
      await sheets.spreadsheets.values.update({
        spreadsheetId: sheetId,
        range: "Sheet1!A1:AD1",
        valueInputOption: "RAW",
        requestBody: { values: [headers] },
      });
    }

    const row = [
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
    ];

    // Find if row with this ID already exists
    const allRows = await sheets.spreadsheets.values.get({
      spreadsheetId: sheetId,
      range: "Sheet1!A:A",
    });

    const existingRows = allRows.data.values || [];
    const rowIndex = existingRows.findIndex((r) => r[0] === record.id);

    if (rowIndex > -1) {
      // Update existing row (row numbers in Sheets are 1-based)
      await sheets.spreadsheets.values.update({
        spreadsheetId: sheetId,
        range: `Sheet1!A${rowIndex + 1}:AD${rowIndex + 1}`,
        valueInputOption: "USER_ENTERED",
        requestBody: { values: [row] },
      });
    } else {
      // Append new row
      await sheets.spreadsheets.values.append({
        spreadsheetId: sheetId,
        range: "Sheet1!A:AD",
        valueInputOption: "USER_ENTERED",
        requestBody: { values: [row] },
      });
    }
  } catch (err) {
    console.error("[Google Sheets Sync Error]:", err);
  }
}

// Generate sequential ID: TT-2026-001, TT-2026-002, etc.
function generateRegistrationId(existingCount: number): string {
  const num = (existingCount + 1).toString().padStart(3, "0");
  return `TT-2026-${num}`;
}

// Create new registration
export async function createRegistration(
  data: RegistrationFormData
): Promise<RegistrationRecord> {
  const all = await getAllRegistrations();
  const id = generateRegistrationId(all.length);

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

  // Async sync to Google Sheets
  syncToGoogleSheet(newRecord).catch((err) =>
    console.error("Async Google Sheet Sync failed:", err)
  );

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
  syncToGoogleSheet(updated).catch((err) =>
    console.error("Async Google Sheet Sync failed:", err)
  );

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
  syncToGoogleSheet(updated).catch((err) =>
    console.error("Async Google Sheet Sync failed:", err)
  );

  return updated;
}

export async function confirmPayment(
  id: string,
  adminNotes?: string
): Promise<RegistrationRecord | null> {
  return updateRegistrationStatus(id, "CONFIRMED", undefined, adminNotes);
}

import fs from "fs";
import path from "path";
import nodemailer from "nodemailer";
import { APP_CONFIG } from "./config";

interface OtpEntry {
  otp: string;
  expiresAt: number; // timestamp
}

const DATA_DIR = path.join(process.cwd(), "data");
const OTP_FILE = path.join(DATA_DIR, "otps.json");

function getOtpMap(): Record<string, OtpEntry> {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (fs.existsSync(OTP_FILE)) {
      return JSON.parse(fs.readFileSync(OTP_FILE, "utf-8"));
    }
  } catch (err) {
    console.error("Error reading OTP file:", err);
  }
  return {};
}

function saveOtpMap(map: Record<string, OtpEntry>) {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(OTP_FILE, JSON.stringify(map, null, 2), "utf-8");
  } catch (err) {
    console.error("Error saving OTP file:", err);
  }
}

export function generateOtpCode(): string {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

export async function sendEmailOtp(email: string): Promise<{ success: boolean; message: string; devOtp?: string }> {
  const normalizedEmail = email.trim().toLowerCase();
  const otp = generateOtpCode();
  const expiresAt = Date.now() + 10 * 60 * 1000; // 10 minutes validity

  const map = getOtpMap();
  map[normalizedEmail] = { otp, expiresAt };
  saveOtpMap(map);

  const isSmtpConfigured = Boolean(APP_CONFIG.smtp.host && APP_CONFIG.smtp.user && APP_CONFIG.smtp.pass);

  if (!isSmtpConfigured) {
    console.log(`[TERRATIGERS OTP DEV MODE] OTP for ${normalizedEmail}: ${otp}`);
    return {
      success: true,
      message: `OTP sent successfully. (Dev mode active: OTP is ${otp})`,
      devOtp: otp,
    };
  }

  try {
    const transporter = nodemailer.createTransport({
      host: APP_CONFIG.smtp.host,
      port: APP_CONFIG.smtp.port,
      secure: APP_CONFIG.smtp.port === 465,
      auth: {
        user: APP_CONFIG.smtp.user,
        pass: APP_CONFIG.smtp.pass,
      },
    });

    await transporter.sendMail({
      from: APP_CONFIG.smtp.from,
      to: normalizedEmail,
      subject: `Your TERRATIGERS 2026 Verification Code: ${otp}`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; background-color: #0f1115; color: #ffffff; padding: 30px; border-radius: 8px;">
          <h1 style="color: #ff5500; margin-bottom: 10px; font-size: 24px;">TERRATIGERS MOTORSPORTS</h1>
          <p style="font-size: 16px; color: #e0e0e0;">Verification Code for Championship Registration / Login</p>
          <div style="background-color: #1a1e28; border: 1px solid #ff5500; padding: 20px; border-radius: 6px; text-align: center; margin: 25px 0;">
            <span style="font-size: 36px; font-weight: bold; letter-spacing: 8px; color: #ff9900;">${otp}</span>
          </div>
          <p style="font-size: 14px; color: #a0a0a0;">This code is valid for 10 minutes. Please do not share this OTP with anyone.</p>
          <hr style="border: 0; border-top: 1px solid #2a2e3d; margin: 25px 0;" />
          <p style="font-size: 12px; color: #707070;">TERRATIGERS Off-Road & Motorsport Championship 2026</p>
        </div>
      `,
    });

    return {
      success: true,
      message: "Verification OTP has been sent to your email address.",
    };
  } catch (error: unknown) {
    console.error("[OTP Email Error]:", error);
    return {
      success: true,
      message: `Email sending failed; Dev fallback OTP is: ${otp}`,
      devOtp: otp,
    };
  }
}

export function verifyEmailOtp(email: string, enteredOtp: string | number): { valid: boolean; message: string } {
  const normalizedEmail = email.trim().toLowerCase();
  const map = getOtpMap();
  const record = map[normalizedEmail];

  if (!record) {
    return { valid: false, message: "No OTP found or it has expired. Please request a new one." };
  }

  if (Date.now() > record.expiresAt) {
    delete map[normalizedEmail];
    saveOtpMap(map);
    return { valid: false, message: "OTP has expired. Please request a new one." };
  }

  const cleanEnteredOtp = String(enteredOtp).trim();
  if (record.otp !== cleanEnteredOtp) {
    return { valid: false, message: "Incorrect OTP. Please check your email and try again." };
  }

  // Once verified, remove from store so it cannot be reused
  delete map[normalizedEmail];
  saveOtpMap(map);
  return { valid: true, message: "Email successfully verified!" };
}

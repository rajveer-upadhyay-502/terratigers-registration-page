import crypto from "crypto";
import fs from "fs";
import os from "os";
import path from "path";
import nodemailer from "nodemailer";
import { APP_CONFIG } from "./config";

interface OtpEntry {
  otp: string;
  expiresAt: number; // timestamp
}

const OTP_SECRET =
  process.env.OTP_SECRET ||
  process.env.CAPTCHA_SECRET ||
  "TERRATIGERS_2026_OTP_HMAC_SECRET_9988";
const OTP_TTL_MS = 10 * 60 * 1000; // 10 minutes
const VERIFIED_TTL_MS = 30 * 60 * 1000; // 30 minutes to complete submit

function getWritableDataDir(): string {
  const localDataDir = path.join(process.cwd(), "data");
  try {
    if (!fs.existsSync(localDataDir)) {
      fs.mkdirSync(localDataDir, { recursive: true });
    }
    fs.accessSync(localDataDir, fs.constants.W_OK);
    return localDataDir;
  } catch {
    const tmpDir = path.join(os.tmpdir(), "terratigers-data");
    try {
      if (!fs.existsSync(tmpDir)) {
        fs.mkdirSync(tmpDir, { recursive: true });
      }
    } catch {
      // Ignore
    }
    return tmpDir;
  }
}

function getOtpMap(): Record<string, OtpEntry> {
  try {
    const otpFile = path.join(getWritableDataDir(), "otps.json");
    if (fs.existsSync(otpFile)) {
      return JSON.parse(fs.readFileSync(otpFile, "utf-8"));
    }
  } catch (err) {
    console.error("Error reading OTP file:", err);
  }
  return {};
}

function saveOtpMap(map: Record<string, OtpEntry>) {
  try {
    const otpFile = path.join(getWritableDataDir(), "otps.json");
    fs.writeFileSync(otpFile, JSON.stringify(map, null, 2), "utf-8");
  } catch (err) {
    console.error("Error saving OTP file (non-fatal):", err);
  }
}

function signPayload(payloadB64: string): string {
  return crypto
    .createHmac("sha256", OTP_SECRET)
    .update(payloadB64)
    .digest("hex");
}

export function createOtpChallengeToken(
  email: string,
  otp: string,
  expiresAt: number
): string {
  const normalizedEmail = email.trim().toLowerCase();
  const otpHash = crypto
    .createHmac("sha256", OTP_SECRET)
    .update(`${normalizedEmail}:${otp}`)
    .digest("hex");
  const payloadB64 = Buffer.from(
    JSON.stringify({ e: normalizedEmail, h: otpHash, x: expiresAt })
  ).toString("base64url");
  const sig = signPayload(payloadB64);
  return `${payloadB64}.${sig}`;
}

export function verifyOtpChallengeToken(
  token: string,
  email: string,
  enteredOtp: string
): { valid: boolean; expired?: boolean } {
  try {
    const parts = token.split(".");
    if (parts.length !== 2) return { valid: false };
    const [payloadB64, sig] = parts;
    const expectedSig = signPayload(payloadB64);
    if (
      sig.length !== expectedSig.length ||
      !crypto.timingSafeEqual(Buffer.from(sig, "hex"), Buffer.from(expectedSig, "hex"))
    ) {
      return { valid: false };
    }

    const payload = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf-8"));
    const normalizedEmail = email.trim().toLowerCase();
    if (payload.e !== normalizedEmail) {
      return { valid: false };
    }
    if (Date.now() > Number(payload.x)) {
      return { valid: false, expired: true };
    }

    const cleanOtp = String(enteredOtp).trim();
    const expectedHash = crypto
      .createHmac("sha256", OTP_SECRET)
      .update(`${normalizedEmail}:${cleanOtp}`)
      .digest("hex");

    const match =
      payload.h.length === expectedHash.length &&
      crypto.timingSafeEqual(Buffer.from(payload.h, "hex"), Buffer.from(expectedHash, "hex"));

    return { valid: match };
  } catch {
    return { valid: false };
  }
}

export function createEmailVerifiedToken(email: string): string {
  const normalizedEmail = email.trim().toLowerCase();
  const expiresAt = Date.now() + VERIFIED_TTL_MS;
  const payloadB64 = Buffer.from(
    JSON.stringify({ e: normalizedEmail, v: true, x: expiresAt })
  ).toString("base64url");
  const sig = signPayload(payloadB64);
  return `${payloadB64}.${sig}`;
}

export function verifyEmailVerifiedToken(token: string, email: string): boolean {
  try {
    const parts = token.split(".");
    if (parts.length !== 2) return false;
    const [payloadB64, sig] = parts;
    const expectedSig = signPayload(payloadB64);
    if (
      sig.length !== expectedSig.length ||
      !crypto.timingSafeEqual(Buffer.from(sig, "hex"), Buffer.from(expectedSig, "hex"))
    ) {
      return false;
    }

    const payload = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf-8"));
    return (
      payload.v === true &&
      payload.e === email.trim().toLowerCase() &&
      Date.now() <= Number(payload.x)
    );
  } catch {
    return false;
  }
}

export function generateOtpCode(): string {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

export async function sendEmailOtp(
  email: string
): Promise<{ success: boolean; message: string; devOtp?: string; challengeToken: string }> {
  const normalizedEmail = email.trim().toLowerCase();
  const otp = generateOtpCode();
  const expiresAt = Date.now() + OTP_TTL_MS;
  const challengeToken = createOtpChallengeToken(normalizedEmail, otp, expiresAt);

  const map = getOtpMap();
  map[normalizedEmail] = { otp, expiresAt };
  saveOtpMap(map);

  const isSmtpConfigured = Boolean(
    APP_CONFIG.smtp.host && APP_CONFIG.smtp.user && APP_CONFIG.smtp.pass
  );

  if (!isSmtpConfigured) {
    console.log(`[TERRATIGERS OTP DEV MODE] OTP for ${normalizedEmail}: ${otp}`);
    return {
      success: true,
      message: `OTP sent successfully. (Dev mode active: OTP is ${otp})`,
      devOtp: otp,
      challengeToken,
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
          <h1 style="color: #C97B36; margin-bottom: 10px; font-size: 24px;">TERRA TIGERS MOTORSPORTS</h1>
          <p style="font-size: 16px; color: #e0e0e0;">Verification Code for Championship Registration</p>
          <div style="background-color: #1a1e28; border: 1px solid #C97B36; padding: 20px; border-radius: 6px; text-align: center; margin: 25px 0;">
            <span style="font-size: 36px; font-weight: bold; letter-spacing: 8px; color: #C97B36;">${otp}</span>
          </div>
          <p style="font-size: 14px; color: #a0a0a0;">This code is valid for 10 minutes. Please do not share this OTP with anyone.</p>
          <hr style="border: 0; border-top: 1px solid #2a2e3d; margin: 25px 0;" />
          <p style="font-size: 12px; color: #707070;">TERRA TIGERS Off-Road & Motorsport Championship 2026</p>
        </div>
      `,
    });

    return {
      success: true,
      message: "Verification OTP has been sent to your email address.",
      challengeToken,
    };
  } catch (error: unknown) {
    console.error("[OTP Email Error]:", error);
    return {
      success: true,
      message: `Email delivery unavailable; fallback OTP is: ${otp}`,
      devOtp: otp,
      challengeToken,
    };
  }
}

export function verifyEmailOtp(
  email: string,
  enteredOtp: string | number,
  challengeToken?: string
): { valid: boolean; message: string; otpVerifiedToken?: string } {
  const normalizedEmail = email.trim().toLowerCase();
  const cleanEnteredOtp = String(enteredOtp).trim();

  // 1. Check stateless signed challenge token (works across all serverless instances)
  if (challengeToken) {
    const tokenRes = verifyOtpChallengeToken(challengeToken, normalizedEmail, cleanEnteredOtp);
    if (tokenRes.expired) {
      return { valid: false, message: "OTP has expired. Please request a new one." };
    }
    if (tokenRes.valid) {
      return {
        valid: true,
        message: "Email successfully verified!",
        otpVerifiedToken: createEmailVerifiedToken(normalizedEmail),
      };
    }
  }

  // 2. Fallback to file store (for local/API callers without cookies)
  const map = getOtpMap();
  const record = map[normalizedEmail];

  if (!record) {
    return {
      valid: false,
      message: challengeToken
        ? "Incorrect OTP. Please check your email and try again."
        : "No OTP found or it has expired. Please request a new one.",
    };
  }

  if (Date.now() > record.expiresAt) {
    delete map[normalizedEmail];
    saveOtpMap(map);
    return { valid: false, message: "OTP has expired. Please request a new one." };
  }

  if (record.otp !== cleanEnteredOtp) {
    return { valid: false, message: "Incorrect OTP. Please check your email and try again." };
  }

  // Once verified, remove from store so it cannot be reused
  delete map[normalizedEmail];
  saveOtpMap(map);
  return {
    valid: true,
    message: "Email successfully verified!",
    otpVerifiedToken: createEmailVerifiedToken(normalizedEmail),
  };
}

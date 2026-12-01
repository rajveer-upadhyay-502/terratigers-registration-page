import nodemailer from "nodemailer";
import { APP_CONFIG } from "./config";
import { RegistrationRecord } from "@/types";

export function isSmtpConfigured(): boolean {
  return Boolean(APP_CONFIG.smtp.host && APP_CONFIG.smtp.user && APP_CONFIG.smtp.pass);
}

function createTransporter() {
  return nodemailer.createTransport({
    host: APP_CONFIG.smtp.host,
    port: APP_CONFIG.smtp.port,
    secure: APP_CONFIG.smtp.port === 465,
    auth: {
      user: APP_CONFIG.smtp.user,
      pass: APP_CONFIG.smtp.pass,
    },
  });
}

export async function sendMailSafe(options: {
  to: string;
  subject: string;
  html: string;
}): Promise<{ sent: boolean; error?: string }> {
  if (!isSmtpConfigured()) {
    console.log(`[Email Skipped - SMTP not configured] To: ${options.to} | Subject: ${options.subject}`);
    return { sent: false, error: "SMTP not configured" };
  }

  try {
    const transporter = createTransporter();
    await transporter.sendMail({
      from: APP_CONFIG.smtp.from,
      to: options.to,
      subject: options.subject,
      html: options.html,
    });
    return { sent: true };
  } catch (err: any) {
    console.error("[Email Send Error]:", err);
    return { sent: false, error: err?.message || "Failed to send email" };
  }
}

export async function sendStatusUpdateEmail(
  record: RegistrationRecord,
  type: "approved" | "rejected" | "confirmed",
  baseUrl?: string
): Promise<{ sent: boolean; error?: string }> {
  const origin = baseUrl || "https://registration.terra-tigers.com";
  const statusUrl = `${origin}/status?id=${encodeURIComponent(record.id)}`;
  const passUrl = `${origin}/pass/${encodeURIComponent(record.id)}`;
  const fee = APP_CONFIG.fees[record.category] || APP_CONFIG.fees.R1;

  if (type === "approved") {
    return sendMailSafe({
      to: record.email,
      subject: `TERRA TIGERS 2026: Scrutineering Approved (${record.id}) — Payment Unlocked`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; background-color: #0b0f17; color: #f3f4f6; padding: 28px; border-radius: 12px; border: 1px solid #262e40;">
          <h1 style="color: #C97B36; margin: 0 0 6px 0; font-size: 22px; text-transform: uppercase;">TERRA TIGERS MOTORSPORTS</h1>
          <p style="color: #9ca3af; font-size: 12px; margin: 0 0 20px 0;">Official Scrutineering & Competitor Portal</p>

          <div style="background-color: #121724; border-left: 4px solid #10b981; padding: 16px; border-radius: 8px; margin-bottom: 20px;">
            <p style="margin: 0; color: #34d399; font-weight: bold; font-size: 13px; text-transform: uppercase;">Scrutiny Approved</p>
            <h2 style="margin: 6px 0 0 0; color: #ffffff; font-size: 18px;">Hello ${record.name},</h2>
            <p style="margin: 8px 0 0 0; color: #d1d5db; font-size: 14px; line-height: 1.5;">
              Your technical scrutineering documents and vehicle details for <strong>${record.vehicleName}</strong> (${record.vehiclePlateNumber}) have been <strong>approved</strong> by our Stewards.
            </p>
          </div>

          <div style="background-color: #121724; padding: 14px 16px; border-radius: 8px; border: 1px solid #1f2937; font-size: 13px; margin-bottom: 22px;">
            <p style="margin: 4px 0;"><strong>Registration ID:</strong> <span style="color: #C97B36;">${record.id}</span></p>
            <p style="margin: 4px 0;"><strong>Category:</strong> Class ${record.category}</p>
            <p style="margin: 4px 0;"><strong>Entry Fee Payable:</strong> ₹${fee.toLocaleString("en-IN")}</p>
          </div>

          <p style="font-size: 14px; color: #d1d5db; line-height: 1.5;">
            Payment is now unlocked. Please open your Status & Payment page to scan the official UPI QR code and submit your UTR reference number:
          </p>

          <div style="text-align: center; margin: 24px 0;">
            <a href="${statusUrl}" style="display: inline-block; background-color: #C97B36; color: #ffffff; text-decoration: none; font-weight: bold; padding: 12px 24px; border-radius: 8px; font-size: 14px;">
              Open Status & Complete Payment
            </a>
          </div>

          <hr style="border: 0; border-top: 1px solid #1f2937; margin: 22px 0;" />
          <p style="font-size: 11px; color: #6b7280; margin: 0;">TERRA TIGERS Off-Road & Motorsport Championship 2026</p>
        </div>
      `,
    });
  }

  if (type === "rejected") {
    return sendMailSafe({
      to: record.email,
      subject: `TERRA TIGERS 2026: Scrutineering Notice (${record.id}) — Action Required`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; background-color: #0b0f17; color: #f3f4f6; padding: 28px; border-radius: 12px; border: 1px solid #262e40;">
          <h1 style="color: #C97B36; margin: 0 0 6px 0; font-size: 22px; text-transform: uppercase;">TERRA TIGERS MOTORSPORTS</h1>
          <p style="color: #9ca3af; font-size: 12px; margin: 0 0 20px 0;">Official Scrutineering & Competitor Portal</p>

          <div style="background-color: #121724; border-left: 4px solid #ef4444; padding: 16px; border-radius: 8px; margin-bottom: 20px;">
            <p style="margin: 0; color: #f87171; font-weight: bold; font-size: 13px; text-transform: uppercase;">Scrutiny Requires Attention</p>
            <h2 style="margin: 6px 0 0 0; color: #ffffff; font-size: 18px;">Hello ${record.name},</h2>
            <p style="margin: 8px 0 0 0; color: #d1d5db; font-size: 14px; line-height: 1.5;">
              Your scrutineering entry (<strong>${record.id}</strong>) for <strong>${record.vehicleName}</strong> was not approved in its current review.
            </p>
          </div>

          <div style="background-color: #2a1215; border: 1px solid #7f1d1d; padding: 14px 16px; border-radius: 8px; margin-bottom: 22px;">
            <p style="margin: 0 0 6px 0; font-size: 12px; color: #fca5a5; text-transform: uppercase; font-weight: bold;">Stewards Feedback / Reason:</p>
            <p style="margin: 0; font-size: 14px; color: #ffffff;">${record.rejectionReason || "Submitted documents or details could not be verified."}</p>
          </div>

          <p style="font-size: 14px; color: #d1d5db; line-height: 1.5;">
            Please review the details on your Status page or reach out to Terra Tigers officials for assistance.
          </p>

          <div style="text-align: center; margin: 24px 0;">
            <a href="${statusUrl}" style="display: inline-block; background-color: #C97B36; color: #ffffff; text-decoration: none; font-weight: bold; padding: 12px 24px; border-radius: 8px; font-size: 14px;">
              View Entry Status
            </a>
          </div>

          <hr style="border: 0; border-top: 1px solid #1f2937; margin: 22px 0;" />
          <p style="font-size: 11px; color: #6b7280; margin: 0;">TERRA TIGERS Off-Road & Motorsport Championship 2026</p>
        </div>
      `,
    });
  }

  return sendMailSafe({
    to: record.email,
    subject: `TERRA TIGERS 2026: Official Entry Confirmed (${record.id})`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; background-color: #0b0f17; color: #f3f4f6; padding: 28px; border-radius: 12px; border: 1px solid #262e40;">
        <h1 style="color: #C97B36; margin: 0 0 6px 0; font-size: 22px; text-transform: uppercase;">TERRA TIGERS MOTORSPORTS</h1>
        <p style="color: #9ca3af; font-size: 12px; margin: 0 0 20px 0;">Official Scrutineering & Competitor Portal</p>

        <div style="background-color: #121724; border-left: 4px solid #C97B36; padding: 16px; border-radius: 8px; margin-bottom: 20px;">
          <p style="margin: 0; color: #C97B36; font-weight: bold; font-size: 13px; text-transform: uppercase;">Slot Confirmed</p>
          <h2 style="margin: 6px 0 0 0; color: #ffffff; font-size: 18px;">Congratulations ${record.name}!</h2>
          <p style="margin: 8px 0 0 0; color: #d1d5db; font-size: 14px; line-height: 1.5;">
            Your entry fee payment has been verified and your slot in <strong>Class ${record.category}</strong> (${record.vehicleName}) is officially confirmed.
          </p>
        </div>

        <div style="text-align: center; margin: 24px 0;">
          <a href="${passUrl}" style="display: inline-block; background-color: #C97B36; color: #ffffff; text-decoration: none; font-weight: bold; padding: 12px 24px; border-radius: 8px; font-size: 14px;">
            View Digital Competitor Pass
          </a>
        </div>

        <hr style="border: 0; border-top: 1px solid #1f2937; margin: 22px 0;" />
        <p style="font-size: 11px; color: #6b7280; margin: 0;">TERRA TIGERS Off-Road & Motorsport Championship 2026</p>
      </div>
    `,
  });
}

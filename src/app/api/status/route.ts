import { NextRequest, NextResponse } from "next/server";
import { getRegistrationByEmail, getRegistrationById } from "@/lib/storage";
import { generateUpiPayment } from "@/lib/upi";
import { APP_CONFIG } from "@/lib/config";
import { checkRateLimit, verifyCaptcha } from "@/lib/captcha";

export async function GET(req: NextRequest) {
  try {
    const ip = req.headers.get("x-forwarded-for") || "status_client";
    // Rate limit: max 25 status lookups per minute per IP
    const rateCheck = checkRateLimit(`status_lookup:${ip}`, 25, 60000);
    if (!rateCheck.allowed) {
      return NextResponse.json(
        { error: "Too many lookup requests. Please wait a moment before trying again." },
        { status: 429 }
      );
    }

    const { searchParams } = new URL(req.url);
    const email = searchParams.get("email");
    const id = searchParams.get("id");
    const requireCaptcha = searchParams.get("verify") === "1";

    if (requireCaptcha) {
      const captchaToken = req.headers.get("x-captcha-token") || "";
      const captchaCode = req.headers.get("x-captcha-code") || "";
      const captchaResult = verifyCaptcha(captchaCode, captchaToken);
      if (!captchaResult.valid) {
        return NextResponse.json(
          { error: captchaResult.error || "Incorrect verification code. Please try again." },
          { status: 400 }
        );
      }
    }

    if (!email && !id) {
      return NextResponse.json(
        { error: "Please provide either an email or registration ID" },
        { status: 400 }
      );
    }

    let record = null;
    if (id) {
      record = await getRegistrationById(id);
    } else if (email) {
      record = await getRegistrationByEmail(email);
    }

    if (!record) {
      return NextResponse.json(
        { error: "No registration found matching the provided details." },
        { status: 404 }
      );
    }

    const fee = APP_CONFIG.fees[record.category] || APP_CONFIG.fees.R1;

    let paymentData = null;
    if (
      record.status === "APPROVED_PENDING_PAYMENT" ||
      record.status === "PAYMENT_PENDING_VERIFICATION" ||
      record.status === "CONFIRMED"
    ) {
      paymentData = await generateUpiPayment(record.id, record.name, fee);
    }

    return NextResponse.json({
      success: true,
      registration: record,
      fee,
      paymentData,
    });
  } catch (error: unknown) {
    console.error("API status error:", error);
    return NextResponse.json(
      { error: "Failed to retrieve status." },
      { status: 500 }
    );
  }
}

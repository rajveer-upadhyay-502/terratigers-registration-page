import { NextRequest, NextResponse } from "next/server";
import { sendEmailOtp } from "@/lib/otp";
import { verifyCaptcha, checkRateLimit } from "@/lib/captcha";

export async function POST(req: NextRequest) {
  try {
    const { email, captchaToken, captchaCode } = await req.json();

    if (!email || !email.includes("@")) {
      return NextResponse.json(
        { error: "Valid email address is required" },
        { status: 400 }
      );
    }

    // Rate limiting: max 4 OTP requests per 2 minutes per email
    const rateCheck = checkRateLimit(`otp:${email.trim().toLowerCase()}`, 4, 120000);
    if (!rateCheck.allowed) {
      return NextResponse.json(
        {
          error: `Too many requests. Please wait ${rateCheck.retryAfterSeconds} seconds before requesting a new code.`,
        },
        { status: 429 }
      );
    }

    // Verify Captcha challenge if provided
    if (captchaToken && captchaCode) {
      const captchaResult = verifyCaptcha(captchaCode, captchaToken);
      if (!captchaResult.valid) {
        return NextResponse.json(
          { error: captchaResult.error || "Incorrect verification code. Please check and retry." },
          { status: 400 }
        );
      }
    }

    const result = await sendEmailOtp(email);
    return NextResponse.json(result);
  } catch (error: unknown) {
    console.error("API send-otp error:", error);
    return NextResponse.json(
      { error: "Failed to send OTP. Please try again." },
      { status: 500 }
    );
  }
}

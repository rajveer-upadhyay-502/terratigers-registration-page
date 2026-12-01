import { NextRequest, NextResponse } from "next/server";
import { sendEmailOtp } from "@/lib/otp";
import { verifyCaptcha, checkRateLimit } from "@/lib/captcha";
import { getRegistrationByEmail } from "@/lib/storage";

export async function POST(req: NextRequest) {
  try {
    const { email, captchaToken, captchaCode } = await req.json();

    if (!email || !email.includes("@")) {
      return NextResponse.json(
        { error: "Valid email address is required" },
        { status: 400 }
      );
    }

    // Check if email is already registered before issuing OTP
    const existing = await getRegistrationByEmail(email);
    if (existing) {
      return NextResponse.json(
        {
          error: `This email is already registered under ID ${existing.id}. Track your entry on the Status & Pay page instead.`,
          existingId: existing.id,
        },
        { status: 409 }
      );
    }

    // Rate limiting: max 5 OTP requests per 2 minutes per email
    const rateCheck = checkRateLimit(`otp:${email.trim().toLowerCase()}`, 5, 120000);
    if (!rateCheck.allowed) {
      return NextResponse.json(
        {
          error: `Too many requests. Please wait ${rateCheck.retryAfterSeconds} seconds before requesting a new code.`,
        },
        { status: 429 }
      );
    }

    // Require and verify security verification code
    if (!captchaToken || !captchaCode) {
      return NextResponse.json(
        { error: "Please enter the verification code shown below." },
        { status: 400 }
      );
    }
    const captchaResult = verifyCaptcha(captchaCode, captchaToken);
    if (!captchaResult.valid) {
      return NextResponse.json(
        { error: captchaResult.error || "Incorrect verification code. Please check and retry." },
        { status: 400 }
      );
    }

    const result = await sendEmailOtp(email);
    const response = NextResponse.json({
      success: result.success,
      message: result.message,
      ...(result.devOtp ? { devOtp: result.devOtp } : {}),
    });

    // Clear any stale verified-email cookie from an earlier email and store new challenge
    response.cookies.delete("tt_otp_verified");
    response.cookies.set("tt_otp_challenge", result.challengeToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: 600,
      path: "/",
    });

    return response;
  } catch (error: unknown) {
    console.error("API send-otp error:", error);
    return NextResponse.json(
      { error: "Failed to send OTP. Please try again." },
      { status: 500 }
    );
  }
}

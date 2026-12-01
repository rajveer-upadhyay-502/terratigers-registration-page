import { NextRequest, NextResponse } from "next/server";
import { verifyEmailOtp } from "@/lib/otp";

export async function POST(req: NextRequest) {
  try {
    const { email, otp } = await req.json();

    if (!email || !otp) {
      return NextResponse.json(
        { error: "Email and OTP code are required" },
        { status: 400 }
      );
    }

    const challengeCookie = req.cookies.get("tt_otp_challenge")?.value;
    const result = verifyEmailOtp(email, otp, challengeCookie);

    if (!result.valid) {
      return NextResponse.json({ error: result.message }, { status: 400 });
    }

    const response = NextResponse.json({
      success: true,
      message: result.message,
      otpVerifiedToken: result.otpVerifiedToken,
    });

    // Clear used challenge cookie and set signed verification proof cookie
    response.cookies.delete("tt_otp_challenge");
    if (result.otpVerifiedToken) {
      response.cookies.set("tt_otp_verified", result.otpVerifiedToken, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        maxAge: 1800,
        path: "/",
      });
    }

    return response;
  } catch (error: unknown) {
    console.error("API verify-otp error:", error);
    return NextResponse.json(
      { error: "Error verifying OTP" },
      { status: 500 }
    );
  }
}

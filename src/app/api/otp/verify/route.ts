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

    const result = verifyEmailOtp(email, otp);

    if (!result.valid) {
      return NextResponse.json({ error: result.message }, { status: 400 });
    }

    return NextResponse.json({ success: true, message: result.message });
  } catch (error: unknown) {
    console.error("API verify-otp error:", error);
    return NextResponse.json(
      { error: "Error verifying OTP" },
      { status: 500 }
    );
  }
}

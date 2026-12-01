import { NextRequest, NextResponse } from "next/server";
import { createRegistration, getRegistrationByEmail } from "@/lib/storage";
import { checkRateLimit } from "@/lib/captcha";
import { verifyEmailVerifiedToken } from "@/lib/otp";
import { RegistrationFormData } from "@/types";

interface ExtendedRegisterBody extends RegistrationFormData {
  otpVerifiedToken?: string;
}

export async function POST(req: NextRequest) {
  try {
    const body: ExtendedRegisterBody = await req.json();

    // Validation checks
    if (!body.name || !body.email || !body.phone) {
      return NextResponse.json(
        { error: "Name, email, and phone number are required." },
        { status: 400 }
      );
    }

    // Rate limiting: Max 6 registration submissions per 3 minutes per email
    const ip = req.headers.get("x-forwarded-for") || "client";
    const rateCheck = checkRateLimit(`reg:${body.email.trim().toLowerCase() || ip}`, 6, 180000);
    if (!rateCheck.allowed) {
      return NextResponse.json(
        {
          error: `Too many submissions. Please wait ${rateCheck.retryAfterSeconds} seconds before retrying.`,
        },
        { status: 429 }
      );
    }

    // Strictly verify that the email being registered matches the verified OTP token
    const verifiedToken =
      body.otpVerifiedToken || req.cookies.get("tt_otp_verified")?.value;
    const isOtpTokenValid = verifiedToken
      ? verifyEmailVerifiedToken(verifiedToken, body.email)
      : false;

    if (!isOtpTokenValid) {
      return NextResponse.json(
        {
          error:
            "Email OTP verification is missing, expired, or belongs to a different email address. Please verify OTP for this email again.",
        },
        { status: 400 }
      );
    }

    if (!body.vehicleName || !body.vehiclePlateNumber || !body.category) {
      return NextResponse.json(
        { error: "Vehicle name, plate number, and category are required." },
        { status: 400 }
      );
    }

    if (!body.drivingLicenseNumber || !body.insurancePolicyNumber) {
      return NextResponse.json(
        { error: "Driving license and insurance policy details are required." },
        { status: 400 }
      );
    }

    // Check if participant with this email is already registered
    const existing = await getRegistrationByEmail(body.email);
    if (existing) {
      return NextResponse.json(
        {
          error: `An entry with email "${body.email}" already exists with ID: ${existing.id}. You can track your status on the status page.`,
          existingId: existing.id,
        },
        { status: 409 }
      );
    }

    const record = await createRegistration(body, req.nextUrl.origin);

    const response = NextResponse.json({
      success: true,
      message: "Registration submitted successfully! Your documents are now pending verification by TERRATIGERS stewards.",
      registration: record,
    });
    response.cookies.delete("tt_otp_verified");
    return response;
  } catch (error: unknown) {
    console.error("API register error:", error);
    return NextResponse.json(
      { error: "Failed to process registration. Please check your data and retry." },
      { status: 500 }
    );
  }
}

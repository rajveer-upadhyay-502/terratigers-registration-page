import { NextRequest, NextResponse } from "next/server";
import { submitPaymentDetails, getRegistrationById } from "@/lib/storage";

export async function POST(req: NextRequest) {
  try {
    const { id, utrNumber, amount, screenshotBase64, screenshotFileName } = await req.json();

    if (!id || !utrNumber) {
      return NextResponse.json(
        { error: "Registration ID and UPI UTR / Transaction Reference Number are required." },
        { status: 400 }
      );
    }

    const existing = await getRegistrationById(id);
    if (!existing) {
      return NextResponse.json(
        { error: "Registration not found." },
        { status: 404 }
      );
    }

    if (existing.status !== "APPROVED_PENDING_PAYMENT" && existing.status !== "PAYMENT_PENDING_VERIFICATION") {
      return NextResponse.json(
        { error: `Cannot submit payment for status: ${existing.status}` },
        { status: 400 }
      );
    }

    const updated = await submitPaymentDetails(
      id,
      utrNumber,
      amount || 0,
      screenshotBase64,
      screenshotFileName,
      req.nextUrl.origin
    );

    return NextResponse.json({
      success: true,
      message: "Payment details submitted successfully! The admin team will confirm your payment shortly.",
      registration: updated,
    });
  } catch (error: unknown) {
    console.error("API submit payment error:", error);
    return NextResponse.json(
      { error: "Failed to submit payment details." },
      { status: 500 }
    );
  }
}

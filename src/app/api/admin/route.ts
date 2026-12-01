import { NextRequest, NextResponse } from "next/server";
import {
  getAllRegistrations,
  updateRegistrationStatus,
  confirmPayment,
  isGoogleConfigured,
} from "@/lib/storage";
import { APP_CONFIG } from "@/lib/config";
import { sendStatusUpdateEmail } from "@/lib/email";
import {
  verifyCaptcha,
  checkRateLimit,
  isRateLimitedOnly,
  clearRateLimit,
} from "@/lib/captcha";
import { RegistrationStatus } from "@/types";

function checkAdminAuth(req: NextRequest): {
  authenticated: boolean;
  rateLimited?: boolean;
  retryAfter?: number;
} {
  const ip = req.headers.get("x-forwarded-for") || "admin_client";
  const pin = req.headers.get("x-admin-pin") || req.nextUrl.searchParams.get("pin");
  const rateKey = `admin_pin_attempts:${ip}`;

  // First check if IP is currently locked out from prior failed attempts
  const lockStatus = isRateLimitedOnly(rateKey, 6);
  if (!lockStatus.allowed) {
    return {
      authenticated: false,
      rateLimited: true,
      retryAfter: lockStatus.retryAfterSeconds,
    };
  }

  const matches = pin === APP_CONFIG.adminPin;
  if (!matches) {
    // Only record failed PIN attempts toward the rate limit
    const rate = checkRateLimit(rateKey, 6, 120000);
    if (!rate.allowed) {
      return {
        authenticated: false,
        rateLimited: true,
        retryAfter: rate.retryAfterSeconds,
      };
    }
    return { authenticated: false };
  }

  clearRateLimit(rateKey);
  return { authenticated: true };
}

export async function GET(req: NextRequest) {
  const captchaToken = req.headers.get("x-captcha-token");
  const captchaCode = req.headers.get("x-captcha-code");

  if (captchaToken && captchaCode) {
    const captchaRes = verifyCaptcha(captchaCode, captchaToken);
    if (!captchaRes.valid) {
      return NextResponse.json(
        { error: captchaRes.error || "Incorrect verification code. Please check and retry." },
        { status: 400 }
      );
    }
  }

  const auth = checkAdminAuth(req);
  if (auth.rateLimited) {
    return NextResponse.json(
      { error: `Too many failed attempts. Please wait ${auth.retryAfter}s before retrying.` },
      { status: 429 }
    );
  }
  if (!auth.authenticated) {
    return NextResponse.json({ error: "Unauthorized. Invalid Admin PIN." }, { status: 401 });
  }

  try {
    const registrations = await getAllRegistrations();

    const analytics = {
      total: registrations.length,
      byStatus: {
        PENDING_VERIFICATION: 0,
        APPROVED_PENDING_PAYMENT: 0,
        PAYMENT_PENDING_VERIFICATION: 0,
        CONFIRMED: 0,
        REJECTED: 0,
      } as Record<RegistrationStatus, number>,
      byCategory: {
        R1: 0,
        R2: 0,
        R3: 0,
      },
      byFuelType: {} as Record<string, number>,
      totalRevenue: 0,
      medicalAlertsCount: 0,
    };

    registrations.forEach((r) => {
      if (analytics.byStatus[r.status] !== undefined) {
        analytics.byStatus[r.status]++;
      }
      if (analytics.byCategory[r.category] !== undefined) {
        analytics.byCategory[r.category]++;
      }
      analytics.byFuelType[r.fuelType] = (analytics.byFuelType[r.fuelType] || 0) + 1;

      if (r.status === "CONFIRMED" && r.paymentDetails?.paidAmount) {
        analytics.totalRevenue += r.paymentDetails.paidAmount;
      }

      if (
        (r.medicalIssues && r.medicalIssues.toLowerCase() !== "none") ||
        (r.medication && r.medication.toLowerCase() !== "none")
      ) {
        analytics.medicalAlertsCount++;
      }
    });

    return NextResponse.json({
      success: true,
      registrations,
      analytics,
      googleConfigured: isGoogleConfigured(),
    });
  } catch (error: unknown) {
    console.error("Admin GET error:", error);
    return NextResponse.json(
      { error: "Failed to fetch admin data." },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const auth = checkAdminAuth(req);
  if (auth.rateLimited) {
    return NextResponse.json(
      { error: `Too many failed attempts. Please wait ${auth.retryAfter}s before retrying.` },
      { status: 429 }
    );
  }
  if (!auth.authenticated) {
    return NextResponse.json({ error: "Unauthorized. Invalid Admin PIN." }, { status: 401 });
  }

  try {
    const { action, id, reason, adminNotes, captchaToken, captchaCode } = await req.json();

    if (captchaToken && captchaCode) {
      const captchaRes = verifyCaptcha(captchaCode, captchaToken);
      if (!captchaRes.valid) {
        return NextResponse.json({ error: captchaRes.error || "Verification check failed" }, { status: 400 });
      }
    }

    if (!id) {
      return NextResponse.json({ error: "Registration ID is required." }, { status: 400 });
    }

    let updated = null;

    switch (action) {
      case "approve":
        updated = await updateRegistrationStatus(id, "APPROVED_PENDING_PAYMENT", undefined, adminNotes);
        break;

      case "reject":
        if (!reason) {
          return NextResponse.json({ error: "Rejection reason is required." }, { status: 400 });
        }
        updated = await updateRegistrationStatus(id, "REJECTED", reason, adminNotes);
        break;

      case "confirm_payment":
        updated = await confirmPayment(id, adminNotes);
        break;

      case "reset":
        updated = await updateRegistrationStatus(id, "PENDING_VERIFICATION", undefined, adminNotes);
        break;

      default:
        return NextResponse.json({ error: `Unknown action: ${action}` }, { status: 400 });
    }

    if (!updated) {
      return NextResponse.json({ error: "Registration record not found." }, { status: 404 });
    }

    let emailResult: { sent: boolean; error?: string } = { sent: false };
    if (action === "approve") {
      emailResult = await sendStatusUpdateEmail(updated, "approved", req.nextUrl.origin);
    } else if (action === "reject") {
      emailResult = await sendStatusUpdateEmail(updated, "rejected", req.nextUrl.origin);
    } else if (action === "confirm_payment") {
      emailResult = await sendStatusUpdateEmail(updated, "confirmed", req.nextUrl.origin);
    }

    return NextResponse.json({
      success: true,
      message: `Action "${action}" completed successfully.`,
      emailSent: emailResult.sent,
      emailError: emailResult.error,
      registration: updated,
    });
  } catch (error: unknown) {
    console.error("Admin POST error:", error);
    return NextResponse.json(
      { error: "Failed to execute admin action." },
      { status: 500 }
    );
  }
}

import { NextRequest, NextResponse } from "next/server";
import { getRegistrationByEmail } from "@/lib/storage";

export async function GET(req: NextRequest) {
  try {
    const email = req.nextUrl.searchParams.get("email")?.trim().toLowerCase();
    if (!email || !email.includes("@")) {
      return NextResponse.json({ exists: false });
    }

    const existing = await getRegistrationByEmail(email);
    if (existing) {
      return NextResponse.json({
        exists: true,
        id: existing.id,
      });
    }

    return NextResponse.json({ exists: false });
  } catch (error) {
    console.error("Check email error:", error);
    return NextResponse.json({ exists: false });
  }
}

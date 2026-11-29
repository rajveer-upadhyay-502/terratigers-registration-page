import { NextRequest, NextResponse } from "next/server";
import { generateCaptcha, verifyCaptcha } from "@/lib/captcha";

export async function GET() {
  try {
    const challenge = generateCaptcha();
    return NextResponse.json(challenge);
  } catch (err: unknown) {
    console.error("Captcha generation error:", err);
    return NextResponse.json(
      { error: "Failed to generate security challenge" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const { token, code } = await req.json();

    const result = verifyCaptcha(code, token);
    if (!result.valid) {
      return NextResponse.json({ error: result.error || "Invalid captcha code" }, { status: 400 });
    }

    return NextResponse.json({ success: true, message: "Security check passed" });
  } catch (err: unknown) {
    console.error("Captcha verify error:", err);
    return NextResponse.json(
      { error: "Failed to verify security challenge" },
      { status: 500 }
    );
  }
}

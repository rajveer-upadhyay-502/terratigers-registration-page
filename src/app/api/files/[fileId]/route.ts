import { NextRequest, NextResponse } from "next/server";
import { getStoredFile } from "@/lib/storage";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ fileId: string }> }
) {
  try {
    const { fileId } = await context.params;
    const cleanId = decodeURIComponent(fileId || "").replace(/\.\./g, "");
    if (!cleanId) {
      return NextResponse.json({ error: "Invalid file ID" }, { status: 400 });
    }

    const file = await getStoredFile(cleanId);
    if (!file) {
      return NextResponse.json({ error: "Document not found" }, { status: 404 });
    }

    return new NextResponse(new Uint8Array(file.buffer), {
      status: 200,
      headers: {
        "Content-Type": file.mimeType,
        "Content-Disposition": `inline; filename="${file.fileName}"`,
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch (error) {
    console.error("File serve error:", error);
    return NextResponse.json({ error: "Failed to load document" }, { status: 500 });
  }
}

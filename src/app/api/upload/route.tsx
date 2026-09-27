import { validateImage } from "@/lib/validation/image";
import { readFormData, inputErrorResponse } from "@/lib/validation/api";
import { rateLimit, tooManyRequests } from "@/lib/rateLimit";
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { v2 as cloudinary } from "cloudinary";

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];

export async function POST(request: Request) {
  // only authenticated users can upload
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const limit = await rateLimit(`upload:${session.user.id}`, 5, 60_000);
    if (!limit.ok) return tooManyRequests(limit.retryAfter, limit.status);
    const formData = await readFormData(request, MAX_FILE_SIZE + 64 * 1024);
    const file = formData.get("file");

    if (!file || !(file instanceof File)) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    // reject non-images and oversized files before touching Cloudinary
    if (!ALLOWED_TYPES.includes(file.type)) {
      return NextResponse.json(
        { error: "Unsupported file type. Use JPEG, PNG, WebP or GIF." },
        { status: 400 }
      );
    }
    if (file.size === 0 || file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: "File is too large (max 5 MB)." },
        { status: 400 }
      );
    }

    // convert the File to a Base64 data URI.
    const buffer = await file.arrayBuffer();
    await validateImage(Buffer.from(buffer), file.type);
    const base64 = Buffer.from(buffer).toString("base64");
    const dataUri = `data:${file.type};base64,${base64}`;

    // upload the image to Cloudinary.
    const result = await cloudinary.uploader.upload(dataUri, {
      folder: "profile_pics",
    });

    return NextResponse.json({ url: result.secure_url });
  } catch (error) {
    const invalid = inputErrorResponse(error);
    if (invalid) return invalid;
    console.error("Upload error:", error);
    return NextResponse.json({ error: "Upload failed" }, { status: 500 });
  }
}

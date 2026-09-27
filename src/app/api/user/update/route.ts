import { rateLimit, tooManyRequests } from "@/lib/rateLimit";
import { readJson, passwordValue, textField, inputErrorResponse, InputError } from "@/lib/validation/api";
// app/api/user/update/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import bcrypt from "bcrypt";
import prisma from "@/lib/prisma";

interface UpdateData {
  username?: string;
  hashedPassword?: string;
  image?: string;
}

export async function POST(req: NextRequest) {
  // check if user is logged in
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const limit = await rateLimit(`user/update:${session.user.id}`, 30, 60_000);
    if (!limit.ok) return tooManyRequests(limit.retryAfter, limit.status);
    const body = await readJson(req);
    const updateData: UpdateData = {};
    if (body.username !== undefined) updateData.username = textField(body.username, "Username", 50);
    if (body.profileImage !== undefined) {
      const image = textField(body.profileImage, "Image URL", 2048);
      let url: URL;
      try { url = new URL(image); } catch { throw new InputError("Invalid image URL"); }
      if (url.protocol !== "https:" || url.hostname !== "res.cloudinary.com") throw new InputError("Image must be hosted on Cloudinary");
      updateData.image = image;
    }
    if (body.password !== undefined) {
      const password = passwordValue(body.password);
      const currentPassword = body.currentPassword;
      if (typeof currentPassword !== "string" || new TextEncoder().encode(currentPassword).length > 72) throw new InputError("Current password is required");
      const current = await prisma.user.findUnique({ where: { id: session.user.id } });
      if (!current || !await bcrypt.compare(currentPassword, current.hashedPassword)) throw new InputError("Current password is incorrect");
      updateData.hashedPassword = await bcrypt.hash(password, 10);
    }
    // update the user in the DB
    const updatedUser = await prisma.user.update({
      where: { id: session.user.id },
      data: updateData,
      select: { id: true, email: true, username: true, image: true },
    });

    return NextResponse.json({ user: updatedUser });
  } catch (error) {
    const invalid = inputErrorResponse(error);
    if (invalid) return invalid;
    console.error("Update error:", error);
    return NextResponse.json({ error: "Update failed" }, { status: 500 });
  }
}

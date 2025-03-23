// app/api/user/update/route.ts
import { NextRequest, NextResponse } from "next/server";
import { PrismaClient } from "@prisma/client";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import bcrypt from "bcrypt";

interface UpdateData {
  username?: string;
  hashedPassword?: string;
  image?: string;
}

const prisma = new PrismaClient();

export async function POST(req: NextRequest) {
  // 1. Check if user is logged in
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // 2. Parse the request body
  const { username, password, profileImage } = await req.json();

  // Build the update data object
  const updateData: UpdateData = {};

  // If the user provided a username, set it
  if (username) {
    updateData.username = username;
  }

  // If the user provided a new password, hash it
  if (password) {
    const hashed = await bcrypt.hash(password, 10);
    updateData.hashedPassword = hashed;
  }

  // If the user provided a new image URL, set it
  if (profileImage) {
    updateData.image = profileImage;
  }

  try {
    // 3. Update the user in the DB
    const updatedUser = await prisma.user.update({
      where: { id: session.user.id },
      data: updateData,
    });

    return NextResponse.json({ user: updatedUser });
  } catch (error) {
    console.error("Update error:", error);
    return NextResponse.json({ error: "Update failed" }, { status: 500 });
  }
}

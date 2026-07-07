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

  const { username, password, profileImage } = await req.json();

  const updateData: UpdateData = {};

  if (username) {
    updateData.username = username;
  }

  // if the user provided a new password, hash it
  if (password) {
    const hashed = await bcrypt.hash(password, 10);
    updateData.hashedPassword = hashed;
  }

  if (profileImage) {
    updateData.image = profileImage;
  }

  try {
    // update the user in the DB
    const updatedUser = await prisma.user.update({
      where: { id: session.user.id },
      data: updateData,
      select: { id: true, email: true, username: true, image: true },
    });

    return NextResponse.json({ user: updatedUser });
  } catch (error) {
    console.error("Update error:", error);
    return NextResponse.json({ error: "Update failed" }, { status: 500 });
  }
}

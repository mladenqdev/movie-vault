import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcrypt";
import prisma from "@/lib/prisma";
import { createHash } from "node:crypto";
import { readJson, textField, passwordValue, inputErrorResponse } from "@/lib/validation/api";
import { rateLimit, getClientIp, tooManyRequests } from "@/lib/rateLimit";

export async function POST(req: NextRequest) {
  try {
    const limit = await rateLimit(`reset:${getClientIp(req)}`, 10, 10 * 60_000);
    if (!limit.ok) return tooManyRequests(limit.retryAfter, limit.status);
    const body = await readJson(req);
    const token = textField(body.token, "Token", 64, 64);
    const password = passwordValue(body.password);
    const resetToken = createHash("sha256").update(token).digest("hex");
    const hashedPassword = await bcrypt.hash(password, 10);
    // One conditional write consumes the token, including concurrent attempts.
    const result = await prisma.user.updateMany({
      where: { resetToken, resetTokenExpiry: { gt: new Date() } },
      data: { hashedPassword, resetToken: null, resetTokenExpiry: null },
    });
    if (result.count !== 1) return NextResponse.json({ error: "Invalid or expired reset token" }, { status: 400 });

    return NextResponse.json(
      { message: "Password has been reset successfully" },
      { status: 200 }
    );
  } catch (error) {
    const invalid = inputErrorResponse(error);
    if (invalid) return invalid;
    console.error("Password reset error:", error);
    return NextResponse.json(
      { error: "An error occurred while resetting your password" },
      { status: 500 }
    );
  }
}

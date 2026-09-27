import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { sendEmail } from "@/lib/email";
import prisma from "@/lib/prisma";
import { rateLimit, getClientIp, tooManyRequests } from "@/lib/rateLimit";
import { readJson, emailValue, inputErrorResponse } from "@/lib/validation/api";


export async function POST(req: NextRequest) {
  // cap reset emails per IP: 3 per 10 minutes (anti email-bombing / quota burn)
  const limit = await rateLimit(`forgot-pw:${getClientIp(req)}`, 3, 10 * 60_000);
  if (!limit.ok) return tooManyRequests(limit.retryAfter, limit.status);

  try {
    const contentType = req.headers.get("content-type");

    if (!contentType || !contentType.includes("application/json")) {
      return NextResponse.json(
        { error: "Content-Type must be application/json" },
        { status: 400 }
      );
    }

    const body = await readJson(req);
    const email = emailValue(body.email);

    // find user by email
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      // for security reasons, return success even if the email doesn't exist
      return NextResponse.json(
        {
          message:
            "If an account exists with this email, you will receive password reset instructions.",
        },
        { status: 200 }
      );
    }

    // generate reset token
    const resetToken = crypto.randomBytes(32).toString("hex");
    const resetTokenExpiry = new Date(Date.now() + 3600000); // 1 hour from now

    // save reset token and expiry to user record
    await prisma.user.update({
      where: { id: user.id },
      data: {
        resetToken: crypto.createHash("sha256").update(resetToken).digest("hex"),
        resetTokenExpiry,
      },
    });

    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

    // create reset password URL
    const resetUrl = `${baseUrl}/reset-password?token=${resetToken}`;

    try {
      // send email
      await sendEmail({
        to: email,
        subject: "Reset Your MovieVault Password",
        html: `
          <h1>Reset Your Password</h1>
          <p>You have requested to reset your password. Click the link below to set a new password:</p>
          <a href="${resetUrl}">Reset Password</a>
          <p>This link will expire in 1 hour.</p>
          <p>If you did not request this, please ignore this email.</p>
        `,
      });
    } catch (error) {
      // Keep the public response identical for existing and unknown accounts.
      console.error("Password reset email delivery failed", error instanceof Error ? error.name : "Unknown");
      await prisma.user.updateMany({
        where: { id: user.id, resetToken: crypto.createHash("sha256").update(resetToken).digest("hex") },
        data: { resetToken: null, resetTokenExpiry: null },
      });
    }

    return NextResponse.json(
      {
        message:
          "If an account exists with this email, you will receive password reset instructions.",
      },
      { status: 200 }
    );
  } catch (error) {
    const invalid = inputErrorResponse(error);
    if (invalid) return invalid;
    console.error("Password reset request failed");
    return NextResponse.json(
      { error: "An error occurred while processing your request" },
      { status: 500 }
    );
  }
}

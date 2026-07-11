import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { Resend } from "resend";
import prisma from "@/lib/prisma";
import { rateLimit, getClientIp, tooManyRequests } from "@/lib/rateLimit";
const resend = new Resend(process.env.RESEND_API_KEY);

// email configuration
const EMAIL_FROM = "notifications@mail.mldnq.com";

export async function POST(req: NextRequest) {
  // cap reset emails per IP: 3 per 10 minutes (anti email-bombing / quota burn)
  const limit = rateLimit(`forgot-pw:${getClientIp(req)}`, 3, 10 * 60_000);
  if (!limit.ok) return tooManyRequests(limit.retryAfter);

  try {
    const contentType = req.headers.get("content-type");

    if (!contentType || !contentType.includes("application/json")) {
      return NextResponse.json(
        { error: "Content-Type must be application/json" },
        { status: 400 }
      );
    }

    let body;
    try {
      const text = await req.text();
      body = JSON.parse(text);
    } catch (parseError) {
      console.error("Error parsing request body:", parseError);
      return NextResponse.json(
        { error: "Invalid JSON payload" },
        { status: 400 }
      );
    }

    const email = body?.email;

    if (!email) {
      return NextResponse.json({ error: "Email is required" }, { status: 400 });
    }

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
        resetToken,
        resetTokenExpiry,
      },
    });

    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

    // create reset password URL
    const resetUrl = `${baseUrl}/reset-password?token=${resetToken}`;

    try {
      // send email
      await resend.emails.send({
        from: EMAIL_FROM,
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
      console.error("Email sending error details:", {
        name: error instanceof Error ? error.name : "Unknown error",
        message: error instanceof Error ? error.message : String(error),
      });
      throw new Error(
        `Failed to send reset email: ${
          error instanceof Error ? error.message : "Unknown error"
        }`
      );
    }

    return NextResponse.json(
      {
        message:
          "If an account exists with this email, you will receive password reset instructions.",
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Password reset error:", error);
    return NextResponse.json(
      { error: "An error occurred while processing your request" },
      { status: 500 }
    );
  }
}

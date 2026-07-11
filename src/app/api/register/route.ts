// app/api/register/route.ts
import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcrypt";
import prisma from "@/lib/prisma";
import { passwordRules } from "@/lib/validation/registerSchema";
import { rateLimit, getClientIp, tooManyRequests } from "@/lib/rateLimit";

const emailRules = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

export async function POST(req: NextRequest) {
  // cap account creation per IP: 5 per 10 minutes
  const limit = rateLimit(`register:${getClientIp(req)}`, 5, 10 * 60_000);
  if (!limit.ok) return tooManyRequests(limit.retryAfter);

  try {
    const { email, password } = await req.json();

    // check if required fields are present
    if (!email || !password) {
      return NextResponse.json(
        { error: "Missing email or password" },
        { status: 400 }
      );
    }

    if (typeof email !== "string" || !emailRules.test(email)) {
      return NextResponse.json(
        { error: "Please enter a valid email address" },
        { status: 400 }
      );
    }

    if (typeof password !== "string" || !passwordRules.test(password)) {
      return NextResponse.json(
        {
          error:
            "Password must be at least 8 characters and contain at least 1 uppercase letter, 1 lowercase letter, 1 number, and 1 special character",
        },
        { status: 400 }
      );
    }

    // check if a user with this email already exists
    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) {
      return NextResponse.json(
        { error: "Email already in use" },
        { status: 400 }
      );
    }

    // hash the password
    const hashedPassword = await bcrypt.hash(password, 10);

    // create a new user record in the database
    const newUser = await prisma.user.create({
      data: {
        email,
        hashedPassword,
      },
      select: { id: true, email: true },
    });

    return NextResponse.json({ user: newUser }, { status: 201 });
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: "Something went wrong" },
      { status: 500 }
    );
  }
}

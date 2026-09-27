// app/api/register/route.ts
import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcrypt";
import prisma from "@/lib/prisma";
import { readJson, emailValue, passwordValue, inputErrorResponse } from "@/lib/validation/api";
import { rateLimit, getClientIp, tooManyRequests } from "@/lib/rateLimit";



export async function POST(req: NextRequest) {
  // cap account creation per IP: 5 per 10 minutes
  const limit = await rateLimit(`register:${getClientIp(req)}`, 5, 10 * 60_000);
  if (!limit.ok) return tooManyRequests(limit.retryAfter, limit.status);

  try {
    const body = await readJson(req);
    const email = emailValue(body.email);
    const password = passwordValue(body.password);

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
    const invalid = inputErrorResponse(error);
    if (invalid) return invalid;
    console.error(error);
    return NextResponse.json(
      { error: "Something went wrong" },
      { status: 500 }
    );
  }
}

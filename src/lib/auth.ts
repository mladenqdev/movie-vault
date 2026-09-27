import { createHmac } from "node:crypto";
import { rateLimit } from "@/lib/rateLimit";
import NextAuth, { NextAuthOptions, User } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import bcrypt from "bcrypt";
import prisma from "@/lib/prisma";

export const authOptions: NextAuthOptions = {
  secret: process.env.NEXTAUTH_SECRET,
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "text" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials, req): Promise<User | null> {
        if (!credentials?.email || !credentials?.password) {
          throw new Error("Invalid email or password");
        }

        if (credentials.email.length > 254 || new TextEncoder().encode(credentials.password).length > 72) throw new Error("Invalid email or password");
        const ip = String(req.headers?.["x-forwarded-for"] ?? "unknown").split(",")[0];
        if (!(await rateLimit(`login-ip:${ip}`, 30, 10 * 60_000)).ok) throw new Error("Too many attempts. Please try again later.");
        const limit = await rateLimit(`login:${credentials.email.toLowerCase()}`, 10, 10 * 60_000);
        if (!limit.ok) throw new Error("Too many attempts. Please try again later.");
        const user = await prisma.user.findUnique({
          where: { email: credentials.email },
        });

        const passwordMatch = await bcrypt.compare(
          credentials.password,
          user?.hashedPassword ?? "$2b$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy"
        );
        if (!user || !passwordMatch) throw new Error("Invalid email or password");

        // convert user.id to string in case it's a number
        return {
          id: String(user.id),
          email: user.email,
          username: user.username,
          image: user.image,
        } as User;
      },
    }),
  ],
  session: {
    strategy: "jwt",
  },
  callbacks: {
    async jwt({ token, user }) {
      const id = user?.id ?? token.id;
      if (typeof id !== "string") return {};
      const current = await prisma.user.findUnique({ where: { id }, select: { id: true, username: true, image: true, hashedPassword: true } });
      if (!current) return {};
      const version = createHmac("sha256", process.env.NEXTAUTH_SECRET!).update(current.hashedPassword).digest("hex");
      // A password change invalidates every existing token. Legacy tokens
      // without a credential binding must sign in again once after rollout.
      if (!user && token.credentialVersion !== version) return {};
      return { ...token, id: current.id, username: current.username, image: current.image, credentialVersion: version };
    },
    async session({ session, token }) {
      session.user.id = "";
      if (token.id) {
        session.user.id = token.id as string;
        session.user.username = (token.username as string) ?? undefined;
        session.user.image = (token.image as string) ?? undefined;
      }
      return session;
    },
  },
};

const handler = NextAuth(authOptions);

export { handler as GET, handler as POST };

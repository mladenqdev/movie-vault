import { DefaultSession, DefaultUser } from "next-auth";

// 1) Augment the `next-auth/jwt` module to include `id` on the JWT
declare module "next-auth/jwt" {
  interface JWT {
    id?: string;
    username?: string;
  }
}

// 2) Augment the `next-auth` module for the session and user
declare module "next-auth" {
  interface Session {
    user: {
      id?: string;
      username?: string;
    } & DefaultSession["user"];
  }

  interface User extends DefaultUser {
    id?: string;
    username?: string;
  }
}

export {};

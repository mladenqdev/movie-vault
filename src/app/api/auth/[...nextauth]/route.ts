import NextAuth from "next-auth";

import { authOptions } from "../../../../../lib/auth";

// 2) Create the NextAuth handler using our authOptions
const handler = NextAuth(authOptions);

// 3) Export the handler for the App Router
export { handler as GET, handler as POST };

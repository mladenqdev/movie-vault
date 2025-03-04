import { withAuth } from "next-auth/middleware";

export default withAuth(
  function middleware() {
    return;
  },
  {
    callbacks: {
      // only allow access if a token exists (i.e., the user is authenticated)
      authorized: ({ token }) => !!token,
    },
    pages: {
      // if unauthorized, redirect to the login page
      signIn: "/login",
    },
  }
);

// This configuration tells NextAuth which routes to protect.
// In this example, all routes under /protected will be restricted.
export const config = { matcher: ["/protected/:path*"] };

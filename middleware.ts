import { withAuth } from "next-auth/middleware";

export default withAuth(
  // This optional middleware function can be customized if needed.
  function middleware() {
    return;
  },
  {
    callbacks: {
      // Only allow access if a token exists (i.e., the user is authenticated)
      authorized: ({ token }) => !!token,
    },
    pages: {
      // If unauthorized, redirect to the login page
      signIn: "/login",
    },
  }
);

// This configuration tells NextAuth which routes to protect.
// In this example, all routes under /protected will be restricted.
export const config = { matcher: ["/protected/:path*"] };

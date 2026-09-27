import { withAuth } from "next-auth/middleware";

export default withAuth(
  function middleware() {
    return;
  },
  {
    callbacks: {
      // only allow access if a token exists (i.e., the user is authenticated)
      authorized: ({ token }) => !!token?.id && !!token?.credentialVersion,
    },
    pages: {
      // if unauthorized, redirect to the login page
      signIn: "/login",
    },
  }
);

export const config = {
  matcher: [
    "/home",
    "/search",
    "/my-reviews",
    "/my-watchlists",
    "/watchlists/:path*",
    "/watchrooms/:path*",
    "/user/:path*",
    "/movie/:path*",
    "/tv/:path*",
  ],
};

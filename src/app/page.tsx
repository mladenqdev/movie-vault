import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "./api/auth/[...nextauth]/route";

export default async function Root() {
  const session = await getServerSession(authOptions);

  // If the user is not logged in, redirects to login page
  if (!session) {
    redirect("/login");
  } else {
    // If the user is logged in, redirects to protected homepage
    redirect("/protected/home");
  }
}

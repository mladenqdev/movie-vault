// app/page.tsx

import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "../lib/auth";

export default async function Root() {
  const session = await getServerSession(authOptions);

  // if the user is not logged in, redirect to login page
  if (!session) {
    redirect("/login");
  } else {
    // if the user is logged in, redirect to protected homepage
    redirect("/protected/home");
  }
}

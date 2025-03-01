"use client";

import { useEffect } from "react";
import TopBar from "../components/TopBar";
import { useSession } from "next-auth/react";

import { useUser } from "@/contexts/UserContext";

export default function ProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { data: session, status } = useSession();
  const { setUser } = useUser();

  useEffect(() => {
    if (session && session.user) {
      setUser(session.user);
    }
  }, [session, setUser]);

  if (status === "loading") {
    return <p>Loading...</p>;
  }

  return (
    <div>
      <TopBar />

      <main className="pt-[71.5px]">{children}</main>
    </div>
  );
}

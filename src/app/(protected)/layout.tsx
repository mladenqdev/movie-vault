"use client";

import { useEffect } from "react";
import TopBar from "../components/TopBar";
import { useSession } from "next-auth/react";

import { useUser } from "@/contexts/UserContext";

import Loader from "../components/icons/Loader";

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
    return (
      <div
        className="absolute inset-0 bg-no-repeat bg-cover bg-center opacity-60"
        style={{ backgroundImage: "url('/images/cover.jpg')" }}
      >
        <div className="absolute inset-0 bg-black opacity-30" />
        <div className="absolute inset-0 flex items-center justify-center">
          <Loader width={124} height={124} />
        </div>
      </div>
    );
  }

  return (
    <div>
      <TopBar />

      <main className="pt-[calc(71.5px+env(safe-area-inset-top))]">{children}</main>
    </div>
  );
}

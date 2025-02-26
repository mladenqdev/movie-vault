"use client";

import { useEffect } from "react";
import { useSession } from "next-auth/react";

import { useUser } from "@/contexts/UserContext";

export default function HomePage() {
  const { data: session, status } = useSession();
  const { user, setUser } = useUser();

  useEffect(() => {
    if (session && session.user) {
      setUser(session.user);
    }
  }, [session, setUser]);

  if (status === "loading") return <p>Loading...</p>;
  if (!session) return <p>You are not authenticated.</p>;

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gray-100">
      <div className="w-96 bg-white p-6 rounded shadow text-center">
        <h1 className="text-2xl font-bold mb-4 text-gray-900">
          Welcome, {user && (user.username || user.email)}!
        </h1>
      </div>
    </div>
  );
}

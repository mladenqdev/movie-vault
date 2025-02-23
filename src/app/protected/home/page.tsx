"use client";

import { useState, useEffect } from "react";
import { useSession, signOut } from "next-auth/react";

import { useNotification } from "@/contexts/NotificationContext";

export default function HomePage() {
  const { data: session, status } = useSession();
  const { showNotification } = useNotification();

  const [username, setUsername] = useState("");
  const [newUsername, setNewUsername] = useState("");

  useEffect(() => {
    if (session) {
      setUsername(session.user.username || "");
      setNewUsername(session.user.username || "");
    }
  }, [session]);

  if (status === "loading") return <p>Loading...</p>;
  if (!session) return <p>You are not authenticated.</p>;

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/user/update", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: newUsername }),
    });
    if (res.ok) {
      setUsername(newUsername);
      showNotification({
        message: "Username updated successfully!",
        type: "success",
      });
    } else {
      const data = await res.json();
      showNotification({
        message: data.error || "Update failed",
        type: "success",
      });
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gray-100">
      <div className="w-96 bg-white p-6 rounded shadow text-center">
        <h1 className="text-2xl font-bold mb-4 text-gray-900">
          Welcome, {username || session.user.email}!
        </h1>
        <form onSubmit={handleUpdate}>
          <label className="block mb-2 font-semibold text-gray-700">
            Update Username:
          </label>
          <input
            type="text"
            value={newUsername}
            onChange={(e) => setNewUsername(e.target.value)}
            className="border border-gray-300 p-2 w-full rounded mb-4 text-gray-800"
          />
          <button
            type="submit"
            className="bg-blue-600 text-white py-2 px-4 rounded hover:bg-blue-700"
          >
            Update
          </button>
        </form>
        <button
          onClick={() => signOut({ callbackUrl: "/login" })}
          className="mt-4 text-red-600 underline"
        >
          Log Out
        </button>
      </div>
    </div>
  );
}

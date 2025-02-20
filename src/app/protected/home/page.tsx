"use client";

import { signOut } from "next-auth/react";

export default function HomePage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-100">
      {/* Card container */}
      <div className="w-96 bg-white p-6 rounded shadow text-center">
        <h1 className="text-3xl font-bold mb-4 text-gray-900">
          Welcome to Home
        </h1>
        <p className="text-gray-700 mb-4">
          You should only see this if authenticated!
        </p>
        <button
          onClick={() => signOut({ callbackUrl: "/login" })}
          className="bg-blue-600 text-white py-2 px-4 rounded hover:bg-blue-700"
        >
          Log Out
        </button>
      </div>
    </div>
  );
}

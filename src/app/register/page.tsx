"use client";

import { useState, FormEvent } from "react";
import { useRouter } from "next/navigation";

export default function RegisterPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const router = useRouter();

  async function handleRegister(e: FormEvent) {
    e.preventDefault();

    // Send a POST request to our /api/register route
    const res = await fetch("/api/register", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ email, password }),
    });

    if (res.ok) {
      // Registration succeeded; redirect to /login or wherever you want
      router.push("/login");
    } else {
      // Handle error
      const data = await res.json();
      alert(data.error || "Failed to register");
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-100">
      <form
        onSubmit={handleRegister}
        className="w-96 bg-white p-6 rounded shadow"
      >
        <h1 className="text-3xl font-bold mb-4">Sign Up</h1>

        <div className="mb-4">
          <label
            htmlFor="email"
            className="block mb-2 font-semibold text-gray-700"
          >
            Email
          </label>
          <input
            id="email"
            type="email"
            value={email}
            className="border border-gray-300 p-3 w-full rounded text-gray-800"
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>

        <div className="mb-4">
          <label
            htmlFor="password"
            className="block mb-2 font-semibold text-gray-700"
          >
            Password
          </label>
          <input
            id="password"
            type="password"
            value={password}
            className="border border-gray-300 p-3 w-full rounded text-gray-800"
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </div>

        <button
          type="submit"
          className="bg-blue-600 text-white py-2 px-4 rounded hover:bg-blue-700"
        >
          Register
        </button>
      </form>
    </div>
  );
}

"use client";

import { FormEvent, useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";

import { useNotification } from "@/contexts/NotificationContext";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const router = useRouter();
  const { showNotification } = useNotification();

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const res = await signIn("credentials", {
      email,
      password,
      redirect: false,
    });

    if (res?.ok) {
      router.push("/");
    } else {
      showNotification({
        message: "Invalid credentials",
        type: "error",
      });
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-100">
      <div
        className="absolute inset-0 z-0 bg-no-repeat bg-cover bg-center opacity-60"
        style={{ backgroundImage: "url('/images/cover.jpg')" }}
      />
      <form
        onSubmit={handleSubmit}
        className="w-96 bg-white z-10 text-black p-6 rounded shadow opacity-70"
      >
        <h1 className="text-3xl font-bold mb-4">Login</h1>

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
            placeholder="example@example.com"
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
          Sign In
        </button>
      </form>
    </div>
  );
}

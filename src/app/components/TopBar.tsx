"use client";

import { useState } from "react";
import { signOut } from "next-auth/react";

import ProfileDrawer from "./ProfileDrawer";

export default function TopBar() {
  const [drawerOpen, setDrawerOpen] = useState(false);

  return (
    // Make the header fixed, full width, at the top
    <header className="fixed top-0 w-full bg-gray-900 text-white p-4 shadow">
      <nav className="mx-auto flex w-full max-w-[950px] items-center justify-between">
        <div className="text-2xl font-bold">MovieVault</div>
        <div className="flex space-x-4">
          <button
            onClick={() => setDrawerOpen(!drawerOpen)}
            className="hover:text-gray-300"
          >
            Profile
          </button>
          <button
            onClick={() => console.log("PROFILE")}
            className="hover:text-gray-300"
          >
            Reviews
          </button>
          <button
            onClick={() => console.log("PROFILE")}
            className="hover:text-gray-300"
          >
            Watchlists
          </button>
          <button
            onClick={() => signOut({ callbackUrl: "/login" })}
            className="hover:text-gray-300"
          >
            Logout
          </button>
        </div>
      </nav>

      {drawerOpen && <ProfileDrawer onClose={() => setDrawerOpen(false)} />}
    </header>
  );
}

"use client";

import { useState } from "react";
import { signOut } from "next-auth/react";
import Image from "next/image";

import ProfileDrawer from "./ProfileDrawer";

export default function TopBar() {
  const [drawerOpen, setDrawerOpen] = useState(false);

  return (
    // Make the header fixed, full width, at the top
    <header
      style={{ background: "linear-gradient(270deg, #333, #333 50%, #eee)" }}
      className="fixed top-0 w-full bg-gray-900 text-white p-4 shadow"
    >
      <nav className="mx-auto flex w-full max-w-[950px] items-center justify-between">
        <div className="flex items-center">
          <Image
            src="/images/logo.png"
            alt="Logo"
            width={32}
            height={32}
            className="mr-2"
          />
          <div className="text-2xl ">MovieVault</div>
        </div>
        <div className="flex space-x-4">
          <button
            onClick={() => setDrawerOpen(true)}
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

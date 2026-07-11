"use client";

import { useState } from "react";
import { signOut } from "next-auth/react";
import Image from "next/image";
import Link from "next/link";
import { useUser } from "@/contexts/UserContext";
import ProfileDrawer from "./ProfileDrawer";
import MovieAssistantModal from "./MovieAssistantModal";
import NotificationBell from "./NotificationBell";

const TopBar = () => {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const { user } = useUser();

  const handleMenuToggle = () => {
    setMenuOpen(!menuOpen);
  };

  const handleProfileClick = () => {
    setDrawerOpen(true);
    if (menuOpen) {
      setMenuOpen(false);
    }
  };

  return (
    <header
      style={{ background: "linear-gradient(270deg, #333, #333 50%, #eee)" }}
      className="fixed top-0 w-full bg-gray-900 text-white pt-[calc(14.7px+env(safe-area-inset-top))] pb-[14.7px] px-4 shadow z-50"
    >
      <nav className="mx-auto flex w-full max-w-[1044px] items-center justify-between px-[10px]">
        <div className="flex items-center space-x-4">
          <Link href="/home" className="flex items-center space-x-2">
            <Image
              src="/images/logo.png"
              alt="Logo"
              width={72}
              height={72}
              className="mr-2"
            />
          </Link>
          <button
            onClick={() => setAssistantOpen(true)}
            className="
              bg-gray-200 
              text-black 
              rounded-full 
              px-3 py-1.5 
              hover:bg-[#444]
              hover:text-white 
              transition-colors 
              duration-300 
              ease-in-out
              text-sm
            "
          >
            AI Movie Assistant
          </button>
        </div>

        {/* desktop nav */}
        <div className="hidden md:flex items-center space-x-4">
          <Link href="/my-reviews" className="hover:text-gray-300">
            My Reviews
          </Link>
          <Link href="/my-watchlists" className="hover:text-gray-300">
            My Watchlists
          </Link>
          <Link href="/watchrooms" className="hover:text-gray-300">
            My Watchrooms
          </Link>

          <NotificationBell />

          {/* divider */}
          <div
            className="border-l border-gray-400 h-8 mx-2 my-auto"
            role="separator"
          />

          {/* avatar opens the profile drawer */}
          <div className="flex items-center space-x-2">
            <button
              onClick={handleProfileClick}
              aria-label="Open profile settings"
              title="Profile settings"
              className="rounded-full"
            >
              <Image
                src={user?.image || "/images/default-profile-image.svg"}
                alt="User avatar"
                width={42}
                height={42}
                className="rounded-full object-cover shadow-[0_4px_4px_rgba(255,255,255,0.2)] transition-shadow duration-300 hover:shadow-[0_4px_8px_rgba(255,255,255,0.45)]"
              />
            </button>
            <span className="whitespace-nowrap">
              Howdy, {user?.username ? user?.username : user?.email}
            </span>
          </div>

          <button
            onClick={() => signOut({ callbackUrl: "/login" })}
            className="
              bg-gray-200 
              text-black 
              rounded-full 
              px-3 py-1.5 
              hover:bg-[#444]
              hover:text-white 
              transition-colors 
              duration-300 
              ease-in-out
            "
          >
            Log out
          </button>
        </div>

        {/* notifications + hamburger menu (mobile only) */}
        <div className="md:hidden flex items-center gap-4">
          <NotificationBell />
          <button
            onClick={handleMenuToggle}
            className="flex flex-col items-center justify-center w-8 h-8 relative"
          aria-label="Toggle navigation menu"
          aria-expanded={menuOpen}
          aria-controls="mobile-navigation-menu"
          aria-haspopup="true"
        >
          <span
            className={`
              absolute h-0.5 w-6 bg-white transition-transform duration-300
              ${menuOpen ? "rotate-45 top-3" : "top-2"}
            `}
          />
          <span
            className={`
              absolute h-0.5 w-6 bg-white transition-all duration-300
              ${menuOpen ? "opacity-0" : "top-3"}
            `}
          />
          <span
            className={`
              absolute h-0.5 w-6 bg-white transition-transform duration-300
              ${menuOpen ? "-rotate-45 top-3" : "top-4"}
            `}
          />
          </button>
        </div>
      </nav>

      {/* mobile slide-out menu */}
      <div
        id="mobile-navigation-menu"
        role="navigation"
        aria-label="Mobile navigation menu"
        aria-hidden={!menuOpen}
        style={{
          background: "linear-gradient(180deg, #333 0%, #333 50%, #eee 100%)",
        }}
        className={`
          fixed top-[calc(71.5px+env(safe-area-inset-top))] bottom-0 left-0 right-0
          bg-gray-900 text-white p-4
          transform transition-transform duration-300
          ${menuOpen ? "translate-x-0" : "translate-x-full"}
        `}
      >
        <div className="flex flex-col items-center justify-start h-full space-y-4">
          {/* avatar opens the profile drawer */}
          <button
            onClick={handleProfileClick}
            aria-label="Open profile settings"
            className="flex items-center justify-center space-x-2"
          >
            <Image
              src={user?.image || "/images/default-profile-image.svg"}
              alt="User avatar"
              width={48}
              height={48}
              className="rounded-full object-cover shadow-[0_4px_4px_rgba(255,255,255,0.2)]"
            />
            <span className="whitespace-nowrap text-lg">
              Howdy, {user?.username ? user?.username : user?.email}
            </span>
          </button>

          {/* divider */}
          <div className="border-b border-gray-400 w-full" role="separator" />

          {/* menu items */}
          <Link
            href="/my-reviews"
            onClick={handleMenuToggle}
            className="hover:text-gray-300"
          >
            My Reviews
          </Link>
          <Link
            href="/my-watchlists"
            onClick={handleMenuToggle}
            className="hover:text-gray-300"
          >
            My Watchlists
          </Link>
          <Link
            href="/watchrooms"
            onClick={handleMenuToggle}
            className="hover:text-gray-300"
          >
            My Watchrooms
          </Link>

          {/* divider */}
          <div className="border-b border-gray-400 w-full" role="separator" />

          <button
            onClick={() => {
              signOut({ callbackUrl: "/login" });
              handleMenuToggle();
            }}
            className="
              bg-gray-200 
              text-black 
              rounded-full 
              px-3 py-1.5 
              hover:bg-gray-600 
              hover:text-white 
              transition-colors 
              duration-300 
              ease-in-out
            "
          >
            Log out
          </button>
        </div>
      </div>

      {drawerOpen && <ProfileDrawer onClose={() => setDrawerOpen(false)} />}
      {assistantOpen && (
        <MovieAssistantModal onClose={() => setAssistantOpen(false)} />
      )}
    </header>
  );
};

export default TopBar;

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function HeroBannerSearch() {
  const router = useRouter();
  const [searchTerm, setSearchTerm] = useState("");

  function handleSearch() {
    if (!searchTerm) return;
    router.push(`/protected/search?query=${encodeURIComponent(searchTerm)}`);
  }

  return (
    <div
      className="
        relative 
        h-[300px] 
        w-full 
        bg-cover 
        bg-center
      "
      style={{
        backgroundImage: "url('/images/lotr-hero-banner.jpg')",
        backgroundPosition: "center 70%",
      }}
    >
      {/* overlay */}
      <div className="absolute inset-0 bg-gray-700/70" />

      <div className="relative z-10 mx-auto max-w-[950px] px-4 py-16">
        <h1 className="text-4xl font-bold text-white mb-2">Welcome.</h1>
        <p className="text-white mb-8">
          Millions of movies and TV shows to discover. Explore now.
        </p>

        {/* Search bar container */}
        <div className="flex items-center">
          <input
            style={{
              background: "linear-gradient(170deg, #333, #333 50%, #eee)",
              opacity: "80%",
            }}
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleSearch();
              }
            }}
            placeholder="Search for a movie or a tv show..."
            className="
              w-full 
              p-3 
              bg-gray-700 
              text-white 
              rounded-l-full 
              border 
              border-gray-600 
              focus:outline-none 
              focus:ring-0
            "
          />
          <button
            onClick={handleSearch}
            className="
              bg-gray-200 
              text-black 
              px-6 
              py-3 
              rounded-r-full 
              hover:bg-gray-600 
              hover:text-white 
              transition-colors 
              duration-300 
              ease-in-out
              bg-opacity-80
            "
          >
            Search
          </button>
        </div>
      </div>
    </div>
  );
}

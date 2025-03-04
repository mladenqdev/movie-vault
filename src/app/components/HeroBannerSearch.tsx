"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";

export default function HeroBannerSearch() {
  const router = useRouter();
  const [searchTerm, setSearchTerm] = useState("");
  const [loading, setLoading] = useState(true);
  const [heroData, setHeroData] = useState<{
    backdrop: string | null;
    tagline: string;
    overview: string;
  } | null>(null);

  // fetch random highlighted movie on mount
  useEffect(() => {
    const fetchHighlightedMovie = async () => {
      try {
        const res = await fetch("/api/tmdb/highlighted-movie");
        if (!res.ok) {
          console.error("Failed to fetch highlighted movie");
          return;
        }
        const data = await res.json();
        setHeroData(data);
      } catch (error) {
        console.error("Error fetching highlighted movie:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchHighlightedMovie();
  }, []);

  const backgroundUrl = heroData?.backdrop ? heroData.backdrop : "";

  const tagline =
    heroData?.tagline ||
    "Millions of movies and TV shows to discover. Explore now.";

  function handleSearch() {
    if (!searchTerm) return;
    router.push(`/protected/search?query=${encodeURIComponent(searchTerm)}`);
  }

  // skeleton
  if (loading) {
    return (
      <div className="relative h-[350px] sm-h-[400px  ] w-full bg-gray-800 animate-pulse">
        {/* Overlay to mimic the eventual opacity */}
        <div className="absolute inset-0 bg-gray-700/70"></div>
        {/* Skeleton content container */}
        <div className="relative z-10 mx-auto max-w-[950px] px-4 py-16">
          {/* Simulated Title */}
          <div className="h-10 w-2/3 bg-gray-600 mb-4 rounded"></div>
          {/* Simulated Overview/Subheading */}
          <div className="h-6 w-1/2 bg-gray-600 mb-8 rounded"></div>
          {/* Simulated Search Bar */}
          <div className="flex items-center">
            <div className="flex-1 h-12 bg-gray-600 rounded-l-full"></div>
            <div className="h-12 w-24 bg-gray-600 rounded-r-full ml-1"></div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="
        relative 
        h-[350px]
        sm:h-[400px] 
        w-full 
        bg-cover 
        bg-top
      "
      style={{
        backgroundImage: `url('${backgroundUrl}')`,
      }}
    >
      {/* overlay */}
      <div className="absolute inset-0 bg-gray-700/80" />

      <div className="relative z-10 mx-auto max-w-[957px] px-[10px] pt-12 pb-12">
        <h1 className="text-4xl font-bold text-white mb-2">Welcome.</h1>
        <p className="text-white mb-16">
          {" "}
          Millions of movies and TV shows to discover. Explore now.
        </p>

        {/* Search bar container */}
        <div className="flex items-center mb-4">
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
        {tagline && (
          <p className="text-white italic bold text-center">{tagline}</p>
        )}
      </div>
    </div>
  );
}

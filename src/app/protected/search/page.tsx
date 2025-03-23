// app/protected/search/page.tsx
"use client";

import { useSearchParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { MediaDetail } from "@/types/MediaDetail";

import SearchIcon from "@/app/components/icons/SearchIcon";
import MediaCardSkeleton from "@/app/components/skeletons/MediaCardSkeleton";
import MediaCard from "@/app/components/MediaCard";

const SearchResultsPage = () => {
  const searchParams = useSearchParams();
  const router = useRouter();

  const initialQuery = searchParams.get("query") || "";
  const [searchTerm, setSearchTerm] = useState(initialQuery);

  const [results, setResults] = useState<MediaDetail[]>([]);
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState<"movie" | "tv">("movie");

  useEffect(() => {
    if (!initialQuery) return;
    setLoading(true);

    const fetchData = async () => {
      try {
        const res = await fetch(
          `/api/tmdb/search?query=${encodeURIComponent(initialQuery)}`
        );
        const data = await res.json();
        setResults(data.results || []);
      } catch (error) {
        console.error("Search fetch error:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [initialQuery]);

  const filteredResults = results
    .filter((item) => item.media_type === filter)
    .sort((a, b) => {
      const countA = a.ratings ? a.ratings.length : 0;
      const countB = b.ratings ? b.ratings.length : 0;

      // primary sort: number of rating sources (descending)
      if (countB !== countA) {
        return countB - countA;
      }

      // tie-breaker: sort by TMDB vote_count if ratings are equal
      const voteCountA = a.vote_count || 0;
      const voteCountB = b.vote_count || 0;

      return voteCountB - voteCountA;
    });

  const handleSearch = () => {
    if (!searchTerm) return;
    router.push(`/protected/search?query=${encodeURIComponent(searchTerm)}`);
  };

  const renderCards = () => {
    if (loading) {
      return (
        <div className="flex flex-col space-y-4">
          {[...Array(5)].map((_, index) => (
            <MediaCardSkeleton key={index} />
          ))}
        </div>
      );
    }
    if (!loading && filteredResults.length === 0 && initialQuery) {
      return (
        <p
          className="mb-4"
          role="status"
          aria-label={`No ${
            filter === "movie" ? "movies" : "TV shows"
          } found for ${initialQuery}`}
        >
          No {filter === "movie" ? "movies" : "TV shows"} found for{" "}
          {initialQuery}.
        </p>
      );
    }

    return (
      <div
        className="flex flex-col space-y-4"
        role="feed"
        aria-label={`Search results for ${initialQuery}`}
      >
        {filteredResults.map((item) => (
          <MediaCard key={item.id} result={item} />
        ))}
      </div>
    );
  };

  return (
    <div
      style={{
        backgroundImage: "url('/images/search-cover.jpg')",
      }}
      className="
        min-h-[calc(100vh-71.5px)]
        text-white
        pb-8
        pt-0
        bg-cover
        bg-center
        relative
      "
    >
      {/* overlay */}
      <div className="absolute inset-0 bg-black opacity-80" />

      {/* main container */}
      <div className="z-[9] relative">
        {/* search bar */}
        <div
          style={{
            background: "linear-gradient(170deg, #333, #333 50%, #eee)",
            opacity: "70%",
          }}
          className="mb-4 sm:mb-6 w-full bg-gray-700"
          role="search"
          aria-label="Search movies and TV shows"
        >
          <div className="relative flex mx-auto max-w-[1044px] px-[10px]">
            <div
              className="absolute left-[18px] flex items-center h-full cursor-pointer"
              onClick={handleSearch}
            >
              <SearchIcon
                className="w-5 h-5 text-gray-400"
                aria-hidden="true"
              />
            </div>

            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleSearch();
              }}
              className="
                w-full
                p-3
                bg-transparent
                text-white
                focus:outline-none
                pl-[35px]
              "
              placeholder="Search for a movie or a TV show..."
              aria-label="Search input"
            />
          </div>
        </div>

        {/* desktop layout */}
        <div className="hidden sm:flex gap-6 items-start max-w-[1044px] mx-auto px-[10px]">
          {/* filter box */}
          <div
            className="w-[220px] p-4 rounded-lg shadow-md border border-gray-600 bg-[rgba(68,68,68,0.9)]"
            role="radiogroup"
            aria-label="Filter content type"
          >
            <button
              onClick={() => setFilter("movie")}
              className={`
                block w-full text-left px-4 py-2 rounded mb-2 border border-transparent
                ${filter === "movie" ? "bg-[#797979]" : "bg-[#333333]"}
                hover:border-white
              `}
              role="radio"
              aria-checked={filter === "movie"}
            >
              Movies
            </button>
            <button
              onClick={() => setFilter("tv")}
              className={`
                block w-full text-left px-4 py-2 rounded border border-transparent
                ${filter === "tv" ? "bg-[#797979]" : "bg-[#333333]"}
                hover:border-white
              `}
              role="radio"
              aria-checked={filter === "tv"}
            >
              TV Shows
            </button>
          </div>
          {/* cards */}
          <div className="flex-1">{renderCards()}</div>
        </div>

        {/* mobile layout */}
        <div className="sm:hidden max-w-[950px] mx-auto px-[10px]">
          <div
            className="flex gap-2 mb-4"
            role="radiogroup"
            aria-label="Filter content type"
          >
            <button
              onClick={() => setFilter("movie")}
              className={`
                flex-1 text-center px-4 py-2 rounded border border-transparent
                ${filter === "movie" ? "bg-[#797979]" : "bg-[#333333]"}
                hover:border-white
              `}
              role="radio"
              aria-checked={filter === "movie"}
            >
              Movies
            </button>
            <button
              onClick={() => setFilter("tv")}
              className={`
                flex-1 text-center px-4 py-2 rounded border border-transparent
                ${filter === "tv" ? "bg-[#797979]" : "bg-[#333333]"}
                hover:border-white
              `}
              role="radio"
              aria-checked={filter === "tv"}
            >
              TV Shows
            </button>
          </div>
          {renderCards()}
        </div>
      </div>
    </div>
  );
};

export default SearchResultsPage;

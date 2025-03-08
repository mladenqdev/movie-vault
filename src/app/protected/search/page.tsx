"use client";

import { useSearchParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Image from "next/image";
import { SearchResult } from "@/types/SearchResult";

import {
  parseRatings,
  isValidRating,
  formatRating,
} from "@/lib/helpers/ratings";
import SearchIcon from "@/app/components/icons/SearchIcon";
import Loader from "@/app/components/icons/Loader";

const SearchResultsPage = () => {
  const searchParams = useSearchParams();
  const router = useRouter();

  const initialQuery = searchParams.get("query") || "";
  const [searchTerm, setSearchTerm] = useState(initialQuery);

  const [results, setResults] = useState<SearchResult[]>([]);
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
        setResults(data.results);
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

  const renderCards = (isMobile: boolean = false) => {
    if (loading) {
      return <Loader />;
    }
    if (!loading && filteredResults.length === 0 && initialQuery) {
      return (
        <p className="mb-4">
          No {filter === "movie" ? "movies" : "TV shows"} found for{" "}
          {initialQuery}.
        </p>
      );
    }

    return (
      <div className="flex flex-col space-y-4">
        {filteredResults.map((item) => {
          const title =
            item.title || item.name || item.original_title || "Untitled";
          const releaseDate =
            item.release_date || item.first_air_date || item.year || "";
          const overview = item.plot || item.overview || "";
          const posterUrl = item.poster_path
            ? `https://image.tmdb.org/t/p/w500/${item.poster_path}`
            : "/images/no-poster.png";

          const { imdb, tmdb, metacritic, rottenTomatoes } = parseRatings(
            item.ratings
          );

          return (
            <div
              key={item.id}
              className={`
                relative
                flex
                items-start
                gap-2 sm:gap-4
                p-2 sm:p-4
                rounded-lg
                border border-gray-600
                bg-[rgba(68,68,68,0.9)]
                shadow-md
                pr-20 sm:pr-24
                overflow-hidden
                transition-transform
                duration-300
                hover:scale-[1.02]
                hover:shadow-xl
                cursor-pointer`}
              onClick={() =>
                router.push(`/protected/${item.media_type}/${item.id}`)
              }
            >
              {/* POSTER */}
              <div
                className={`relative ${
                  isMobile ? "w-[70px] h-[105px]" : "w-[80px] h-[120px]"
                } flex-shrink-0`}
              >
                <Image
                  src={posterUrl}
                  alt={title}
                  fill
                  className="object-cover rounded"
                />
              </div>

              {/* TEXT CONTENT */}
              <div className="flex-1">
                <h2
                  className={`${
                    isMobile ? "text-base" : "text-lg"
                  } font-bold mb-1 ellipsis-1`}
                >
                  {title}
                </h2>
                {releaseDate && (
                  <p
                    className={`${
                      isMobile ? "text-xs" : "text-sm"
                    } text-gray-300`}
                  >
                    {releaseDate}
                  </p>
                )}
                <p
                  className={`mt-2 ellipsis-3 ${
                    isMobile ? "text-xs" : "text-sm"
                  } text-gray-200`}
                >
                  {overview}
                </p>
              </div>

              {/* RATINGS */}
              {(imdb || tmdb || metacritic || rottenTomatoes) && (
                <div
                  className={`absolute ${
                    isMobile ? "top-[2.5px] right-[3px]" : "top-2 right-2"
                  } flex flex-col items-end space-y-1`}
                >
                  {imdb && (
                    <div
                      className={`flex justify-between space-x-1 bg-black/80 rounded px-[4px] py-[1px] sm:px-1 sm:py-1 ${
                        isMobile ? "min-w-[70px]" : "min-w-[80px]"
                      }`}
                    >
                      <Image
                        src="/images/imdb-logo.png"
                        alt="IMDb"
                        width={isMobile ? 15 : 20}
                        height={isMobile ? 15 : 20}
                        className="object-contain"
                      />
                      <span className="text-sm text-white">
                        {formatRating(imdb)}
                      </span>
                    </div>
                  )}
                  {metacritic && (
                    <div
                      className={`flex justify-between space-x-1 bg-black/80 rounded px-[4px] py-[1px] sm:px-1 sm:py-1 ${
                        isMobile ? "min-w-[70px]" : "min-w-[80px]"
                      }`}
                    >
                      <Image
                        src="/images/metacritic-logo.png"
                        alt="Metacritic"
                        width={isMobile ? 15 : 20}
                        height={isMobile ? 15 : 20}
                        className="object-contain"
                      />
                      <span className="text-sm text-white">{metacritic}</span>
                    </div>
                  )}
                  {tmdb && isValidRating(tmdb) && (
                    <div
                      className={`flex justify-between space-x-1 bg-black/80 rounded px-[4px] py-[1px] sm:px-1 sm:py-1 ${
                        isMobile ? "min-w-[70px]" : "min-w-[80px]"
                      }`}
                    >
                      <Image
                        src="/images/tmdb-logo.png"
                        alt="TMDB"
                        width={isMobile ? 15 : 20}
                        height={isMobile ? 15 : 20}
                        className="object-contain"
                      />
                      <span className="text-sm text-white">
                        {formatRating(tmdb)}
                      </span>
                    </div>
                  )}
                  {rottenTomatoes && (
                    <div
                      className={`flex justify-between space-x-1 bg-black/80 rounded px-[4px] py-[1px] sm:px-1 sm:py-1 ${
                        isMobile ? "min-w-[70px]" : "min-w-[80px]"
                      }`}
                    >
                      <Image
                        src="/images/rotten-logo.png"
                        alt="Rotten Tomatoes"
                        width={isMobile ? 15 : 20}
                        height={isMobile ? 15 : 20}
                        className="object-contain"
                      />
                      <span className="text-[14px] sm:text-sm text-white">
                        {rottenTomatoes}
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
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
      {/* OVERLAY */}
      <div className="absolute inset-0 bg-black opacity-80" />

      {/* MAIN CONTAINER */}
      <div className="z-[9] relative">
        {/* SEARCH BAR */}
        <div
          style={{
            background: "linear-gradient(170deg, #333, #333 50%, #eee)",
            opacity: "70%",
          }}
          className="mb-4 sm:mb-6 w-full bg-gray-700"
        >
          <div className="relative flex mx-auto max-w-[970px] px-[10px]">
            <div
              className="absolute left-[18px] flex items-center h-full cursor-pointer"
              onClick={handleSearch}
            >
              <SearchIcon className="w-5 h-5 text-gray-400" />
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
            />
          </div>
        </div>

        {/* DESKTOP LAYOUT */}
        <div className="hidden sm:flex gap-6 items-start max-w-[950px] mx-auto px-[10px]">
          {/* FILTER BOX */}
          <div className="w-[220px] p-4 rounded-lg shadow-md border border-gray-600 bg-[rgba(68,68,68,0.9)]">
            <button
              onClick={() => setFilter("movie")}
              className={`
                block w-full text-left px-4 py-2 rounded mb-2 border border-transparent
                ${filter === "movie" ? "bg-[#797979]" : "bg-[#333333]"}
                hover:border-white
              `}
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
            >
              TV Shows
            </button>
          </div>
          {/* CARDS */}
          <div className="flex-1">{renderCards()}</div>
        </div>

        {/* MOBILE LAYOUT */}
        <div className="sm:hidden max-w-[950px] mx-auto px-[10px]">
          <div className="flex gap-2 mb-4">
            <button
              onClick={() => setFilter("movie")}
              className={`
                flex-1 text-center px-4 py-2 rounded border border-transparent
                ${filter === "movie" ? "bg-[#797979]" : "bg-[#333333]"}
                hover:border-white
              `}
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
            >
              TV Shows
            </button>
          </div>
          {renderCards(true)}
        </div>
      </div>
    </div>
  );
};

export default SearchResultsPage;

"use client";

import { useSearchParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Image from "next/image";
import { SearchResult } from "@/types/SearchResult";

import { parseRatings, isValidRating } from "@/lib/helpers/ratings";

export default function SearchResultsPage() {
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

    async function fetchData() {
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
    }

    fetchData();
  }, [initialQuery]);

  const filteredResults = results.filter((item) => item.media_type === filter);

  function handleSearch() {
    if (!searchTerm) return;
    router.push(`/protected/search?query=${encodeURIComponent(searchTerm)}`);
  }

  return (
    <div
      style={{
        background: "linear-gradient(180deg, #333 0%, #333 50%, #eee 100%)",
      }}
      className="min-h-[calc(100vh-71.5px)] text-white py-8 px-4"
    >
      <div className="mx-auto max-w-[950px]">
        {/* SEARCH BAR */}
        <div className="mb-6">
          <div className="flex">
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
                bg-gray-700 
                text-white 
                rounded-l-full 
                focus:outline-none 
                border 
                border-gray-600
              "
              placeholder="Search for a movie or a TV show..."
            />
            <button
              onClick={handleSearch}
              className="
                bg-gray-300 
                text-black 
                px-6 
                py-3 
                rounded-r-full 
                hover:bg-gray-600 
                hover:text-white 
                transition-colors 
                duration-300 
                ease-in-out
              "
            >
              Search
            </button>
          </div>
        </div>

        {/* MAIN CONTENT: LEFT FILTERS, RIGHT RESULTS */}
        <div className="flex gap-6 items-start">
          {/* LEFT FILTER BOX */}
          <div className="w-[220px] bg-gray-900 p-4 rounded shadow hidden sm:block">
            <button
              onClick={() => setFilter("movie")}
              className={`block w-full text-left px-4 py-2 rounded mb-2 ${
                filter === "movie" ? "bg-gray-600" : "bg-gray-800"
              } hover:bg-gray-700`}
            >
              Movies
            </button>
            <button
              onClick={() => setFilter("tv")}
              className={`block w-full text-left px-4 py-2 rounded ${
                filter === "tv" ? "bg-gray-600" : "bg-gray-800"
              } hover:bg-gray-700`}
            >
              TV Shows
            </button>
          </div>

          {/* RIGHT RESULTS COLUMN */}
          <div className="flex-1">
            {/* LOADING / NO RESULTS / RESULTS */}
            {loading && <p className="mb-4">Loading...</p>}
            {!loading && filteredResults.length === 0 && initialQuery && (
              <p className="mb-4">
                No {filter === "movie" ? "movies" : "TV shows"} found for{" "}
                {initialQuery}.
              </p>
            )}

            {/* RESULTS / CARDS */}
            <div className="flex flex-col space-y-4">
              {filteredResults.map((item) => {
                const title =
                  item.title || item.name || item.original_title || "Untitled";
                const releaseDate =
                  item.release_date || item.first_air_date || item.year || "";
                const overview = item.plot || item.plot || "";
                const posterUrl = item.poster_path
                  ? `https://image.tmdb.org/t/p/w500/${item.poster_path}`
                  : "/images/no-poster.png"; // fallback if needed

                // convert the ratings array into a simpler object
                const { imdb, tmdb, metacritic, rottenTomatoes } = parseRatings(
                  item.ratings
                );

                return (
                  <div
                    key={item.id}
                    className="relative flex items-start gap-4 bg-gray-900 p-4 rounded shadow pr-24"
                  >
                    {/* POSTER */}
                    <div className="relative w-[80px] h-[120px] flex-shrink-0">
                      <Image
                        src={posterUrl}
                        alt={title}
                        fill
                        className="object-cover rounded"
                      />
                    </div>

                    {/* TEXT CONTENT */}
                    <div className="flex-1">
                      <h2 className="text-lg font-bold mb-1">{title}</h2>
                      {releaseDate && (
                        <p className="text-sm text-gray-400">{releaseDate}</p>
                      )}
                      <p className="text-sm text-gray-200 mt-2">{overview}</p>
                    </div>

                    {/* RATINGS */}
                    {(imdb || tmdb || metacritic || rottenTomatoes) && (
                      <div className="absolute top-2 right-2 flex flex-col items-end space-y-1">
                        {/* IMDb */}
                        {imdb && (
                          <div className="flex justify-between space-x-1 bg-black/80 rounded px-1 py-1, min-w-[80px]">
                            <Image
                              src="/images/imdb-logo.png"
                              alt="IMDb"
                              width={20}
                              height={20}
                              className="object-contain"
                            />
                            <span className="text-sm text-white">{imdb}</span>
                          </div>
                        )}
                        {/* Metacritic */}
                        {metacritic && (
                          <div className="flex justify-between space-x-1 bg-black/80 rounded px-1 py-1, min-w-[80px]">
                            <Image
                              src="/images/metacritic-logo.png"
                              alt="Metacritic"
                              width={20}
                              height={20}
                              className="object-contain"
                            />
                            <span className="text-sm text-white">
                              {metacritic}
                            </span>
                          </div>
                        )}
                        {/* TMDB */}
                        {tmdb && isValidRating(tmdb) && (
                          <div className="flex justify-between space-x-1 bg-black/80 rounded px-1 py-1, min-w-[80px]">
                            <Image
                              src="/images/tmdb-logo.png"
                              alt="TMDB"
                              width={20}
                              height={20}
                              className="object-contain"
                            />
                            <span className="text-sm text-white">{tmdb}</span>
                          </div>
                        )}
                        {/* Rotten Tomatoes */}
                        {rottenTomatoes && (
                          <div className="flex justify-between space-x-1 bg-black/80 rounded px-1 py-1, min-w-[80px]">
                            <Image
                              src="/images/rotten-logo.png"
                              alt="Rotten Tomatoes"
                              width={20}
                              height={20}
                              className="object-contain"
                            />
                            <span className="text-sm text-white">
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
          </div>
        </div>
      </div>
    </div>
  );
}

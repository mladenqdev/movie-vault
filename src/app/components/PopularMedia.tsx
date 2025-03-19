import { useState, useEffect } from "react";
import { SearchResult } from "@/types/SearchResult";
import MediaCard from "@/app/components/MediaCard";
import Loader from "@/app/components/icons/Loader";

type MediaType = "movie" | "tv";
type ContentType = "top-rated" | "trending";

// Create a type for our cached results
type CachedResults = {
  [K in MediaType]: {
    [C in ContentType]: SearchResult[];
  };
};

export default function PopularMedia() {
  const [mediaType, setMediaType] = useState<MediaType>("movie");
  const [contentType, setContentType] = useState<ContentType>("top-rated");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Initialize cache with empty arrays for all combinations
  const [cachedResults, setCachedResults] = useState<CachedResults>({
    movie: {
      "top-rated": [],
      trending: [],
    },
    tv: {
      "top-rated": [],
      trending: [],
    },
  });

  useEffect(() => {
    // Check if we already have data for this combination
    if (cachedResults[mediaType][contentType].length > 0) {
      return; // Use cached data
    }

    const fetchData = async () => {
      setLoading(true);
      setError(null);
      try {
        const endpoint = `/api/tmdb/${contentType}?mediaType=${mediaType}`;
        console.log("PopularMedia: Fetching from endpoint:", endpoint);

        const res = await fetch(endpoint);
        const data = await res.json();

        if (!res.ok) {
          console.error("PopularMedia: API error response:", data);
          throw new Error(data.error || "Failed to fetch data");
        }

        console.log("PopularMedia: Received data:", data);

        if (!data.results || !Array.isArray(data.results)) {
          console.error("PopularMedia: Invalid data format:", data);
          throw new Error("Invalid data format received");
        }

        // Update cache with new results
        setCachedResults((prev) => ({
          ...prev,
          [mediaType]: {
            ...prev[mediaType],
            [contentType]: data.results,
          },
        }));
      } catch (err) {
        console.error("PopularMedia: Fetch error:", err);
        setError(err instanceof Error ? err.message : "Failed to load content");
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [mediaType, contentType, cachedResults]);

  // Get current results from cache
  const currentResults = cachedResults[mediaType][contentType];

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
      <div className="absolute inset-0 bg-black opacity-70" />

      {/* MAIN CONTAINER */}
      <div className="z-[9] relative">
        <div className="max-w-[970px] mx-auto px-[10px] py-4">
          {/* Media Type Tabs */}
          <div className="flex w-full border-b border-gray-700 mb-4">
            <button
              className={`flex-1 px-4 py-1.5 text-base font-medium ${
                mediaType === "movie"
                  ? "text-white border-b-2 border-white"
                  : "text-gray-400 hover:text-white"
              }`}
              onClick={() => setMediaType("movie")}
            >
              Movies
            </button>
            <button
              className={`flex-1 px-4 py-1.5 text-base font-medium ${
                mediaType === "tv"
                  ? "text-white border-b-2 border-white"
                  : "text-gray-400 hover:text-white"
              }`}
              onClick={() => setMediaType("tv")}
            >
              TV Shows
            </button>
          </div>

          {/* Content Type Tabs */}
          <div className="flex w-full border-b border-gray-700 mb-4">
            <button
              className={`flex-1 px-4 py-1.5 text-base font-medium ${
                contentType === "top-rated"
                  ? "text-white border-b-2 border-white"
                  : "text-gray-400 hover:text-white"
              }`}
              onClick={() => setContentType("top-rated")}
            >
              Top Rated
            </button>
            <button
              className={`flex-1 px-4 py-1.5 text-base font-medium ${
                contentType === "trending"
                  ? "text-white border-b-2 border-white"
                  : "text-gray-400 hover:text-white"
              }`}
              onClick={() => setContentType("trending")}
            >
              Trending
            </button>
          </div>

          {/* Results Grid */}
          {loading ? (
            <div className="flex justify-center items-center min-h-[200px]">
              <Loader />
            </div>
          ) : error ? (
            <div className="text-red-500 text-center">{error}</div>
          ) : currentResults.length === 0 ? (
            <div className="text-white text-center">No results found</div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {currentResults.map((result) => (
                <MediaCard key={result.id} result={result} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

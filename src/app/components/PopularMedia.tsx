import { useState, useEffect } from "react";
import { MediaDetail } from "@/types/MediaDetail";
import MediaCard from "@/app/components/MediaCard";
import MediaCardSkeleton from "@/app/components/skeletons/MediaCardSkeleton";

type MediaType = "movie" | "tv";
type ContentType = "top-rated" | "trending";

// create a type for our cached results
type CachedResults = {
  [K in MediaType]: {
    [C in ContentType]: MediaDetail[];
  };
};

export default function PopularMedia() {
  const [mediaType, setMediaType] = useState<MediaType>("movie");
  const [contentType, setContentType] = useState<ContentType>("top-rated");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // initialize cache with empty arrays for all combinations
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
    // check if we already have data for this combination
    if (cachedResults[mediaType][contentType].length > 0) {
      return; // use cached data
    }

    const fetchData = async () => {
      setLoading(true);
      setError(null);
      try {
        const endpoint = `/api/tmdb/${contentType}?mediaType=${mediaType}`;

        const res = await fetch(endpoint);
        const data = await res.json();

        if (!res.ok) {
          console.error("PopularMedia: API error response:", data);
          throw new Error(data.error || "Failed to fetch data");
        }

        if (!data.results || !Array.isArray(data.results)) {
          console.error("PopularMedia: Invalid data format:", data);
          throw new Error("Invalid data format received");
        }

        // update cache with new results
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

  // get current results from cache
  const currentResults = cachedResults[mediaType][contentType];

  return (
    <div
      style={{
        backgroundImage: "url('/images/search-cover.jpg')",
        backgroundPosition: "center -350px",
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

      <div className="absolute inset-0 bg-black opacity-70" />
      <div className="relative z-10">
        <div className="max-w-[1044px] mx-auto px-[10px] py-4">
          {/* media type tabs */}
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

          {/* content type tabs */}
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

          {/* results grid */}
          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {[...Array(4)].map((_, index) => (
                <MediaCardSkeleton key={index} />
              ))}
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

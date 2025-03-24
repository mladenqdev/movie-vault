// src/app/protected/[media]/[id]/DetailsPage.tsx
"use client";

// core
import { useEffect, useState, useCallback } from "react";
import { useParams } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { useNotification } from "@/contexts/NotificationContext";

// types
import { MediaDetail } from "@/types/MediaDetail";
import { TMDBReview } from "@/types/TMDBReview";

// utility
import {
  parseRatings,
  isValidRating,
  formatRating,
} from "@/lib/helpers/ratings";
import { formatRuntime } from "@/lib/helpers/formatting";

// icons and components
import Loader from "@/app/components/icons/Loader";
import PlayIcon from "@/app/components/icons/PlayIcon";

import MediaDetailsSkeleton from "@/app/components/skeletons/MediaDetailsSkeleton";
import ReviewModal from "@/app/components/ReviewModal";
import AddToWatchlistModal from "@/app/components/AddToWatchlistModal";
import MediaRating from "@/app/components/MediaRating";
import VideoPlayerModal from "@/app/components/VideoPlayerModal";
import ReadOnlyReviewModal from "@/app/components/ReadOnlyReviewModal";
import ExternalReviews from "@/app/components/ExternalReviews";
import RecommendedWatch from "@/app/components/RecommendedWatch";

const DetailsPage = () => {
  const { media, id } = useParams() as { media: string; id: string };
  const { showNotification } = useNotification();
  const [data, setData] = useState<MediaDetail | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // user media rating states
  const [userMediaRating, setUserMediaRating] = useState<number>(0);
  const [mediaRatingLoading, setMediaRatingLoading] = useState<boolean>(true);

  // avg media rating states
  const [avgRating, setAvgRating] = useState<number>(0);
  const [avgRatingLoading, setAvgRatingLoading] = useState<boolean>(true);

  // trailer modal states
  const [showTrailer, setShowTrailer] = useState(false);
  const [trailerKey, setTrailerKey] = useState<string | undefined>(undefined);
  const [showVideoPlayer, setShowVideoPlayer] = useState(false);

  // add to watchlist modal
  const [showAddModal, setShowAddModal] = useState(false);

  // reviews
  const [showReview, setShowReview] = useState(false);
  const [reviewLoading, setReviewLoading] = useState(false);
  const [userReview, setUserReview] = useState<{
    title: string;
    content: string;
  } | null>(null);

  // external review modal state
  const [selectedExternalReview, setSelectedExternalReview] =
    useState<TMDBReview | null>(null);

  // media (movie or tv show) general data
  useEffect(() => {
    const fetchData = async () => {
      try {
        const res = await fetch(`/api/media/${media}/${id}`);
        if (!res.ok) {
          throw new Error("Failed to fetch detail data");
        }
        const json = await res.json();
        setData(json);
      } catch (err: unknown) {
        let message = "An unknown error occurred";
        if (err instanceof Error) {
          message = err.message;
        }
        setError(message);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [media, id]);

  // user's media rating
  useEffect(() => {
    async function fetchUserRating() {
      const res = await fetch(`/api/ratings?mediaType=${media}&tmdbId=${id}`);
      const data = await res.json();

      if (data.userRating?.rating) {
        setUserMediaRating(data.userRating.rating);
      }
      setMediaRatingLoading(false);
    }
    fetchUserRating();
  }, [media, id, avgRating]);

  // fetch average media rating
  const fetchAvgRating = useCallback(async () => {
    setAvgRatingLoading(true);
    try {
      const res = await fetch(
        `/api/ratings/average?mediaType=${media}&tmdbId=${id}`
      );
      if (!res.ok) {
        throw new Error("Failed to fetch average rating");
      }
      const data = await res.json();
      setAvgRating(data.average || 0);
    } catch (error) {
      console.error("Error fetching average rating:", error);
    } finally {
      setAvgRatingLoading(false);
    }
  }, [media, id]);

  useEffect(() => {
    fetchAvgRating();
  }, [media, id, fetchAvgRating]);

  // fetch user review
  const fetchUserReview = useCallback(async () => {
    try {
      setReviewLoading(true);
      const res = await fetch(
        `/api/reviews?mediaType=${media}&tmdbId=${id}&user=true`
      );
      if (res.ok) {
        const review = await res.json();
        if (review) {
          setUserReview({ title: review.title, content: review.content });
        } else {
          setUserReview(null);
        }
      } else {
        console.error("Failed to fetch user review");
      }
    } catch (err) {
      console.error("Error fetching review:", err);
    } finally {
      setReviewLoading(false);
    }
  }, [media, id]);

  useEffect(() => {
    fetchUserReview();
  }, [media, id, fetchUserReview]);

  const handleReviewSave = async (reviewData: {
    title: string;
    content: string;
  }) => {
    try {
      const res = await fetch(`/api/reviews`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mediaType: media,
          tmdbId: id,
          title: reviewData.title,
          content: reviewData.content,
        }),
      });

      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.error || "Failed to save review");
      }

      await fetchUserReview();
      setShowReview(false);
      showNotification({
        message: "Your review has been saved!",
        type: "success",
      });
    } catch (error) {
      console.error("Error saving review:", error);
      showNotification({
        message:
          error instanceof Error ? error.message : "Failed to save review",
        type: "error",
      });
    }
  };

  // trailer yt key
  useEffect(() => {
    if (!data) return;

    // first, check if TMDB provided a trailer
    const officialTrailer = data.videos?.results?.find(
      (vid) => vid.site === "YouTube" && vid.type === "Trailer"
    );
    if (officialTrailer && officialTrailer.key) {
      setTrailerKey(officialTrailer.key);
    } else {
      // if no official trailer exists, fallback to searching YouTube via API route
      const queryTitle =
        data.original_title || data.original_name || data.title || data.name;
      const queryMedia = media === "movie" ? "movie" : "tv show";

      const fallbackQuery = `${queryTitle} ${queryMedia} trailer`;
      fetch(`/api/youtube/search?query=${encodeURIComponent(fallbackQuery)}`)
        .then((res) => res.json())
        .then((json) => {
          if (json.videoId) {
            setTrailerKey(json.videoId);
          }
        })
        .catch((err) => console.error("YouTube search error:", err));
    }
  }, [data, media]);

  if (loading) return <MediaDetailsSkeleton />;
  if (error || !data) return <p>Error: {error || "Data not found"}</p>;

  const { imdb, tmdb, metacritic, rottenTomatoes } = parseRatings(data.ratings);

  // basic fields
  const displayTitle =
    data.title || data.name || data.original_title || "Untitled";
  const releaseYear = data.release_date
    ? data.release_date.slice(0, 4)
    : data.year;
  const rated = data.rated;
  const released = data.released;
  const genres = data.genres;
  const countries = data.countries;
  const runtime = formatRuntime(data.runtime);
  const posterUrl = data.poster_path
    ? `https://image.tmdb.org/t/p/w500/${data.poster_path}`
    : "/images/no-poster.png";
  const backdropUrl = data.backdrop_path
    ? `https://image.tmdb.org/t/p/original/${data.backdrop_path}`
    : "/images/no-backdrop.webp";

  return (
    <div className="min-h-[calc(100vh-71.5px)] bg-gray-900 text-white">
      {/* hero banner */}
      <div
        className="relative bg-cover bg-center"
        style={{ backgroundImage: `url('${backdropUrl}')` }}
      >
        <div className="absolute inset-0 bg-black opacity-80"></div>
        <div className="relative z-10 max-w-[1044px] mx-auto px-[10px] py-6 sm:py-8 flex flex-col sm:flex-row gap-4">
          {/* poster */}
          <div className="flex-shrink-0 hidden justify-center sm:flex">
            <Image
              src={posterUrl}
              alt={displayTitle}
              width={300}
              height={450}
              className="rounded object-cover"
            />
          </div>

          {/* details */}
          <div className="flex-1 flex flex-col min-h-[450px]">
            {/* top content wrapper */}
            <div className="flex-1">
              <h1 className="text-3xl font-bold text-center sm:text-left">
                {displayTitle}
                {releaseYear ? ` (${releaseYear})` : ""}
              </h1>
              <div className="flex flex-wrap justify-center sm:justify-start items-center gap-2 sm:gap-0 sm:space-x-2 text-sm text-gray-300 mt-2">
                {rated && rated !== "N/A" && (
                  <span className="inline-block bg-white text-black px-2 py-0.5 rounded text-sm font-semibold">
                    {rated}
                  </span>
                )}

                {released && <span>{released}</span>}

                {released && (genres || runtime) && (
                  <span className="hidden sm:inline text-gray-200">•</span>
                )}

                {countries && <span>{countries}</span>}

                {countries && (
                  <span className="hidden sm:inline text-gray-200">•</span>
                )}

                {genres && <span>{genres}</span>}

                {genres && runtime && (
                  <span className="hidden sm:inline text-gray-200">•</span>
                )}

                {runtime && <span>{runtime}</span>}
              </div>

              <p className="mt-4 text-center sm:text-left">
                {data.overview || data.plot}
              </p>

              {/* ratings badges */}
              <div className="mt-4 flex flex-wrap justify-center sm:justify-start gap-2 sm:gap-0 sm:space-x-2">
                {/* IMDb */}
                {imdb && data.external_ids?.imdb_id && (
                  <a
                    href={`https://www.imdb.com/title/${data.external_ids.imdb_id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <div className="flex justify-between space-x-1 bg-black/80 rounded px-[4px] py-[1px] sm:px-1 sm:py-1 min-w-[70px] sm:min-w-[80px]">
                      <Image
                        src="/images/imdb-logo.png"
                        alt="IMDb"
                        width={20}
                        height={20}
                        className="object-contain"
                      />
                      <span className="text-sm text-white">
                        {formatRating(imdb)}
                      </span>
                    </div>
                  </a>
                )}
                {/* Metacritic */}
                {metacritic && (
                  <div className="flex justify-between space-x-1 bg-black/80 rounded px-[4px] py-[1px] sm:px-1 sm:py-1 min-w-[70px] sm:min-w-[80px]">
                    <Image
                      src="/images/metacritic-logo.png"
                      alt="Metacritic"
                      width={20}
                      height={20}
                      className="object-contain"
                    />
                    <span className="text-sm text-white">{metacritic}</span>
                  </div>
                )}
                {/* TMDB */}
                {tmdb && isValidRating(tmdb) && (
                  <div className="flex justify-between space-x-1 bg-black/80 rounded px-[4px] py-[1px] sm:px-1 sm:py-1 min-w-[70px] sm:min-w-[80px]">
                    <Image
                      src="/images/tmdb-logo.png"
                      alt="TMDB"
                      width={20}
                      height={20}
                      className="object-contain"
                    />
                    <span className="text-sm text-white">
                      {formatRating(tmdb)}
                    </span>
                  </div>
                )}
                {/* Rotten Tomatoes */}
                {rottenTomatoes && (
                  <div className="flex justify-between space-x-1 bg-black/80 rounded px-[4px] py-[1px] sm:px-1 sm:py-1 min-w-[70px] sm:min-w-[80px]">
                    <Image
                      src="/images/rotten-logo.png"
                      alt="Rotten Tomatoes"
                      width={20}
                      height={20}
                      className="object-contain"
                    />
                    <span className="text-sm text-white">{rottenTomatoes}</span>
                  </div>
                )}
              </div>

              {/* first row buttons (watch now, trailer and ratings) */}
              <div className="mt-4 flex flex-col sm:flex-row items-center gap-3 sm:gap-0 sm:space-x-3 min-h-[50px]">
                <div className="flex gap-2">
                  {data.external_ids?.imdb_id && (
                    <button
                      onClick={() => setShowVideoPlayer(true)}
                      className="bg-gray-200 text-black rounded-full px-3 py-1.5 hover:bg-[#444] hover:text-white transition-colors duration-300 ease-in-out flex items-center gap-1"
                    >
                      <PlayIcon className="w-5 h-5" />
                      Watch Now
                    </button>
                  )}

                  {trailerKey && (
                    <button
                      onClick={() => setShowTrailer(true)}
                      className="bg-gray-200 text-black rounded-full px-3 py-1.5 hover:bg-[#444] hover:text-white transition-colors duration-300 ease-in-out flex items-center gap-1"
                    >
                      <PlayIcon className="w-5 h-5" />
                      Trailer
                    </button>
                  )}

                  {data.homepage && (
                    <a
                      href={data.homepage}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="bg-gray-200 text-black rounded-full px-3 py-1.5 hover:bg-[#444] hover:text-white transition-colors duration-300 ease-in-out inline-flex items-center justify-center"
                    >
                      Website
                    </a>
                  )}
                </div>

                {/* ratings */}
                <div className="flex gap-2">
                  {mediaRatingLoading ? (
                    <Loader />
                  ) : (
                    <MediaRating
                      mediaType={media}
                      tmdbId={id}
                      initialRating={userMediaRating}
                      callbackFunc={fetchAvgRating}
                    />
                  )}

                  {avgRatingLoading ? (
                    <Loader />
                  ) : (
                    avgRating > 0 && (
                      <MediaRating
                        mediaType={media}
                        tmdbId={id}
                        initialRating={avgRating}
                        isAvgRating={true}
                      />
                    )
                  )}
                </div>
              </div>

              {/* second row buttons (reviews, watchlists and discussion board) */}
              <div className="mt-4 flex flex-col sm:flex-row items-center gap-3 sm:gap-0 sm:space-x-3 mb-4">
                {reviewLoading ? (
                  <Loader />
                ) : (
                  <button
                    onClick={() => setShowReview(true)}
                    className="w-full sm:w-auto flex items-center h-[34px] justify-center space-x-1 px-4 py-0.5 text-white border border-transparent transition-colors duration-300 hover:border-white rounded"
                  >
                    {!userReview && (
                      <span className="text-xl relative bottom-[1.5px]">+</span>
                    )}
                    <span>{userReview ? "Edit" : "Add"} Review</span>
                  </button>
                )}
                <Link
                  href={`/protected/${media}/${id}/reviews`}
                  className="w-full sm:w-auto flex items-center h-[34px] justify-center space-x-1 px-4 py-0.5 text-white border border-transparent transition-colors duration-300 hover:border-white rounded"
                >
                  All Reviews
                </Link>

                <button
                  onClick={() => setShowAddModal(true)}
                  className="w-full sm:w-auto flex items-center h-[34px] justify-center space-x-1 px-4 py-0.5 text-white border border-transparent transition-colors duration-300 hover:border-white rounded"
                >
                  <span>Add to Watchlist</span>
                </button>

                <Link
                  href={`/protected/${media}/${id}/discussion`}
                  className="w-full sm:w-auto flex items-center h-[34px] justify-center space-x-1 px-4 py-1 text-white border border-transparent transition-colors duration-300 hover:border-white rounded"
                >
                  Discussion Board
                </Link>
              </div>
            </div>

            {/* credits */}
            <div className="mt-auto grid grid-cols-1 sm:grid-cols-12 gap-4 border-t border-gray-700 pt-4 text-center sm:text-left">
              {/* director/creator */}
              <div className="sm:col-span-3">
                <h3 className="text-sm text-gray-400">
                  {media === "movie" ? "Director" : "Creator"}
                </h3>
                <p className="text-base font-semibold">
                  {media === "movie"
                    ? data.director || "Unknown"
                    : data.created_by
                    ? data.created_by.map((creator) => creator.name).join(", ")
                    : "Unknown"}
                </p>
              </div>

              {/* writer */}
              <div className="sm:col-span-3">
                <h3 className="text-sm text-gray-400">Writer</h3>
                <p className="text-base font-semibold">
                  {data.writer || "Unknown"}
                </p>
              </div>

              {/* cast */}
              <div className="sm:col-span-6">
                <h3 className="text-sm text-gray-400">Cast</h3>
                <p className="text-base font-semibold">
                  {data.cast || "Unknown"}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div
        style={{
          backgroundImage: "url('/images/search-cover.jpg')",
          backgroundPosition: "center -250px",
        }}
        className="
        bg-cover
        bg-center
        relative
         min-h-[calc(100vh-600px)]
      "
      >
        {/* overlay */}
        <div className="absolute inset-0 bg-black opacity-70" />
        {/* reviews and recommendations */}
        <div className="max-w-[1044px] mx-auto px-[10px] py-6 relative z-10">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <ExternalReviews
              media={media}
              id={id}
              onReviewClick={setSelectedExternalReview}
            />
            <RecommendedWatch media={media} id={id} />
          </div>
        </div>
      </div>

      {/* trailer modal */}
      {showTrailer && trailerKey && (
        <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4">
          <div className="relative w-[100%] sm:w-[80%] aspect-video bg-black">
            <button
              onClick={() => setShowTrailer(false)}
              className="absolute top-2 right-2 text-white text-2xl font-bold"
              aria-label="Close trailer"
            >
              &times;
            </button>

            <iframe
              className="w-full h-full"
              src={`https://www.youtube.com/embed/${trailerKey}?autoplay=1
                            &modestbranding=1
                            &rel=0
                            &iv_load_policy=3
                            &showinfo=0
                    `}
              title="YouTube trailer"
              allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          </div>
        </div>
      )}

      {/* review modal */}
      {showReview && (
        <ReviewModal
          mediaTitle={displayTitle}
          releaseYear={releaseYear}
          mediaType={media}
          tmdbId={id}
          onClose={() => setShowReview(false)}
          onSave={handleReviewSave}
          initialReview={userReview ?? undefined}
          initialRating={userMediaRating}
          callbackFunc={fetchAvgRating}
        />
      )}

      {/* add to watchlist modal */}
      {showAddModal && (
        <AddToWatchlistModal
          isOpen={showAddModal}
          mediaType={media}
          onClose={() => setShowAddModal(false)}
          tmdbId={id}
          title={displayTitle}
          posterPath={posterUrl}
          overview={data.overview || ""}
          released={releaseYear}
          ratings={data.ratings}
        />
      )}

      {/* video player modal */}
      {data.external_ids?.imdb_id && (
        <VideoPlayerModal
          isOpen={showVideoPlayer}
          onClose={() => setShowVideoPlayer(false)}
          mediaType={media}
          imdbId={data.external_ids.imdb_id}
        />
      )}

      {/* read-only external review modal */}
      {selectedExternalReview && (
        <ReadOnlyReviewModal
          externalReview={selectedExternalReview}
          onClose={() => setSelectedExternalReview(null)}
        />
      )}
    </div>
  );
};

export default DetailsPage;

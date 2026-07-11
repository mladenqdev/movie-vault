"use client";

import React from "react";
import Image from "next/image";

import Link from "next/link";

import { MediaDetail } from "@/types/MediaDetail";
import {
  parseRatings,
  isValidRating,
  formatRating,
} from "@/lib/helpers/ratings";

import Loader from "./icons/Loader";

export interface MediaCardProps {
  result: {
    id: string | number;
    tmdbId: string | number;
    media_type?: string;
    title?: string;
    name?: string;
    original_title?: string;
    poster_path?: string;
    release_date?: string;
    first_air_date?: string;
    year?: string;
    released?: string;
    overview?: string;
    plot?: string;
    ratings?: Array<{
      Source: string;
      Value: string;
    }>;
  };
  showDeleteButton?: boolean;
  onDelete?: (item: MediaDetail) => void;
  isOwner?: boolean;
  searchResultId?: string | null;
}

const MediaCard: React.FC<MediaCardProps> = ({
  result,
  showDeleteButton = false,
  onDelete,
  isOwner,
  searchResultId,
}) => {
  // Use whichever field is available for media type.
  const mediaType = result.media_type || "movie";

  // Determine title and release date
  const title =
    result.title || result.name || result.original_title || "Untitled";
  const releaseDate =
    result.release_date ||
    result.first_air_date ||
    result.year ||
    result.released ||
    "";
  const overview = result.plot || result.overview || "";
  const posterUrl = result.poster_path
    ? `https://image.tmdb.org/t/p/w500/${result.poster_path}`
    : "/images/no-poster.png";

  // Parse ratings
  const { imdb, tmdb, metacritic, rottenTomatoes } = parseRatings(
    result.ratings
  );

  // Handle delete click => stop card click
  function handleDeleteClick(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    onDelete?.(result as MediaDetail);
  }

  return (
    <Link className="flex" href={`/${mediaType}/${result.tmdbId}`}>
      <div
        key={result.id}
        className={`
        relative flex w-full items-start gap-2 sm:gap-4 p-2 sm:p-4
        rounded-lg border border-gray-600 bg-[rgba(68,68,68,0.9)]
        shadow-md pr-20 sm:pr-24 transition-transform
        duration-300 hover:scale-[1.02] hover:shadow-xl cursor-pointer
      `}
      >
        {showDeleteButton && isOwner && (
          <button
            onClick={handleDeleteClick}
            className="
            absolute
            bottom-[-16px]
            sm:bottom-[-17px]
            left-1/2
            -translate-x-1/2
            bg-black
            text-white
            text-[12px]
            sm:text-sm
            rounded
            px-1
            py-0.5
            sm:px-2
            sm:py-1
            hover:bg-red-600
            z-10
            border
            border-white
            min-w-[58px]
            flex
            justify-center
            h-[30px]
            items-center
          "
          >
            {searchResultId === result.tmdbId ? <Loader /> : "Delete"}
          </button>
        )}

        {/* poster */}
        <div className="relative w-[70px] h-[105px] sm:w-[80px] sm:h-[120px] flex-shrink-0">
          <Image
            src={posterUrl}
            alt={title}
            fill
            sizes="80px"
            className="object-cover rounded"
          />
        </div>

        {/* text content */}
        <div className="flex-1">
          <h2 className="text-base sm:text-lg font-bold mb-1 ellipsis-1">
            {title}
          </h2>
          {releaseDate && (
            <p className="text-xs sm:text-sm text-gray-300">{releaseDate}</p>
          )}
          <p className="mt-2 ellipsis-3 text-xs sm:text-sm text-gray-200">
            {overview}
          </p>
        </div>

        {/* ratings */}
        {(imdb || tmdb || metacritic || rottenTomatoes) && (
          <div className="absolute top-[2.5px] right-[3px] sm:top-2 sm:right-2 flex flex-col items-end space-y-1">
            {imdb && (
              <div className="flex justify-between space-x-1 bg-black/80 rounded px-[4px] py-[1px] sm:px-1 sm:py-1 min-w-[70px] sm:min-w-[80px]">
                <div className="relative w-4 h-4 sm:w-5 sm:h-5 flex-shrink-0">
                  <Image
                    src="/images/imdb-logo.png"
                    alt="IMDb"
                    fill
                    sizes="20px"
                    className="object-contain"
                  />
                </div>
                <span className="text-sm text-white">{formatRating(imdb)}</span>
              </div>
            )}
            {metacritic && (
              <div className="flex justify-between space-x-1 bg-black/80 rounded px-[4px] py-[1px] sm:px-1 sm:py-1 min-w-[70px] sm:min-w-[80px]">
                <div className="relative w-4 h-4 sm:w-5 sm:h-5 flex-shrink-0">
                  <Image
                    src="/images/metacritic-logo.png"
                    alt="Metacritic"
                    fill
                    sizes="20px"
                    className="object-contain"
                  />
                </div>
                <span className="text-sm text-white">{metacritic}</span>
              </div>
            )}
            {tmdb && isValidRating(tmdb) && (
              <div className="flex justify-between space-x-1 bg-black/80 rounded px-[4px] py-[1px] sm:px-1 sm:py-1 min-w-[70px] sm:min-w-[80px]">
                <div className="relative w-4 h-4 sm:w-5 sm:h-5 flex-shrink-0">
                  <Image
                    src="/images/tmdb-logo.png"
                    alt="TMDB"
                    fill
                    sizes="20px"
                    className="object-contain"
                  />
                </div>
                <span className="text-sm text-white">{formatRating(tmdb)}</span>
              </div>
            )}
            {rottenTomatoes && (
              <div className="flex justify-between space-x-1 bg-black/80 rounded px-[4px] py-[1px] sm:px-1 sm:py-1 min-w-[70px] sm:min-w-[80px]">
                <div className="relative w-4 h-4 sm:w-5 sm:h-5 flex-shrink-0">
                  <Image
                    src="/images/rotten-logo.png"
                    alt="Rotten Tomatoes"
                    fill
                    sizes="20px"
                    className="object-contain"
                  />
                </div>
                <span className="text-[14px] sm:text-sm text-white">
                  {rottenTomatoes}
                </span>
              </div>
            )}
          </div>
        )}
      </div>
    </Link>
  );
};

export default MediaCard;

import type { CachedEnrichedMedia } from "@prisma/client";
import { MediaDetail } from "@/types/MediaDetail";
import { isOlderThanXMonths, isFresh } from "@/lib/helpers/dateUtils";
import prisma from "@/lib/prisma";
import { normalizeMedia } from "./normalizeMedia";

const OMDB_API_KEY = process.env.OMDB_API_KEY;
const TMDB_API_KEY = process.env.TMDB_API_KEY;

// the cache row's own uuid must never shadow the TMDB numeric id
const cacheFields = (row: CachedEnrichedMedia) => {
  const fields: Partial<CachedEnrichedMedia> = { ...row };
  delete fields.id;
  return fields;
};

type EnrichedData = {
  tmdbId: string;
  mediaType: "movie" | "tv";
  imdbId?: string | null;
  cast?: string | null;
  released?: string | null;
  countries?: string | null;
  genres?: string | null;
  director?: string | null;
  writer?: string | null;
  rated?: string | null;
  year?: string | null;
  plot?: string | null;
  ratings?: Array<{
    Source: string;
    Value: string;
  }>;
};

/**
 * Fetches movie/TV show data from the OMDB API
 * @param imdbId - The IMDB ID of the media
 * @returns Promise containing the OMDB API response data or null if the request fails
 */
const fetchOMDBData = async (imdbId: string) => {
  try {
    const res = await fetch(
      `https://www.omdbapi.com/?i=${imdbId}&apikey=${OMDB_API_KEY}`,
      { signal: AbortSignal.timeout(8000) }
    );
    if (!res.ok) {
      throw new Error("Failed to fetch OMDB data");
    }
    const data = await res.json();
    return data?.Response === "True" ? data : null;
  } catch (error) {
    console.error("Error fetching OMDB data:", error);
    return null;
  }
};

/**
 * Fetches external IDs (like IMDB ID) for a movie/TV show from TMDB
 * @param mediaType - The type of media ("movie" or "tv")
 * @param id - The TMDB ID of the media
 * @returns Promise containing the external IDs or null if the request fails
 */
const fetchTMDBExternalIds = async (
  mediaType: "movie" | "tv",
  id: number | string
) => {
  try {
    const res = await fetch(
      `https://api.themoviedb.org/3/${mediaType}/${id}/external_ids?api_key=${TMDB_API_KEY}`,
      { signal: AbortSignal.timeout(8000) }
    );
    if (!res.ok) {
      throw new Error("Failed to fetch TMDB external IDs");
    }
    return res.json();
  } catch (error) {
    console.error("Error fetching TMDB external IDs:", error);
    return null;
  }
};

/**
 * Enriches TMDB media data with additional information from OMDB API
 * This function:
 * 1. Checks for cached enriched data
 * 2. If cache is old or missing, fetches fresh data from OMDB
 * 3. Merges TMDB and OMDB data
 * 4. Caches the enriched data
 *
 * @param tmdbData - The base media data from TMDB
 * @param mediaType - "movie" or "tv"; TMDB ids are only unique per type
 * @param precachedData - pass a pre-fetched cache row (or null for a known miss)
 *   to skip the per-item DB lookup; omit to look it up here
 * @returns Promise containing the enriched media data, or original TMDB data if enrichment fails
 */
export const getEnrichedMediaData = async (
  tmdbData: MediaDetail,
  mediaType: "movie" | "tv",
  precachedData?: CachedEnrichedMedia | null
) => {
  let lastGood: CachedEnrichedMedia | null = precachedData ?? null;
  try {
    const tmdbId = tmdbData.id.toString();

    // check cache (unless the caller already did a batch lookup)
    const cachedData =
      precachedData !== undefined
        ? precachedData
        : await prisma.cachedEnrichedMedia.findUnique({
            where: { tmdbId_mediaType: { tmdbId, mediaType } },
          });

    lastGood = cachedData;

    // determine if we need fresh data
    // fresh media (released < 1 month ago) is re-enriched at most once per day,
    // not on every request — otherwise trending items (always recent) bypass cache constantly
    const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const needsFreshData =
      !cachedData ||
      isOlderThanXMonths(cachedData.updatedAt, 1) ||
      (isFresh(tmdbData.release_date || tmdbData.first_air_date) &&
        cachedData.updatedAt < oneDayAgo);

    if (!needsFreshData) {
      return normalizeMedia({ ...tmdbData, ...cacheFields(cachedData) }, mediaType);
    }

    // initialize merged ratings array
    let mergedRatings: Array<{ Source: string; Value: string }> = [];

    // get IMDB ID - either from provided external_ids or fetch it
    let imdbId = tmdbData.external_ids?.imdb_id;
    let lookupFailed = false;

    if (!imdbId) {
      const externalIds = await fetchTMDBExternalIds(mediaType, tmdbData.id);
      if (!externalIds) lookupFailed = true;
      imdbId = externalIds?.imdb_id;
      // update tmdbData with the fetched external_ids
      tmdbData.external_ids = externalIds;
    }

    let enrichedData: EnrichedData = {
      tmdbId,
      mediaType,
      imdbId,
    };

    if (imdbId) {
      const omdbData = await fetchOMDBData(imdbId);
      if (!omdbData) lookupFailed = true;

      if (omdbData) {
        if (Array.isArray(omdbData.Ratings)) {
          mergedRatings = [...omdbData.Ratings];
        }

        // merge omdbdata
        enrichedData = {
          ...enrichedData,
          cast: omdbData.Actors,
          released: omdbData.Released,
          countries: omdbData.Country,
          genres: omdbData.Genre,
          director: omdbData.Director,
          writer: omdbData.Writer,
          rated: omdbData.Rated,
          year: omdbData.Year,
          plot: omdbData.Plot,
        };
      }
    }

    // add TMDB rating if it exists
    if (typeof tmdbData.vote_average === "number") {
      const tmdbRating = tmdbData.vote_average.toFixed(1);
      mergedRatings.push({
        Source: "TMDB",
        Value: `${tmdbRating}/10`,
      });
    }

    enrichedData.ratings = mergedRatings;

    // a failed lookup (network error, bad key, quota) must not be cached for a month
    if (!lookupFailed) {
      await prisma.cachedEnrichedMedia.upsert({
        where: { tmdbId_mediaType: { tmdbId, mediaType } },
        create: enrichedData,
        update: enrichedData,
      });
    }
    return normalizeMedia({ ...tmdbData, ...(lookupFailed && cachedData ? cacheFields(cachedData) : enrichedData) }, mediaType);
  } catch (error) {
    console.error("Error in getEnrichedMediaData:", error);
    // if anything fails, return original TMDB data
    return normalizeMedia({ ...tmdbData, ...(lastGood ? cacheFields(lastGood) : {}) }, mediaType);
  }
};

/**
 * Enriches a list of TMDB items with a single batch cache lookup
 * (one findMany instead of one findUnique per item).
 *
 * @param items - TMDB items to enrich
 * @param mediaTypeOf - resolves the media type for each item
 */
export const getEnrichedMediaList = async (
  items: MediaDetail[],
  mediaTypeOf: (item: MediaDetail) => "movie" | "tv"
) => {
  const cachedRows = await prisma.cachedEnrichedMedia.findMany({
    where: { tmdbId: { in: items.map((item) => item.id.toString()) } },
  });
  // tmdb ids are only unique per media type, so key by both
  const cacheMap = new Map(
    cachedRows.map((row) => [`${row.tmdbId}:${row.mediaType}`, row])
  );

  return Promise.all(
    items.map((item) => {
      const mediaType = mediaTypeOf(item);
      return getEnrichedMediaData(
        item,
        mediaType,
        cacheMap.get(`${item.id}:${mediaType}`) ?? null
      );
    })
  );
};

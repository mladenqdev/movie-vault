import { PrismaClient } from "@prisma/client";
import { MediaDetail } from "@/types/MediaDetail";
import { isOlderThanMonth } from "@/lib/helpers/dateUtils";

const prisma = new PrismaClient();

const OMDB_API_KEY = process.env.OMDB_API_KEY;
const TMDB_API_KEY = process.env.TMDB_API_KEY;

type EnrichedData = {
  tmdbId: string;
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

async function fetchOMDBData(imdbId: string) {
  try {
    const res = await fetch(
      `https://www.omdbapi.com/?i=${imdbId}&apikey=${OMDB_API_KEY}`
    );
    if (!res.ok) {
      throw new Error("Failed to fetch OMDB data");
    }
    return res.json();
  } catch (error) {
    console.error("Error fetching OMDB data:", error);
    return null;
  }
}

async function fetchTMDBExternalIds(
  mediaType: "movie" | "tv",
  id: number | string
) {
  try {
    const res = await fetch(
      `https://api.themoviedb.org/3/${mediaType}/${id}/external_ids?api_key=${TMDB_API_KEY}`
    );
    if (!res.ok) {
      throw new Error("Failed to fetch TMDB external IDs");
    }
    return res.json();
  } catch (error) {
    console.error("Error fetching TMDB external IDs:", error);
    return null;
  }
}

export async function getEnrichedMediaData(tmdbData: MediaDetail) {
  try {
    const tmdbId = tmdbData.id.toString();

    // 1. Check cache
    const cachedData = await prisma.cachedEnrichedMedia.findUnique({
      where: { tmdbId },
    });

    // 2. Determine if we need fresh data
    const needsFreshData =
      !cachedData || isOlderThanMonth(cachedData.updatedAt);

    if (!needsFreshData) {
      return {
        ...tmdbData,
        ...cachedData,
      };
    }

    // 3. Initialize merged ratings array
    let mergedRatings: Array<{ Source: string; Value: string }> = [];

    // 4. Get IMDB ID - either from provided external_ids or fetch it
    let imdbId = tmdbData.external_ids?.imdb_id;

    if (!imdbId && tmdbData.media_type) {
      const externalIds = await fetchTMDBExternalIds(
        tmdbData.media_type,
        tmdbData.id
      );
      imdbId = externalIds?.imdb_id;
      // Update tmdbData with the fetched external_ids
      tmdbData.external_ids = externalIds;
    }

    let enrichedData: EnrichedData = {
      tmdbId,
      imdbId,
    };

    if (imdbId) {
      const omdbData = await fetchOMDBData(imdbId);

      if (omdbData) {
        if (Array.isArray(omdbData.Ratings)) {
          mergedRatings = [...omdbData.Ratings];
        }

        // 5. Merge OMDB data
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

    // 6. Add TMDB rating if it exists
    if (typeof tmdbData.vote_average === "number") {
      const tmdbRating = tmdbData.vote_average.toFixed(1);
      mergedRatings.push({
        Source: "TMDB",
        Value: `${tmdbRating}/10`,
      });
    }

    enrichedData.ratings = mergedRatings;

    // 7. Upsert to cache
    await prisma.cachedEnrichedMedia.upsert({
      where: { tmdbId },
      create: enrichedData,
      update: enrichedData,
    });
    // 8. Return merged data
    return {
      ...tmdbData,
      ...enrichedData,
    };
  } catch (error) {
    console.error("Error in getEnrichedMediaData:", error);
    // If anything fails, return original TMDB data
    return tmdbData;
  }
}

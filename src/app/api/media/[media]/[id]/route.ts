import { NextResponse } from "next/server";

const TMDB_API_KEY = process.env.TMDB_API_KEY;
const OMDB_API_KEY = process.env.OMDB_API_KEY;

export const GET = async (request: Request, context: unknown) => {
  const { params } = context as { params: { media: string; id: string } };
  const { media, id } = await Promise.resolve(params);

  try {
    const tmdbRes = await fetch(
      `https://api.themoviedb.org/3/${media}/${id}?api_key=${TMDB_API_KEY}&append_to_response=videos,credits,external_ids`
    );
    if (!tmdbRes.ok) {
      return NextResponse.json(
        { error: "Failed to fetch TMDB data" },
        { status: 500 }
      );
    }
    const tmdbData = await tmdbRes.json();

    let mergedRatings: Array<{ Source: string; Value: string }> = [];

    const imdbId = tmdbData?.external_ids?.imdb_id;

    if (imdbId) {
      const omdbRes = await fetch(
        `https://www.omdbapi.com/?i=${imdbId}&apikey=${OMDB_API_KEY}`
      );
      if (omdbRes.ok) {
        const omdbData = await omdbRes.json();

        console.log("OMDB DATA", omdbData);

        if (Array.isArray(omdbData.Ratings)) {
          mergedRatings = [...omdbData.Ratings];
        }

        // merge additional OMDb fields into tmdbData
        tmdbData.released = omdbData.Released;
        tmdbData.countries = omdbData.Country;
        tmdbData.genres = omdbData.Genre;
        tmdbData.director = omdbData.Director;
        tmdbData.writer = omdbData.Writer;
        tmdbData.rated = omdbData.Rated;
        tmdbData.year = omdbData.Year;
      } else {
        console.warn(`OMDb fetch failed for IMDb ID: ${imdbId}`);
      }
    }
    if (typeof tmdbData.vote_average === "number") {
      const tmdbRating = tmdbData.vote_average.toFixed(1); // e.g. "7.4"
      mergedRatings.push({
        Source: "TMDB",
        Value: `${tmdbRating}/10`,
      });
    }

    tmdbData.ratings = mergedRatings;

    // Optionally merge local reviews/discussions here

    return NextResponse.json(tmdbData);
  } catch (error) {
    console.error("Error fetching detail data:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
};

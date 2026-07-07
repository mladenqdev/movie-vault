import { NextResponse } from "next/server";
import { unstable_cache } from "next/cache";

const TMDB_API_KEY = process.env.TMDB_API_KEY;

// the random pick is frozen for 30 min — "highlighted movie of the half-hour"
// instead of two TMDB calls on every home page load
// (thrown errors are not cached, so failures don't stick)
const getHighlightedMovie = unstable_cache(
  async () => {
    const randomPage = Math.floor(Math.random() * 5) + 1;
    const topRatedRes = await fetch(
      `https://api.themoviedb.org/3/movie/top_rated?api_key=${TMDB_API_KEY}&page=${randomPage}`
    );
    if (!topRatedRes.ok) {
      throw new Error("Failed to fetch top rated movies");
    }
    const topRatedData = await topRatedRes.json();
    const movies = topRatedData.results;
    if (!movies || movies.length === 0) {
      throw new Error("No movies found");
    }

    // random movie selection
    const randomIndex = Math.floor(Math.random() * movies.length);
    const selectedMovie = movies[randomIndex];

    // selected movie detailed data
    const detailRes = await fetch(
      `https://api.themoviedb.org/3/movie/${selectedMovie.id}?api_key=${TMDB_API_KEY}&append_to_response=videos`
    );
    if (!detailRes.ok) {
      throw new Error("Failed to fetch movie details");
    }
    const detailData = await detailRes.json();

    const backdropUrl = detailData.backdrop_path
      ? `https://image.tmdb.org/t/p/original${detailData.backdrop_path}`
      : null;

    return {
      backdrop: backdropUrl,
      tagline: detailData.tagline || "",
      overview: detailData.overview || "",
    };
  },
  ["tmdb-highlighted-movie"],
  { revalidate: 1800 }
);

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export const GET = async (_req: Request) => {
  try {
    return NextResponse.json(await getHighlightedMovie());
  } catch (error) {
    console.error("Error fetching highlighted movie:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
};

import { NextResponse } from "next/server";

const TMDB_API_KEY = process.env.TMDB_API_KEY;

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export const GET = async (_req: Request) => {
  try {
    const randomPage = Math.floor(Math.random() * 5) + 1;
    const topRatedRes = await fetch(
      `https://api.themoviedb.org/3/movie/top_rated?api_key=${TMDB_API_KEY}&page=${randomPage}`
    );
    if (!topRatedRes.ok) {
      return NextResponse.json(
        { error: "Failed to fetch top rated movies" },
        { status: 500 }
      );
    }
    const topRatedData = await topRatedRes.json();
    const movies = topRatedData.results;
    if (!movies || movies.length === 0) {
      return NextResponse.json({ error: "No movies found" }, { status: 404 });
    }

    // random movie selection
    const randomIndex = Math.floor(Math.random() * movies.length);
    const selectedMovie = movies[randomIndex];

    // selected movie detailed data
    const detailRes = await fetch(
      `https://api.themoviedb.org/3/movie/${selectedMovie.id}?api_key=${TMDB_API_KEY}&append_to_response=videos`
    );
    if (!detailRes.ok) {
      return NextResponse.json(
        { error: "Failed to fetch movie details" },
        { status: 500 }
      );
    }
    const detailData = await detailRes.json();

    const backdropUrl = detailData.backdrop_path
      ? `https://image.tmdb.org/t/p/original${detailData.backdrop_path}`
      : null;

    const responseData = {
      backdrop: backdropUrl,
      tagline: detailData.tagline || "",
      overview: detailData.overview || "",
    };

    return NextResponse.json(responseData);
  } catch (error) {
    console.error("Error fetching highlighted movie:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
};

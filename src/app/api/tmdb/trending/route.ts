import { NextResponse } from "next/server";
import { SearchResult } from "@/types/SearchResult";

const TMDB_API_KEY = process.env.TMDB_API_KEY;
const OMDB_API_KEY = process.env.OMDB_API_KEY;

export async function GET(request: Request) {
  console.log("Trending API route hit");
  try {
    const { searchParams } = new URL(request.url);
    const mediaType = searchParams.get("mediaType") || "movie";

    if (!TMDB_API_KEY || !OMDB_API_KEY) {
      console.error("Missing API key(s)");
      return NextResponse.json(
        { error: "Server configuration error" },
        { status: 500 }
      );
    }

    // For trending, we can use 'all' and filter results based on media_type
    const tmdbUrl = `https://api.themoviedb.org/3/trending/all/week?api_key=${TMDB_API_KEY}&language=en-US`;
    console.log(
      "Fetching from TMDB:",
      tmdbUrl.replace(TMDB_API_KEY, "API_KEY")
    );

    const res = await fetch(tmdbUrl);
    const data = await res.json();

    if (!res.ok) {
      console.error("TMDB API error:", data);
      return NextResponse.json(
        { error: data.status_message || "Failed to fetch TMDB data" },
        { status: res.status }
      );
    }

    // Filter results based on mediaType if specified
    let results = data.results;
    if (mediaType !== "all") {
      results = results.filter(
        (item: SearchResult) => item.media_type === mediaType
      );
    }

    // Transform and enrich results with OMDB data
    const enrichedResults = await Promise.all(
      results.map(async (item: SearchResult) => {
        const baseResult = {
          ...item,
          ratings: item.vote_average
            ? [
                {
                  Source: "TMDB",
                  Value: `${item.vote_average.toFixed(1)}/10`,
                },
              ]
            : [],
        };

        try {
          // Get IMDB ID for the item
          const mediaTypeForId = item.media_type || mediaType;
          const externalIdsUrl = `https://api.themoviedb.org/3/${mediaTypeForId}/${item.id}/external_ids?api_key=${TMDB_API_KEY}`;
          const externalIdsRes = await fetch(externalIdsUrl);
          const externalIds = await externalIdsRes.json();

          if (externalIds.imdb_id) {
            // Fetch OMDB data
            const omdbUrl = `http://www.omdbapi.com/?i=${externalIds.imdb_id}&apikey=${OMDB_API_KEY}`;
            const omdbRes = await fetch(omdbUrl);
            const omdbData = await omdbRes.json();

            if (omdbData.Response === "True") {
              // Add OMDB ratings
              baseResult.ratings = [
                ...baseResult.ratings,
                ...(omdbData.Ratings || []),
              ];
            }
          }
        } catch (err) {
          console.error("Error fetching external data:", err);
        }

        return baseResult;
      })
    );

    return NextResponse.json({
      page: data.page,
      results: enrichedResults,
      total_pages: data.total_pages,
      total_results: data.total_results,
    });
  } catch (error) {
    console.error("Trending fetch error:", error);
    return NextResponse.json(
      { error: "Failed to fetch data" },
      { status: 500 }
    );
  }
}

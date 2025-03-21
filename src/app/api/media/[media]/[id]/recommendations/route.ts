import { NextResponse } from "next/server";
import { SearchResult } from "@/types/SearchResult";

const TMDB_API_KEY = process.env.TMDB_API_KEY;
const OMDB_API_KEY = process.env.OMDB_API_KEY;

export async function GET(request: Request, context: unknown) {
  try {
    const { params } = context as { params: { media: string; id: string } };
    const { media, id } = await Promise.resolve(params);

    if (!TMDB_API_KEY || !OMDB_API_KEY) {
      console.error("Missing API key(s)");
      return NextResponse.json(
        { error: "Server configuration error" },
        { status: 500 }
      );
    }

    const res = await fetch(
      `https://api.themoviedb.org/3/${media}/${id}/recommendations?api_key=${TMDB_API_KEY}`
    );

    if (!res.ok) {
      throw new Error("Failed to fetch recommendations from TMDB");
    }

    const data = await res.json();

    // Transform and enrich results with OMDB data
    const enrichedResults = await Promise.all(
      data.results.map(async (item: { id: number; vote_average?: number }) => {
        const baseResult = {
          ...item,
          media_type: media,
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
          const externalIdsUrl = `https://api.themoviedb.org/3/${media}/${item.id}/external_ids?api_key=${TMDB_API_KEY}`;
          const externalIdsRes = await fetch(externalIdsUrl);
          const externalIds = await externalIdsRes.json();

          if (externalIds.imdb_id) {
            // Fetch OMDB data
            const omdbUrl = `http://www.omdbapi.com/?i=${externalIds.imdb_id}&apikey=${OMDB_API_KEY}`;
            const omdbRes = await fetch(omdbUrl);
            const omdbData = await omdbRes.json();

            if (
              omdbData.Response === "True" &&
              Array.isArray(omdbData.Ratings)
            ) {
              // Add OMDB ratings
              baseResult.ratings = [...baseResult.ratings, ...omdbData.Ratings];
            }
          }
        } catch (err) {
          console.error("Error fetching external data:", err);
        }

        return baseResult as SearchResult;
      })
    );

    return NextResponse.json({
      page: data.page,
      results: enrichedResults,
      total_pages: data.total_pages,
      total_results: data.total_results,
    });
  } catch (error) {
    console.error("Error in recommendations route:", error);
    return NextResponse.json(
      { error: "Failed to fetch recommendations" },
      { status: 500 }
    );
  }
}

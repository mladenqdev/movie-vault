import { NextResponse } from "next/server";

export interface TmdbMultiItem {
  id: number;
  media_type: "movie" | "tv" | "person";

  // Movie-specific fields
  title?: string;
  release_date?: string;

  // TV-specific fields
  name?: string;
  first_air_date?: string;

  // Shared fields
  overview?: string;
  poster_path?: string;
  backdrop_path?: string;
  vote_average?: number;
  vote_count?: number;
  popularity?: number;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get("query") || "";
  const tmdbApiKey = process.env.TMDB_API_KEY;
  const omdbApiKey = process.env.OMDB_API_KEY;

  if (!tmdbApiKey || !omdbApiKey) {
    return NextResponse.json(
      { error: "Missing TMDB or OMDb API key" },
      { status: 500 }
    );
  }

  // fetch TMDB multi-search results (limited to page 1 to since we're using tmdb and omdb free tier api keys)
  const tmdbUrl = `https://api.themoviedb.org/3/search/multi?api_key=${tmdbApiKey}&query=${encodeURIComponent(
    query
  )}&page=1`;

  try {
    const res = await fetch(tmdbUrl);
    const data = await res.json();

    // Filter results to only movies and TV
    const filteredResults = (data.results as TmdbMultiItem[]).filter(
      (item) => item.media_type === "movie" || item.media_type === "tv"
    );

    // For each item, fetch external IDs to get IMDb ID, then fetch OMDb
    const extendedResults = await Promise.all(
      filteredResults.map(async (item) => {
        let imdb_id: string | null = null;
        let ratings: { Source: string; Value: string }[] = [];
        let omdbDetails = null;

        // fetch external IDs to get imdb_id
        try {
          const externalUrl = `https://api.themoviedb.org/3/${item.media_type}/${item.id}/external_ids?api_key=${tmdbApiKey}`;
          const externalRes = await fetch(externalUrl);
          const externalData = await externalRes.json();

          imdb_id = externalData.imdb_id || null;
        } catch (error) {
          console.error("Error fetching external IDs for item", item.id, error);
        }

        if (imdb_id) {
          try {
            const omdbUrl = `http://www.omdbapi.com/?i=${imdb_id}&apikey=${omdbApiKey}`;
            const omdbRes = await fetch(omdbUrl);
            const omdbData = await omdbRes.json();

            if (Array.isArray(omdbData.Ratings)) {
              ratings = omdbData.Ratings;
            }
            const {
              Title,
              Year,
              Rated,
              Released,
              Runtime,
              Genre,
              Director,
              Writer,
              Actors,
              Plot,
              Language,
              Country,
              Awards,
              BoxOffice,
              Production,
              Website,
            } = omdbData;

            omdbDetails = {
              title: Title,
              year: Year,
              rated: Rated,
              released: Released,
              runtime: Runtime,
              genre: Genre,
              director: Director,
              writer: Writer,
              actors: Actors,
              plot: Plot,
              language: Language,
              country: Country,
              awards: Awards,
              boxOffice: BoxOffice,
              production: Production,
              website: Website,
            };
          } catch (omdbError) {
            console.error(
              "Error fetching OMDb data for IMDb ID",
              imdb_id,
              omdbError
            );
          }
        }

        const tmdbRatingVal =
          item.vote_average != null
            ? `${item.vote_average.toFixed(1)}/10`
            : null;

        if (tmdbRatingVal) {
          ratings.push({
            Source: "TMDB",
            Value: tmdbRatingVal,
          });
        }

        return {
          ...item,
          imdb_id,
          ratings,
          ...omdbDetails,
        };
      })
    );

    data.results = extendedResults;
    return NextResponse.json(data);
  } catch (error) {
    console.error("Search error:", error);
    return NextResponse.json({ error: "Search failed" }, { status: 500 });
  }
}

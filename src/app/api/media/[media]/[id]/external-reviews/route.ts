// app/api/media/[media]/[id]/external-reviews/route.ts

import { NextResponse } from "next/server";

export async function GET(request: Request, context: unknown) {
  try {
    const { params } = context as { params: { media: string; id: string } };
    const { media, id } = await Promise.resolve(params);

    const res = await fetch(
      `https://api.themoviedb.org/3/${media}/${id}/reviews?api_key=${process.env.TMDB_API_KEY}`
    );

    if (!res.ok) {
      throw new Error("Failed to fetch reviews from TMDB");
    }

    const data = await res.json();
    return NextResponse.json(data);
  } catch (error) {
    console.error("Error in reviews route:", error);
    return NextResponse.json(
      { error: "Failed to fetch reviews" },
      { status: 500 }
    );
  }
}

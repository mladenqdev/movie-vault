import { textField, inputErrorResponse } from "@/lib/validation/api";
// app/api/youtube/search/route.ts

import { NextResponse } from "next/server";

const YOUTUBE_API_KEY = process.env.YOUTUBE_API_KEY;

export const GET = async (request: Request) => {
  try {
    const { searchParams } = new URL(request.url);
    const query = textField(searchParams.get("query"), "Query", 200);
    if (!YOUTUBE_API_KEY) return NextResponse.json({ error: "Server configuration error" }, { status: 503 });
    const res = await fetch(
      `https://www.googleapis.com/youtube/v3/search?part=snippet&q=${encodeURIComponent(
        query
      )}&key=${YOUTUBE_API_KEY}&type=video&maxResults=1`, { signal: AbortSignal.timeout(8000) }
    );
    if (!res.ok) return NextResponse.json({ error: "Video provider unavailable" }, { status: 502 });
    const data = await res.json();
    const videoId = data.items?.[0]?.id?.videoId;
    if (!videoId) {
      return NextResponse.json({ error: "No video found" }, { status: 404 });
    }
    return NextResponse.json({ videoId });
  } catch (error) {
    const invalid = inputErrorResponse(error);
    if (invalid) return invalid;
    console.error("YouTube search error:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
};

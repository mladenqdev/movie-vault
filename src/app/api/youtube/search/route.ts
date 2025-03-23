// app/api/youtube/search/route.ts

import { NextResponse } from "next/server";

const YOUTUBE_API_KEY = process.env.YOUTUBE_API_KEY;

export const GET = async (request: Request) => {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get("query");
  if (!query) {
    return NextResponse.json(
      { error: "Missing query parameter" },
      { status: 400 }
    );
  }

  try {
    const res = await fetch(
      `https://www.googleapis.com/youtube/v3/search?part=snippet&q=${encodeURIComponent(
        query
      )}&key=${YOUTUBE_API_KEY}&type=video&maxResults=1`
    );
    const data = await res.json();
    const videoId = data.items?.[0]?.id?.videoId;
    if (!videoId) {
      return NextResponse.json({ error: "No video found" }, { status: 404 });
    }
    return NextResponse.json({ videoId });
  } catch (error) {
    console.error("YouTube search error:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
};

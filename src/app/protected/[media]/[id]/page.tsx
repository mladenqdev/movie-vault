// src/app/protected/[media]/[id]/page.tsx
import { Metadata } from "next";
import { headers } from "next/headers";

import DetailsPage from "./DetailsPage";

export async function generateMetadata({
  params,
}: {
  params: { media: string; id: string };
}): Promise<Metadata> {
  const { media, id } = await Promise.resolve(params);

  const headersList = await headers();
  const host = headersList.get("host");
  const protocol = headersList.get("x-forwarded-proto") || "https";

  const baseUrl = `${protocol}://${host}`;

  try {
    const res = await fetch(`${baseUrl}/api/media/${media}/${id}`);
    const data = await res.json();

    const title = data.title || data.name || data.original_title || "Untitled";
    const description =
      data.overview || data.plot || "Explore this title on Movie Vault.";
    const image = data.backdrop_path
      ? `https://image.tmdb.org/t/p/w780/${data.backdrop_path}`
      : "/images/no-backdrop.webp";

    return {
      title: `${title} | Movie Vault`,
      description,
      openGraph: {
        title,
        description,
        images: [image],
      },
      twitter: {
        card: "summary_large_image",
        title,
        description,
        images: [image],
      },
    };
  } catch (error) {
    console.log(error);
    return {
      title: "Movie Vault",
      description: "Explore movies and TV shows.",
    };
  }
}

export default async function Page({
  params,
}: {
  params: { media: string; id: string };
}) {
  await Promise.resolve(params);
  return <DetailsPage />;
}

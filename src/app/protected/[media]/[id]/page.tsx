// src/app/protected/[media]/[id]/page.tsx
import { Metadata } from "next";

import DetailsPage from "./DetailsPage";

type Props = {
  params: Promise<{ media: string; id: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { media } = await params;
  const label = media === "tv" ? "TV Show" : "Movie";
  return {
    title: `${label} | Movie Vault`,
    description: "Explore this title on Movie Vault.",
  };
}

export default async function Page({ params }: Props) {
  await params;
  return <DetailsPage />;
}

import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Movie Vault",
    short_name: "Movie Vault",
    description:
      "Your personal cinephile's playground for exploring movies and shows",
    start_url: "/home",
    display: "standalone",
    orientation: "portrait",
    background_color: "#111827",
    theme_color: "#333333",
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
      },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}

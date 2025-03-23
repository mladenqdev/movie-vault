// app/protected/home/page.tsx
"use client";

import HeroBannerSearch from "@/app/components/HeroBannerSearch";
import PopularMedia from "@/app/components/PopularMedia";

export default function HomePage() {
  return (
    <div className="min-h-screen bg-gray-900">
      <HeroBannerSearch />
      <PopularMedia />
    </div>
  );
}

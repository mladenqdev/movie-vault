"use client";

import { useEffect } from "react";
import Link from "next/link";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="min-h-screen bg-gray-900 text-white flex items-center justify-center px-4">
      <div className="text-center max-w-md">
        <h1 className="text-3xl font-bold mb-2">Something went wrong</h1>
        <p className="text-gray-300 mb-6">
          An unexpected error occurred. You can try again, or head back home.
        </p>
        <div className="flex items-center justify-center gap-3">
          <button
            onClick={reset}
            className="
              bg-gray-200
              text-black
              rounded-full
              px-5
              py-2
              hover:bg-[#444]
              hover:text-white
              transition-colors
              duration-300
              ease-in-out
            "
          >
            Try again
          </button>
          <Link
            href="/home"
            className="text-gray-300 hover:text-white hover:underline"
          >
            Back to home
          </Link>
        </div>
      </div>
    </div>
  );
}

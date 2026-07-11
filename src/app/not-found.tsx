import Link from "next/link";

export default function NotFound() {
  return (
    <div className="min-h-screen bg-gray-900 text-white flex items-center justify-center px-4">
      <div className="text-center max-w-md">
        <h1 className="text-6xl font-bold mb-2">404</h1>
        <p className="text-lg text-gray-300 mb-6">
          We couldn&apos;t find the page you were looking for.
        </p>
        <Link
          href="/home"
          className="
            inline-block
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
          Back to home
        </Link>
      </div>
    </div>
  );
}

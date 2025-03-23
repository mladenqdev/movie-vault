"use client";

export default function MediaDetailsSkeleton() {
  return (
    <div className="relative min-h-[514px] w-full">
      <div className="max-w-[1044px] mx-auto px-4 py-6 sm:py-8">
        {/* overlay */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/60 to-black/40" />

        {/* content */}
        <div className="relative z-10 flex flex-col items-center md:items-start md:flex-row md:gap-8">
          {/* poster */}
          <div className="w-[250px] h-[375px] md:w-[300px] md:h-[450px] bg-gray-700/50 rounded-lg animate-pulse shrink-0 hidden sm:block" />

          <div className="flex-1 text-center md:text-left">
            {/* title */}
            <div className="h-10 md:h-12 w-full md:w-3/4 bg-gray-700/50 rounded-lg animate-pulse mx-auto md:mx-0" />

            {/* release info */}
            <div className="mt-4 flex items-center gap-2 justify-center md:justify-start flex-wrap">
              <div className="h-6 w-16 bg-gray-700/50 rounded-full animate-pulse" />
              <div className="h-1 w-1 rounded-full bg-gray-500" />
              <div className="h-6 w-24 bg-gray-700/50 rounded-full animate-pulse" />
              <div className="h-1 w-1 rounded-full bg-gray-500" />
              <div className="h-6 w-32 bg-gray-700/50 rounded-full animate-pulse" />
              <div className="h-1 w-1 rounded-full bg-gray-500" />
              <div className="h-6 w-16 bg-gray-700/50 rounded-full animate-pulse" />
            </div>

            {/* plot */}
            <div className="mt-6 space-y-2 px-4 md:px-0">
              <div className="h-4 w-full bg-gray-700/50 rounded animate-pulse" />
              <div className="h-4 w-5/6 bg-gray-700/50 rounded animate-pulse mx-auto md:mx-0" />
              <div className="h-4 w-4/6 bg-gray-700/50 rounded animate-pulse mx-auto md:mx-0" />
            </div>

            {/* ratings */}
            <div className="mt-8 flex items-center gap-6 justify-center md:justify-start flex-wrap">
              <div className="flex items-center gap-3">
                <div className="h-8 w-16 bg-gray-700/50 rounded animate-pulse" />
                <div className="h-8 w-20 bg-gray-700/50 rounded animate-pulse" />
              </div>
              <div className="flex items-center gap-3">
                <div className="h-8 w-16 bg-gray-700/50 rounded animate-pulse" />
                <div className="h-8 w-20 bg-gray-700/50 rounded animate-pulse" />
              </div>
              <div className="flex items-center gap-3">
                <div className="h-8 w-16 bg-gray-700/50 rounded animate-pulse" />
                <div className="h-8 w-20 bg-gray-700/50 rounded animate-pulse" />
              </div>
            </div>

            {/* action buttons */}
            <div className="mt-8 flex items-center gap-4 justify-center md:justify-start flex-wrap">
              <div className="h-10 w-32 bg-gray-700/50 rounded-full animate-pulse" />
              <div className="h-10 w-32 bg-gray-700/50 rounded-full animate-pulse" />
              <div className="h-10 w-32 bg-gray-700/50 rounded-full animate-pulse" />
            </div>

            {/* credits */}
            <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-8 text-center md:text-left">
              <div>
                <div className="h-5 w-20 bg-gray-700/50 rounded mb-2 animate-pulse mx-auto md:mx-0" />
                <div className="h-6 w-48 bg-gray-700/50 rounded animate-pulse mx-auto md:mx-0" />
              </div>
              <div>
                <div className="h-5 w-20 bg-gray-700/50 rounded mb-2 animate-pulse mx-auto md:mx-0" />
                <div className="h-6 w-48 bg-gray-700/50 rounded animate-pulse mx-auto md:mx-0" />
              </div>
              <div>
                <div className="h-5 w-20 bg-gray-700/50 rounded mb-2 animate-pulse mx-auto md:mx-0" />
                <div className="h-6 w-48 bg-gray-700/50 rounded animate-pulse mx-auto md:mx-0" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

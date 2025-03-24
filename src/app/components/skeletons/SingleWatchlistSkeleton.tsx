const MediaCardSkeleton = () => {
  return (
    <div className="bg-[rgba(68,68,68,0.7)] rounded-lg p-4 relative">
      <div className="flex gap-4">
        {/* poster */}
        <div className="w-[80px] h-[120px] bg-gray-700/50 rounded animate-pulse flex-shrink-0" />

        {/* content */}
        <div className="flex-1">
          {/* title and year */}
          <div className="flex items-start justify-between mb-2">
            <div className="space-y-2">
              <div className="h-6 w-48 bg-gray-700/50 rounded animate-pulse" />
              <div className="h-4 w-24 bg-gray-700/50 rounded animate-pulse opacity-60" />
            </div>
            {/* ratings */}
            <div className="flex gap-2">
              {[...Array(3)].map((_, i) => (
                <div
                  key={i}
                  className="h-8 w-16 bg-gray-700/50 rounded animate-pulse"
                />
              ))}
            </div>
          </div>

          {/* description */}
          <div className="space-y-2">
            <div className="h-4 w-full bg-gray-700/50 rounded animate-pulse" />
            <div className="h-4 w-3/4 bg-gray-700/50 rounded animate-pulse" />
          </div>
        </div>
      </div>
    </div>
  );
};

const SingleWatchlistSkeleton = () => {
  return (
    <div className="max-w-[1024px] mx-auto px-[10px] py-8">
      {/* title */}
      <div className="h-8 w-32 bg-gray-700/50 rounded animate-pulse mb-6" />

      {/* description */}
      <div className="h-6 w-64 bg-gray-700/50 rounded animate-pulse mb-4" />

      {/* search bar */}
      <div className="relative mb-4">
        <div className="absolute left-3 top-1/2 -translate-y-1/2">
          <div className="h-5 w-5 bg-gray-700/50 rounded animate-pulse" />
        </div>
        <div className="h-10 w-full bg-gray-700/50 rounded-full animate-pulse" />
      </div>

      {/* media cards */}
      <div className="space-y-6">
        {[...Array(4)].map((_, i) => (
          <MediaCardSkeleton key={i} />
        ))}
      </div>
    </div>
  );
};

export default SingleWatchlistSkeleton;

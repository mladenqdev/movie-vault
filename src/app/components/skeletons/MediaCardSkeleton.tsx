const MediaCardSkeleton = () => {
  return (
    <div
      className="
        relative flex w-full items-start gap-2 sm:gap-4 p-2 sm:p-4
        rounded-lg border border-gray-600 bg-[rgba(68,68,68,0.8)]
        shadow-md pr-20 sm:pr-24
      "
    >
      {/* Poster skeleton */}
      <div className="relative w-[70px] h-[105px] sm:w-[80px] sm:h-[120px] flex-shrink-0 bg-white/10 animate-pulse rounded" />

      {/* Text content skeleton */}
      <div className="flex-1">
        {/* Title skeleton */}
        <div className="h-6 bg-white/10 rounded w-3/4 mb-2 animate-pulse" />
        {/* Date skeleton */}
        <div className="h-4 bg-white/10 rounded w-1/4 mb-3 animate-pulse" />
        {/* Description skeleton - 3 lines */}
        <div className="space-y-2">
          <div className="h-4 bg-white/10 rounded w-full animate-pulse" />
          <div className="h-4 bg-white/10 rounded w-full animate-pulse" />
          <div className="h-4 bg-white/10 rounded w-2/3 animate-pulse" />
        </div>
      </div>

      {/* Ratings skeleton */}
      <div className="absolute top-[2.5px] right-[3px] sm:top-2 sm:right-2 flex flex-col items-end space-y-1">
        <div className="h-6 w-[70px] sm:w-[80px] bg-white/10 rounded animate-pulse" />
        <div className="h-6 w-[70px] sm:w-[80px] bg-white/10 rounded animate-pulse" />
        <div className="h-6 w-[70px] sm:w-[80px] bg-white/10 rounded animate-pulse" />
      </div>
    </div>
  );
};

export default MediaCardSkeleton;

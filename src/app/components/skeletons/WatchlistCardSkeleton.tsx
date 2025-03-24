const WatchlistCardSkeleton = () => {
  return (
    <div
      className="
        relative
        w-full
        p-4
        bg-[rgba(68,68,68,0.9)]
        opacity-80
        rounded
        shadow-md
        h-[92px]
      "
    >
      {/* top row: left (title+desc), right (# items + upvotes) */}
      <div className="flex items-center justify-between mb-2">
        {/* left side: title & description */}
        <div className="mr-4">
          <div className="h-6 w-48 bg-gray-700/50 rounded animate-pulse mb-1" />
          <div className="h-4 w-36 bg-gray-700/50 rounded animate-pulse opacity-60" />
        </div>
        {/* right side: # items & upvotes */}
        <div className="ml-4">
          <div className="h-6 w-24 bg-gray-700/50 rounded animate-pulse mb-1" />
          <div className="h-4 w-20 bg-gray-700/50 rounded animate-pulse opacity-60" />
        </div>
      </div>
    </div>
  );
};

export default WatchlistCardSkeleton;

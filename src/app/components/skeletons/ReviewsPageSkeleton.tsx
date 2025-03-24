interface ReviewsPageSkeletonProps {
  isMyReviews: boolean;
}

function ReviewCardSkeleton() {
  return (
    <div className="bg-[rgba(68,68,68,0.7)] rounded-lg p-4">
      {/* title row with rating */}
      <div className="flex items-center justify-between">
        <div className="h-6 w-48 bg-gray-700/50 rounded animate-pulse" />
        <div className="flex items-center gap-0.5">
          {[...Array(10)].map((_, i) => (
            <div
              key={i}
              className="h-4 w-4 bg-gray-700/50 rounded-sm animate-pulse"
            />
          ))}
        </div>
      </div>

      {/* author */}
      <div className="mt-1 mb-3">
        <div className="h-4 w-24 bg-gray-700/50 rounded animate-pulse opacity-60" />
      </div>

      {/* upvotes */}
      <div className="flex justify-between items-center">
        <div className="h-8 w-20 bg-gray-700/50 rounded animate-pulse" />
        <div className="h-4 w-20 bg-gray-700/50 rounded animate-pulse opacity-60" />
      </div>
    </div>
  );
}

export default function ReviewsPageSkeleton({
  isMyReviews,
}: ReviewsPageSkeletonProps) {
  return (
    <div className={`max-w-[1044px] mx-auto ${isMyReviews ? "py-0" : "py-6"}`}>
      {!isMyReviews && (
        <div className="flex items-start justify-between mb-8">
          {/* title area */}
          <div className="space-y-4">
            <div className="h-8 w-64 bg-gray-700/50 rounded animate-pulse" />
            <div className="h-6 w-48 bg-gray-700/50 rounded animate-pulse" />
          </div>

          {/* poster */}
          <div className="w-[60px] h-[89px] bg-gray-700/50 rounded animate-pulse" />
        </div>
      )}

      {/* cards */}
      <div className="space-y-4">
        {[...Array(4)].map((_, i) => (
          <ReviewCardSkeleton key={i} />
        ))}
      </div>
    </div>
  );
}

export default function ExternalReviewCardSkeleton() {
  return (
    <div className="bg-[rgba(68,68,68,0.7)] rounded-lg p-4 space-y-3">
      {/* author */}
      <div className="flex items-center justify-between">
        <div className="h-6 w-24 bg-gray-700/50 rounded animate-pulse" />
        <div className="h-6 w-16 bg-gray-700/50 rounded animate-pulse" />
      </div>

      {/* review text */}
      <div className="space-y-2">
        <div className="h-5 w-full bg-gray-700/50 rounded animate-pulse" />
        <div className="h-5 w-4/5 bg-gray-700/50 rounded animate-pulse" />
      </div>
    </div>
  );
}

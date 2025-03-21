import { useState, useEffect } from "react";
import { MediaDetail } from "@/types/MediaDetail";
import MediaCard from "./MediaCard";
import Loader from "./icons/Loader";

interface RecommendedWatchProps {
  media: string;
  id: string;
}

const RecommendedWatch = ({ media, id }: RecommendedWatchProps) => {
  const [recommendations, setRecommendations] = useState<MediaDetail[]>([]);
  const [loading, setLoading] = useState(true);

  // Fetch recommendations
  useEffect(() => {
    async function fetchRecommendations() {
      try {
        const res = await fetch(`/api/media/${media}/${id}/recommendations`);
        if (!res.ok) throw new Error("Failed to fetch recommendations");
        const data = await res.json();
        setRecommendations(data.results);
      } catch (error) {
        console.error("Error fetching recommendations:", error);
      } finally {
        setLoading(false);
      }
    }
    fetchRecommendations();
  }, [media, id]);

  return (
    <div>
      <h2 className="text-2xl text-center font-semibold mb-4">
        Recommended Watch
      </h2>
      <div className="grid grid-cols-1 gap-4">
        {loading ? (
          <Loader />
        ) : recommendations.length === 0 ? (
          <p className="text-gray-400">No recommendations available.</p>
        ) : (
          recommendations
            .slice(0, 6)
            .map((item) => <MediaCard key={item.id} result={item} />)
        )}
      </div>
    </div>
  );
};

export default RecommendedWatch;

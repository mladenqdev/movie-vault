export const parseRatings = (
  ratings: Array<{ Source: string; Value: string }> = []
) => {
  const ratingObj = {
    imdb: null as string | null,
    tmdb: null as string | null,
    metacritic: null as string | null,
    rottenTomatoes: null as string | null,
  };

  for (const r of ratings) {
    switch (r.Source) {
      case "Internet Movie Database":
        ratingObj.imdb = r.Value;
        break;
      case "TMDB":
        ratingObj.tmdb = r.Value;
        break;
      case "Metacritic":
        ratingObj.metacritic = r.Value;
        break;
      case "Rotten Tomatoes":
        ratingObj.rottenTomatoes = r.Value;
        break;
    }
  }

  return ratingObj;
};

export const isValidRating = (rating: string | null) => {
  if (!rating) return false;
  const parsed = parseFloat(rating);
  return !isNaN(parsed) && parsed > 0;
};

export const formatRating = (rating: string): string => {
  const match = rating.match(/^(\d+(?:\.\d+)?)(.*)$/);
  if (!match) return rating; // no match, return as-is

  const numericStr = match[1];
  const suffix = match[2];

  const parsed = parseFloat(numericStr);
  if (Number.isNaN(parsed)) return rating;

  if (Number.isInteger(parsed)) {
    return `${parsed}${suffix}`;
  }

  return `${parsed}${suffix}`;
};

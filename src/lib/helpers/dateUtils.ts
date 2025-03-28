/**
 * Check if a date is older than X months from now
 * @param date - The date to check, can be null
 * @param monthCount - Number of months to check against
 * @returns true if the date is null or older than X months from now
 */
export const isOlderThanXMonths = (
  date: Date | null,
  monthCount: number
): boolean => {
  if (!date) return true;
  const compareDate = new Date();
  compareDate.setMonth(compareDate.getMonth() - monthCount);
  return date < compareDate;
};

/**
 * Check if a media release date is fresh (less than a month old)
 * @param releaseDate - The release date string in format 'YYYY-MM-DD'
 * @returns true if the release date is less than a month old
 */
export const isFresh = (releaseDate: string | undefined | null): boolean => {
  if (!releaseDate) return false;

  try {
    // parse the release date
    const releaseDateObj = new Date(releaseDate);

    // create a date for one month ago
    const oneMonthAgo = new Date();
    oneMonthAgo.setMonth(oneMonthAgo.getMonth() - 1);

    // media is fresh if release date is newer than one month ago
    return releaseDateObj > oneMonthAgo;
  } catch (error) {
    console.error("Error parsing release date:", error);
    return false;
  }
};

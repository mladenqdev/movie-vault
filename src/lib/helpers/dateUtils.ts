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

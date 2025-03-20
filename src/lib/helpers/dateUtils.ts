/**
 * Check if a date is older than one month from the current date
 * @param date - The date to check, can be null
 * @returns true if the date is null or older than one month
 */
export function isOlderThanMonth(date: Date | null): boolean {
  if (!date) return true;
  const oneMonthAgo = new Date();
  oneMonthAgo.setMonth(oneMonthAgo.getMonth() - 1);
  return date < oneMonthAgo;
}

// converts numeric or "139 min" -> "2h 19m"
export const formatRuntime = (runtime?: number | string) => {
  if (!runtime) return "";

  let minutes = 0;
  if (typeof runtime === "number") {
    // e.g. 108
    minutes = runtime;
  } else {
    // e.g. "107 min"
    const match = runtime.match(/\d+/);
    if (!match) return runtime; // fallback to the raw string if parse fails
    minutes = parseInt(match[0], 10);
  }

  const hours = Math.floor(minutes / 60);
  const leftover = minutes % 60;
  return `${hours}h ${leftover}m`;
};

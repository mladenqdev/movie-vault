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

// utility to format date as "9/3/2025, 13:59:05" (24h)
export const formatDate = (dateStr: string) => {
  const d = new Date(dateStr);
  const day = d.getDate(); // no leading zero
  const month = d.getMonth() + 1; // no leading zero
  const year = d.getFullYear();
  const hour = d.getHours().toString().padStart(2, "0");
  const minute = d.getMinutes().toString().padStart(2, "0");
  const second = d.getSeconds().toString().padStart(2, "0");
  return `${day}/${month}/${year}, ${hour}:${minute}:${second}`;
};

// strips html from string
export const stripHtml = (html: string) => html.replace(/<[^>]*>/g, "").trim();

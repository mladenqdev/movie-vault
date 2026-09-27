import { InputError, mediaIdentity, textField } from "./api";

function episodeNumber(value: unknown, name: string, fallback?: number) {
  if (value === undefined && fallback !== undefined) return fallback;
  if (typeof value !== "number" || !Number.isInteger(value) || value < 1 || value > 10000) throw new InputError(`Invalid ${name}`);
  return value;
}

export function watchroomChange(body: Record<string, unknown>) {
  for (const key of ["clear", "episodeOnly"]) {
    if (body[key] !== undefined && typeof body[key] !== "boolean") throw new InputError(`Invalid ${key}`);
  }
  if (body.clear && body.episodeOnly) throw new InputError("Choose one room action");
  if (body.clear === true) return { kind: "clear" as const };
  if (body.episodeOnly === true) return {
    kind: "episode" as const,
    season: episodeNumber(body.season, "season"), episode: episodeNumber(body.episode, "episode"),
  };
  const identity = mediaIdentity(body.mediaType, body.tmdbId);
  const title = textField(body.title, "Title", 300);
  let posterPath: string | null = null;
  if (body.posterPath != null && body.posterPath !== "") {
    posterPath = textField(body.posterPath, "Poster", 2048);
    let url: URL;
    try { url = new URL(posterPath); } catch { throw new InputError("Invalid poster URL"); }
    if (url.protocol !== "https:" || url.hostname !== "image.tmdb.org" || url.username || url.password) throw new InputError("Invalid poster URL");
  }
  return { kind: "media" as const, ...identity, title, posterPath,
    season: identity.mediaType === "tv" ? episodeNumber(body.season, "season", 1) : null,
    episode: identity.mediaType === "tv" ? episodeNumber(body.episode, "episode", 1) : null,
  };
}

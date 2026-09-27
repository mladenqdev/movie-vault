import { InputError, textField } from "./api";

export function watchlistFields(body: Record<string, unknown>) {
  const title = textField(body.title, "Title", 300);
  const posterPath = textField(body.posterPath ?? "", "Poster", 2048, 0);
  const overview = body.overview == null ? null : textField(body.overview, "Overview", 10000, 0);
  const released = body.released == null ? null : textField(body.released, "Release date", 100, 0);
  if (body.ratings != null && (!Array.isArray(body.ratings) || body.ratings.length > 20)) throw new InputError("Invalid ratings");
  const ratings = (body.ratings as unknown[] | null | undefined ?? []).map((value) => {
    if (!value || typeof value !== "object") throw new InputError("Invalid rating");
    const rating = value as Record<string, unknown>;
    return { Source: textField(rating.Source, "Rating source", 100), Value: textField(rating.Value, "Rating value", 100) };
  });
  return { title, posterPath, overview, released, ratings };
}

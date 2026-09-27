import { NextResponse } from "next/server";
import { passwordRules } from "./registerSchema";

export class InputError extends Error {
  constructor(message: string, public status = 400) { super(message); }
}

export async function readBodyBytes(request: Request, maxBytes: number): Promise<Uint8Array<ArrayBuffer>> {
  const length = Number(request.headers.get("content-length"));
  if (length > maxBytes) throw new InputError("Request body is too large", 413);
  const reader = request.body?.getReader();
  if (!reader) throw new InputError("Request body is required");
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) { await reader.cancel(); throw new InputError("Request body is too large", 413); }
      chunks.push(value);
    }
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
    return bytes;
  } catch (error) {
    if (error instanceof InputError) throw error;
    throw new InputError("Could not read request body");
  } finally { reader.releaseLock(); }
}

export async function readJson(request: Request, maxBytes = 64_000): Promise<Record<string, unknown>> {
  const bytes = await readBodyBytes(request, maxBytes);
  try {
    const body = JSON.parse(new TextDecoder().decode(bytes));
    if (!body || typeof body !== "object" || Array.isArray(body)) throw new InputError("Expected a JSON object");
    return body;
  } catch (error) {
    if (error instanceof InputError) throw error;
    throw new InputError("Invalid JSON payload");
  }
}

export async function readFormData(request: Request, maxBytes: number): Promise<FormData> {
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().startsWith("multipart/form-data;")) throw new InputError("Expected multipart form data");
  const bytes = await readBodyBytes(request, maxBytes);
  try {
    return await new Response(bytes, { headers: { "Content-Type": contentType } }).formData();
  } catch { throw new InputError("Invalid multipart form data"); }
}

export function textField(value: unknown, name: string, max: number, min = 1): string {
  if (typeof value !== "string" || value.trim().length < min || value.length > max) {
    throw new InputError(`${name} must contain ${min}-${max} characters`);
  }
  return value.trim();
}

export function mediaIdentity(mediaType: unknown, tmdbId: unknown) {
  if (mediaType !== "movie" && mediaType !== "tv") throw new InputError("Invalid media type");
  if ((typeof tmdbId !== "string" && typeof tmdbId !== "number") || !/^[1-9]\d{0,9}$/.test(String(tmdbId))) {
    throw new InputError("Invalid TMDB id");
  }
  return { mediaType, tmdbId: String(tmdbId) };
}

export function ratingValue(value: unknown): number {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 1 || value > 10) throw new InputError("Rating must be a whole number from 1 to 10");
  return value;
}

export function passwordValue(value: unknown): string {
  if (typeof value !== "string" || new TextEncoder().encode(value).length > 72 || !passwordRules.test(value)) {
    throw new InputError("Password must be 8-72 bytes and include uppercase, lowercase, number and special character");
  }
  return value;
}

export function emailValue(value: unknown): string {
  const email = textField(value, "Email", 254);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new InputError("Invalid email address");
  // Keep existing case-sensitive account identity until collisions can be reviewed.
  return email;
}

export function inputErrorResponse(error: unknown) {
  if (error instanceof InputError) return NextResponse.json({ error: error.message }, { status: error.status });
  return null;
}

export function queryInteger(value: string | null, name: string, fallback: number, max: number): number {
  if (value === null) return fallback;
  if (!/^[1-9]\d{0,8}$/.test(value) || Number(value) > max) throw new InputError(`Invalid ${name}`);
  return Number(value);
}

export function queryBoolean(value: string | null, name: string): boolean {
  if (value === null || value === "false") return false;
  if (value === "true") return true;
  throw new InputError(`Invalid ${name}`);
}

export function mediaTypeValue(value: string | null): "movie" | "tv" {
  if (value === null) return "movie";
  if (value !== "movie" && value !== "tv") throw new InputError("Invalid media type");
  return value;
}

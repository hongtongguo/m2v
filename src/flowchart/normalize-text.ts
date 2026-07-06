export function normalizeText(text: string | undefined, fallback: string): string {
  const normalized = (text ?? fallback).trim();
  return normalized.length > 0 ? normalized : fallback;
}

export function detectDiagramType(source: string): string {
  const firstMeaningfulLine = source
    .split(/\r?\n/)
    .map((line) => line.trim())
    .find((line) => line.length > 0 && !line.startsWith('%%'));

  if (!firstMeaningfulLine) {
    return 'unknown';
  }

  return firstMeaningfulLine.split(/\s+/)[0] ?? 'unknown';
}

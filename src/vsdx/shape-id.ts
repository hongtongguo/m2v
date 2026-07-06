export function nextShapeId(existingIds: Iterable<number>): number {
  return Math.max(0, ...existingIds) + 1;
}

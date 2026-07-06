export function pageSizeCells(width: number, height: number): string {
  return `<Cell N="PageWidth" V="${width}"/><Cell N="PageHeight" V="${height}"/>`;
}

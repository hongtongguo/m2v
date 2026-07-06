export const pxPerInch = 96;
export const marginPx = 96;

export function pageSizePx(bounds: { width: number; height: number }): {
  pageWidthPx: number;
  pageHeightPx: number;
} {
  return {
    pageWidthPx: bounds.width + marginPx * 2,
    pageHeightPx: bounds.height + marginPx * 2,
  };
}

export function toVisioRect(
  node: { x: number; y: number; width: number; height: number },
  pageHeightPx: number,
): { pinX: number; pinY: number; width: number; height: number } {
  return {
    pinX: (node.x + node.width / 2 + marginPx) / pxPerInch,
    pinY: (pageHeightPx - (node.y + node.height / 2 + marginPx)) / pxPerInch,
    width: node.width / pxPerInch,
    height: node.height / pxPerInch,
  };
}

export function pointToVisio(
  point: { x: number; y: number },
  pageHeightPx: number,
): { x: number; y: number } {
  return {
    x: (point.x + marginPx) / pxPerInch,
    y: (pageHeightPx - (point.y + marginPx)) / pxPerInch,
  };
}

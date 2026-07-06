import type {
  PositionedFlowchart,
  VisioConnectorModel,
  VisioDocumentModel,
  VisioLabelModel,
  VisioPrototypeName,
  VisioShapeModel,
} from '../shared/types.js';
import { pageSizePx, pointToVisio, pxPerInch, toVisioRect } from './coordinate-transform.js';

export function buildVisioModel(positioned: PositionedFlowchart): VisioDocumentModel {
  const { pageWidthPx, pageHeightPx } = pageSizePx(positioned.bounds);
  const shapeIds = new Map<string, number>();
  let nextId = 10;

  const shapes: VisioShapeModel[] = positioned.nodes.map((node) => {
    const id = nextId++;
    shapeIds.set(node.id, id);
    const rect = toVisioRect(node, pageHeightPx);
    return {
      id,
      mermaidId: node.id,
      prototype: mapPrototype(node.shape),
      text: node.text,
      ...rect,
      style: node.style,
    };
  });

  const labels: VisioLabelModel[] = [];
  const connectors: VisioConnectorModel[] = positioned.edges.map((edge) => {
    const fromShapeId = shapeIds.get(edge.from);
    const toShapeId = shapeIds.get(edge.to);
    if (!fromShapeId || !toShapeId) {
      throw new Error(`Connector ${edge.id} references missing shape`);
    }

    const points = edge.sections?.flatMap((section) => {
      const rawPoints = [
        section.startPoint,
        ...(section.bendPoints ?? []),
        section.endPoint,
      ].filter((point): point is { x: number; y: number } => Boolean(point));
      return rawPoints.map((point) => pointToVisio(point, pageHeightPx));
    });

    const connector: VisioConnectorModel = {
      id: nextId++,
      edgeId: edge.id,
      fromShapeId,
      toShapeId,
      arrow: edge.arrow,
      line: edge.line,
      points,
    };

    if (edge.text) {
      const labelWidth = Math.max(0.75, edge.text.length * 0.09);
      const labelHeight = 0.25;
      const labelPoint = edge.labelPosition
        ? pointToVisio({
            x: edge.labelPosition.x + labelWidth * pxPerInch / 2,
            y: edge.labelPosition.y + labelHeight * pxPerInch / 2,
          }, pageHeightPx)
        : labelAnchor(points, labelWidth, labelHeight);
      labels.push({
        id: nextId++,
        edgeId: edge.id,
        text: edge.text,
        pinX: labelPoint.x,
        pinY: labelPoint.y,
        width: labelWidth,
        height: labelHeight,
      });
    }

    return connector;
  });

  const basePageWidth = pageWidthPx / pxPerInch;
  const basePageHeight = pageHeightPx / pxPerInch;
  const right = Math.max(
    ...shapes.map((shape) => shape.pinX + shape.width / 2),
    ...labels.map((label) => label.pinX + label.width / 2),
    basePageWidth - 1,
  );
  const top = Math.max(
    ...shapes.map((shape) => shape.pinY + shape.height / 2),
    ...labels.map((label) => label.pinY + label.height / 2),
    basePageHeight - 1,
  );

  return {
    page: {
      width: Math.max(basePageWidth, right + 1),
      height: Math.max(basePageHeight, top + 1),
    },
    shapes,
    connectors,
    labels,
  };
}

function labelAnchor(
  points: Array<{ x: number; y: number }> | undefined,
  labelWidth: number,
  labelHeight: number,
): { x: number; y: number } {
  if (!points || points.length === 0) {
    return { x: 0, y: 0 };
  }

  const segments = points.slice(1).map((point, index) => {
    const previous = points[index] ?? point;
    const length = Math.hypot(point.x - previous.x, point.y - previous.y);
    return { previous, point, length };
  });
  const totalLength = segments.reduce((sum, segment) => sum + segment.length, 0);
  if (totalLength === 0) {
    return points[0] ?? { x: 0, y: 0 };
  }

  let remaining = totalLength / 2;
  for (const segment of segments) {
    if (remaining <= segment.length) {
      const ratio = segment.length === 0 ? 0 : remaining / segment.length;
      const anchor = {
        x: segment.previous.x + (segment.point.x - segment.previous.x) * ratio,
        y: segment.previous.y + (segment.point.y - segment.previous.y) * ratio,
      };
      return offsetLabel(anchor, segment.previous, segment.point, labelWidth, labelHeight);
    }
    remaining -= segment.length;
  }

  return points.at(-1) ?? { x: 0, y: 0 };
}

function offsetLabel(
  anchor: { x: number; y: number },
  start: { x: number; y: number },
  end: { x: number; y: number },
  labelWidth: number,
  labelHeight: number,
): { x: number; y: number } {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const gap = 0.08;

  if (Math.abs(dx) < Math.abs(dy)) {
    return { x: anchor.x + labelWidth / 2 + gap, y: anchor.y };
  }
  return { x: anchor.x, y: anchor.y + labelHeight / 2 + gap };
}

function mapPrototype(shape: string): VisioPrototypeName {
  switch (shape) {
    case 'decision':
    case 'startEnd':
    case 'database':
    case 'data':
    case 'predefinedProcess':
    case 'circle':
    case 'cloud':
    case 'hexagon':
      return shape;
    default:
      return 'process';
  }
}

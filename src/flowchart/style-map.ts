import type { FlowchartStyle } from '../shared/types.js';

export function parseStyleDeclarations(declarations: string): FlowchartStyle {
  const style: FlowchartStyle = {};

  for (const part of declarations.split(',')) {
    const [rawKey, ...rawValue] = part.split(':');
    const key = rawKey?.trim();
    const value = rawValue.join(':').trim();
    if (!key || !value) {
      continue;
    }

    if (key === 'fill') {
      style.fill = value;
    } else if (key === 'stroke') {
      style.stroke = value;
    } else if (key === 'stroke-width') {
      const parsed = Number.parseFloat(value);
      if (Number.isFinite(parsed)) {
        style.strokeWidth = parsed;
      }
    } else if (key === 'color') {
      style.textColor = value;
    }
  }

  return style;
}

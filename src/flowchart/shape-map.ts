import type { MermaidNodeShape } from '../shared/types.js';

export function mapShape(rawShape: string | undefined): MermaidNodeShape {
  switch (rawShape) {
    case 'process':
    case 'startEnd':
    case 'decision':
    case 'database':
    case 'data':
    case 'predefinedProcess':
    case 'circle':
      return rawShape;
    case undefined:
      return 'process';
    default:
      return 'unknown';
  }
}

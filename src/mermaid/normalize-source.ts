import type { Direction } from '../shared/types.js';

export function normalizeDirection(direction: string): Direction {
  const upper = direction.toUpperCase();
  if (upper === 'TB') {
    return 'TD';
  }
  if (upper === 'TD' || upper === 'BT' || upper === 'LR' || upper === 'RL') {
    return upper;
  }
  throw new Error(`Unsupported flowchart direction: ${direction}`);
}

export function stripCodeFence(source: string): string {
  const trimmed = source.trim();
  if (!trimmed.startsWith('```')) {
    return source;
  }
  return trimmed
    .replace(/^```(?:mermaid)?\s*/i, '')
    .replace(/\s*```$/, '');
}

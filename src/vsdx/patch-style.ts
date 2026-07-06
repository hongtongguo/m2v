import type { FlowchartStyle } from '../shared/types.js';

export function normalizeStyle(style: FlowchartStyle | undefined): FlowchartStyle {
  return style ?? {};
}

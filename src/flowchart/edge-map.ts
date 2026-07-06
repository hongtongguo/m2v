import type { FlowchartEdge } from '../shared/types.js';

export function mapEdgeOperator(
  operator: string,
): Pick<FlowchartEdge, 'arrow' | 'line'> {
  switch (operator) {
    case '---':
      return { arrow: 'none', line: 'normal' };
    case '-.->':
      return { arrow: 'end', line: 'dotted' };
    case '==>':
      return { arrow: 'end', line: 'thick' };
    case '<-->':
      return { arrow: 'both', line: 'normal' };
    default:
      return { arrow: 'end', line: 'normal' };
  }
}

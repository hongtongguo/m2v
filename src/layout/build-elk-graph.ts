import type { ElkNode } from 'elkjs/lib/elk-api.js';
import type { Direction, FlowchartExtract } from '../shared/types.js';
import { measureTextBox } from './measure-text.js';

export function elkDirection(direction: Direction): 'DOWN' | 'UP' | 'RIGHT' | 'LEFT' {
  switch (direction) {
    case 'BT':
      return 'UP';
    case 'LR':
      return 'RIGHT';
    case 'RL':
      return 'LEFT';
    default:
      return 'DOWN';
  }
}

export function buildElkGraph(flowchart: FlowchartExtract): ElkNode {
  // ELK can route edges whose source is declared after their target. Dropping
  // those edges makes ELK place the nodes without reserving room for the edge
  // label, which causes labels to overlap nodes. Only self edges need the
  // fallback router.
  const layoutEdges = flowchart.edges.filter((edge) => edge.from !== edge.to);

  return {
    id: 'root',
    layoutOptions: {
      'elk.algorithm': 'layered',
      'elk.direction': elkDirection(flowchart.direction),
      'elk.edgeRouting': 'ORTHOGONAL',
      'elk.spacing.nodeNode': '50',
      'elk.layered.spacing.nodeNodeBetweenLayers': '80',
    },
    children: flowchart.nodes.map((node) => {
      const measured = measureTextBox(node.text);
      const size = node.shape === 'circle' && !node.text
        ? { width: 24, height: 24 }
        : measured;
      return { id: node.id, ...size };
    }),
    edges: layoutEdges.map((edge) => ({
      id: edge.id,
      sources: [edge.from],
      targets: [edge.to],
      labels: edge.text ? [{ text: edge.text, width: measureTextBox(edge.text).width, height: 24 }] : [],
    })),
  };
}

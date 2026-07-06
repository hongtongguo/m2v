import ELK from 'elkjs/lib/elk.bundled.js';
import type { ElkExtendedEdge, ElkNode } from 'elkjs/lib/elk-api.js';
import type {
  FlowchartExtract,
  PositionedEdge,
  PositionedFlowchart,
  PositionedNode,
} from '../shared/types.js';
import { LayoutError } from '../shared/errors.js';
import { buildElkGraph } from './build-elk-graph.js';
import { measureTextBox } from './measure-text.js';

export async function runElkLayout(flowchart: FlowchartExtract): Promise<PositionedFlowchart> {
  const ElkConstructor = ELK as unknown as new () => { layout(graph: ElkNode): Promise<ElkNode> };
  const elk = new ElkConstructor();
  const elkInput = buildElkGraph(flowchart);

  let elkOutput: ElkNode;
  try {
    elkOutput = await elk.layout(elkInput);
  } catch (error) {
    throw new LayoutError(error instanceof Error ? error.message : String(error), {
      cause: error,
    });
  }

  const positioned = positionedFromElk(flowchart, elkOutput);
  if (
    flowchart.direction === 'BT'
    || ((flowchart.direction === 'LR' || flowchart.direction === 'RL') && positioned.bounds.width > 2200)
  ) {
    const verticalFlowchart: FlowchartExtract = { ...flowchart, direction: 'TD' };
    const verticalInput = buildElkGraph(verticalFlowchart);
    const verticalOutput = await elk.layout(verticalInput);
    return positionedFromElk(verticalFlowchart, verticalOutput);
  }
  return positioned;
}

export function positionedFromElk(
  flowchart: FlowchartExtract,
  elkOutput: ElkNode,
): PositionedFlowchart {
  const elkNodes = new Map((elkOutput.children ?? []).map((node) => [node.id, node]));

  const nodes: PositionedNode[] = flowchart.nodes.map((node) => {
    const size = measureTextBox(node.text);
    const elkNode = elkNodes.get(node.id);
    return {
      ...node,
      x: elkNode?.x ?? 0,
      y: elkNode?.y ?? 0,
      width: elkNode?.width ?? size.width,
      height: elkNode?.height ?? size.height,
    };
  });
  const positionedNodeMap = new Map(nodes.map((node) => [node.id, node]));

  const edgeMap = new Map((elkOutput.edges ?? []).map((edge) => [edge.id, edge]));
  const edges: PositionedEdge[] = flowchart.edges.map((edge) => {
    const elkEdge = edgeMap.get(edge.id) as ElkExtendedEdge | undefined;
    const label = elkEdge?.labels?.[0];
    const sections = elkEdge?.sections?.map((section) => ({
      startPoint: section.startPoint,
      endPoint: section.endPoint,
      bendPoints: section.bendPoints,
    })) ?? routeFallbackEdge(
      positionedNodeMap.get(edge.from),
      positionedNodeMap.get(edge.to),
      flowchart.direction,
    );

    return {
      ...edge,
      sections,
      labelPosition:
        label?.x !== undefined && label.y !== undefined ? { x: label.x, y: label.y } : undefined,
    };
  });

  const maxX = Math.max(...nodes.map((node) => node.x + node.width), elkOutput.width ?? 0, 0);
  const maxY = Math.max(...nodes.map((node) => node.y + node.height), elkOutput.height ?? 0, 0);
  const minX = Math.min(...nodes.map((node) => node.x), 0);
  const minY = Math.min(...nodes.map((node) => node.y), 0);

  return {
    direction: flowchart.direction,
    nodes,
    edges,
    subgraphs: flowchart.subgraphs,
    bounds: {
      x: minX,
      y: minY,
      width: maxX - minX,
      height: maxY - minY,
    },
    warnings: flowchart.warnings,
  };
}

function routeFallbackEdge(
  from: PositionedNode | undefined,
  to: PositionedNode | undefined,
  direction: FlowchartExtract['direction'],
): PositionedEdge['sections'] | undefined {
  if (!from || !to) {
    return undefined;
  }

  const fromCenter = { x: from.x + from.width / 2, y: from.y + from.height / 2 };
  const toCenter = { x: to.x + to.width / 2, y: to.y + to.height / 2 };
  const vertical = direction === 'TD' || direction === 'BT';
  const forward = vertical
    ? (direction === 'BT' ? toCenter.y < fromCenter.y : toCenter.y > fromCenter.y)
    : (direction === 'RL' ? toCenter.x < fromCenter.x : toCenter.x > fromCenter.x);

  if (vertical && forward) {
    const startPoint = { x: fromCenter.x, y: direction === 'BT' ? from.y : from.y + from.height };
    const endPoint = { x: toCenter.x, y: direction === 'BT' ? to.y + to.height : to.y };
    const midY = startPoint.y + (endPoint.y - startPoint.y) / 2;
    return [{
      startPoint,
      endPoint,
      bendPoints: [{ x: startPoint.x, y: midY }, { x: endPoint.x, y: midY }],
    }];
  }

  if (!vertical && forward) {
    const startPoint = { x: direction === 'RL' ? from.x : from.x + from.width, y: fromCenter.y };
    const endPoint = { x: direction === 'RL' ? to.x + to.width : to.x, y: toCenter.y };
    const midX = startPoint.x + (endPoint.x - startPoint.x) / 2;
    return [{
      startPoint,
      endPoint,
      bendPoints: [{ x: midX, y: startPoint.y }, { x: midX, y: endPoint.y }],
    }];
  }

  if (vertical) {
    const sideX = Math.min(from.x, to.x) - 120;
    const startPoint = { x: from.x, y: fromCenter.y };
    const endPoint = { x: to.x, y: toCenter.y };
    return [{
      startPoint,
      endPoint,
      bendPoints: [{ x: sideX, y: startPoint.y }, { x: sideX, y: endPoint.y }],
    }];
  }

  const sideY = Math.min(from.y, to.y) - 120;
  const startPoint = { x: fromCenter.x, y: from.y };
  const endPoint = { x: toCenter.x, y: to.y };
  return [{
    startPoint,
    endPoint,
    bendPoints: [{ x: startPoint.x, y: sideY }, { x: endPoint.x, y: sideY }],
  }];
}

function wrappedHorizontalLayout(flowchart: FlowchartExtract): PositionedFlowchart {
  const columns = 4;
  const columnWidth = 340;
  const rowHeight = 170;
  const marginX = 120;
  const marginY = 130;
  const order = new Map(flowchart.nodes.map((node, index) => [node.id, index]));
  const nodes: PositionedNode[] = flowchart.nodes.map((node, index) => {
    const size = measureTextBox(node.text);
    const row = Math.floor(index / columns);
    const columnInRow = index % columns;
    const visualColumn = row % 2 === 0 ? columnInRow : columns - 1 - columnInRow;
    const x = flowchart.direction === 'RL'
      ? (columns - 1 - visualColumn) * columnWidth
      : visualColumn * columnWidth;
    return {
      ...node,
      x: x + marginX,
      y: row * rowHeight + marginY,
      width: size.width,
      height: size.height,
    };
  });
  const nodeMap = new Map(nodes.map((node) => [node.id, node]));
  const nodeBottom = Math.max(...nodes.map((node) => node.y + node.height), 0);

  const edges: PositionedEdge[] = flowchart.edges.map((edge, index) => {
    const fromOrder = order.get(edge.from) ?? 0;
    const toOrder = order.get(edge.to) ?? 0;
    return {
      ...edge,
      sections: routeWrappedEdge(
        nodeMap.get(edge.from),
        nodeMap.get(edge.to),
        Math.abs(toOrder - fromOrder),
        index,
        60,
        nodeBottom + 90,
      ),
    };
  });

  const maxX = Math.max(...nodes.map((node) => node.x + node.width), 0);
  const maxY = nodeBottom + 140;

  return {
    direction: flowchart.direction,
    nodes,
    edges,
    subgraphs: flowchart.subgraphs,
    bounds: {
      x: 0,
      y: 0,
      width: maxX,
      height: maxY,
    },
    warnings: flowchart.warnings,
  };
}

function routeWrappedEdge(
  from: PositionedNode | undefined,
  to: PositionedNode | undefined,
  orderDistance = 1,
  edgeIndex = 0,
  topLane = 60,
  bottomLane = 600,
): PositionedEdge['sections'] | undefined {
  if (!from || !to) {
    return undefined;
  }

  const fromCenter = { x: from.x + from.width / 2, y: from.y + from.height / 2 };
  const toCenter = { x: to.x + to.width / 2, y: to.y + to.height / 2 };
  const dx = toCenter.x - fromCenter.x;
  const dy = toCenter.y - fromCenter.y;

  if (orderDistance > 1) {
    const useTopLane = edgeIndex % 2 === 0;
    const lane = useTopLane ? topLane - (edgeIndex % 3) * 24 : bottomLane + (edgeIndex % 3) * 24;
    const startPoint = { x: fromCenter.x, y: useTopLane ? from.y : from.y + from.height };
    const endPoint = { x: toCenter.x, y: useTopLane ? to.y : to.y + to.height };
    return [{
      startPoint,
      endPoint,
      bendPoints: [
        { x: startPoint.x, y: lane },
        { x: endPoint.x, y: lane },
      ],
    }];
  }

  if (Math.abs(dx) >= Math.abs(dy)) {
    const startPoint = { x: dx >= 0 ? from.x + from.width : from.x, y: fromCenter.y };
    const endPoint = { x: dx >= 0 ? to.x : to.x + to.width, y: toCenter.y };
    const midX = startPoint.x + (endPoint.x - startPoint.x) / 2;
    return [{
      startPoint,
      endPoint,
      bendPoints: [{ x: midX, y: startPoint.y }, { x: midX, y: endPoint.y }],
    }];
  }

  const startPoint = { x: fromCenter.x, y: dy >= 0 ? from.y + from.height : from.y };
  const endPoint = { x: toCenter.x, y: dy >= 0 ? to.y : to.y + to.height };
  const midY = startPoint.y + (endPoint.y - startPoint.y) / 2;
  return [{
    startPoint,
    endPoint,
    bendPoints: [{ x: startPoint.x, y: midY }, { x: endPoint.x, y: midY }],
  }];
}

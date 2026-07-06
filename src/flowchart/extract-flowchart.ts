import type {
  ConversionWarning,
  FlowchartEdge,
  FlowchartExtract,
  FlowchartNode,
  FlowchartStyle,
  FlowchartSubgraph,
  ParseResult,
} from '../shared/types.js';
import type {
  InternalFlowchartAst,
  InternalNodeRef,
} from '../mermaid/parse-flowchart.js';
import { mapEdgeOperator } from './edge-map.js';
import { normalizeText } from './normalize-text.js';
import { mapShape } from './shape-map.js';
import { parseStyleDeclarations } from './style-map.js';

export function extractFlowchart(parseResult: ParseResult): FlowchartExtract {
  const ast = parseResult.ast as InternalFlowchartAst;
  if (!ast || ast.kind !== 'mmd2vsdx-flowchart') {
    throw new Error('Unsupported AST shape for flowchart extraction');
  }

  const nodes = new Map<string, FlowchartNode>();
  const edges: FlowchartEdge[] = [];
  const styles = new Map<string, FlowchartStyle>();
  const subgraphs: FlowchartSubgraph[] = [];
  const subgraphStack: FlowchartSubgraph[] = [];
  const warnings: ConversionWarning[] = [...parseResult.warnings];

  const ensureNode = (ref: InternalNodeRef): FlowchartNode => {
    const existing = nodes.get(ref.id);
    const shape = mapShape(ref.rawShape);
    const text = normalizeText(ref.text, ref.id);

    if (existing) {
      if (ref.text && existing.text === existing.id) {
        existing.text = text;
      }
      if (ref.rawShape) {
        existing.shape = shape === 'unknown' ? 'process' : shape;
      }
      return existing;
    }

    if (shape === 'unknown') {
      warnings.push({
        code: 'UNKNOWN_NODE_SHAPE',
        message: `Unknown Mermaid node shape for ${ref.id}; using process.`,
        nodeId: ref.id,
      });
    }

    const node: FlowchartNode = {
      id: ref.id,
      text,
      shape: shape === 'unknown' ? 'process' : shape,
    };
    nodes.set(ref.id, node);

    for (const subgraph of subgraphStack) {
      if (!subgraph.nodeIds.includes(ref.id)) {
        subgraph.nodeIds.push(ref.id);
      }
    }

    return node;
  };

  for (const statement of ast.statements) {
    if (statement.type === 'node') {
      ensureNode(statement.node);
    } else if (statement.type === 'edge') {
      ensureNode(statement.from);
      ensureNode(statement.to);
      const mapped = mapEdgeOperator(statement.operator);
      edges.push({
        id: `edge_${edges.length + 1}`,
        from: statement.from.id,
        to: statement.to.id,
        text: statement.label,
        ...mapped,
      });
    } else if (statement.type === 'style') {
      styles.set(statement.nodeId, parseStyleDeclarations(statement.declarations));
    } else if (statement.type === 'subgraph') {
      const subgraph = {
        id: statement.id,
        text: statement.text,
        nodeIds: [],
      };
      subgraphs.push(subgraph);
      subgraphStack.push(subgraph);
      warnings.push({
        code: 'SUBGRAPH_CONTAINER_NOT_RENDERED',
        message: `Subgraph ${statement.id} is preserved but not rendered as a container.`,
      });
    } else if (statement.type === 'end') {
      subgraphStack.pop();
    }
  }

  for (const [nodeId, style] of styles) {
    const node = nodes.get(nodeId);
    if (node) {
      node.style = style;
    }
  }

  return {
    direction: parseResult.normalizedDirection,
    nodes: Array.from(nodes.values()),
    edges,
    subgraphs,
    warnings,
  };
}

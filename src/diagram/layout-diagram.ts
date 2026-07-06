import { runElkLayout } from '../layout/run-elk-layout.js';
import type { FlowchartEdge, FlowchartExtract, FlowchartNode, PositionedFlowchart } from '../shared/types.js';
import type { DiagramIR, MindmapNodeIR, PositionedDiagram, SequenceDiagramIR } from './types.js';

export async function layoutDiagram(diagram: DiagramIR): Promise<PositionedDiagram> {
  if (diagram.type === 'flowchart') return { ...await runElkLayout(diagram.value), diagramType: 'flowchart' };
  if (diagram.type === 'sequenceDiagram') return layoutSequence(diagram.value);
  const graph = toFlowchart(diagram);
  return { ...await runElkLayout(graph), diagramType: diagram.type };
}

function layoutSequence(sequence: SequenceDiagramIR): PositionedDiagram {
  const margin = 80;
  const gap = 260;
  const headerY = 40;
  const headerWidth = 150;
  const headerHeight = 50;
  const rowHeight = 62;
  const firstRowY = 150;
  const statementRows = sequence.statements.filter((s) => s.type !== 'fragment' || s.boundary !== 'end');
  const bottomY = firstRowY + Math.max(1, statementRows.length) * rowHeight + 70;
  const participantX = new Map(sequence.participants.map((p, i) => [p.id, margin + i * gap]));
  const nodes: PositionedFlowchart['nodes'] = [];
  const edges: PositionedFlowchart['edges'] = [];

  for (const p of sequence.participants) {
    const x = participantX.get(p.id)!;
    nodes.push({ id: p.id, text: p.text, shape: p.kind === 'actor' ? 'circle' : 'process', x, y: headerY, width: headerWidth, height: headerHeight, style: { fill: '#e8f3ff', stroke: '#245b8a' } });
    nodes.push({ id: `${p.id}-bottom`, text: p.text, shape: p.kind === 'actor' ? 'circle' : 'process', x, y: bottomY, width: headerWidth, height: headerHeight, style: { fill: '#e8f3ff', stroke: '#245b8a' } });
    const cx = x + headerWidth / 2;
    edges.push({ id: `lifeline-${p.id}`, from: p.id, to: `${p.id}-bottom`, arrow: 'none', line: 'dotted', sections: [{ startPoint: { x: cx, y: headerY + headerHeight }, endPoint: { x: cx, y: bottomY } }] });
  }

  let row = 0;
  for (const statement of sequence.statements) {
    if (statement.type === 'fragment' && statement.boundary === 'end') continue;
    const y = firstRowY + row++ * rowHeight;
    if (statement.type === 'message') {
      const fromX = participantX.get(statement.from)! + headerWidth / 2;
      const toX = participantX.get(statement.to)! + headerWidth / 2;
      const self = statement.from === statement.to;
      edges.push({ id: statement.id, from: statement.from, to: statement.to, text: `${statement.sequenceNumber ? `${statement.sequenceNumber}. ` : ''}${statement.text}`, arrow: statement.arrow, line: statement.line === 'dotted' ? 'dotted' : 'normal', sections: [{ startPoint: { x: fromX, y }, endPoint: { x: self ? fromX : toX, y: self ? y + 32 : y }, bendPoints: self ? [{ x: fromX + 80, y }, { x: fromX + 80, y: y + 32 }] : undefined }] });
    } else if (statement.type === 'note') {
      const centers = statement.participants.map((p) => participantX.get(p)! + headerWidth / 2);
      const min = Math.min(...centers); const max = Math.max(...centers);
      nodes.push({ id: statement.id, text: statement.text, shape: 'process', x: min - 70, y: y - 20, width: Math.max(140, max - min + 140), height: 42, style: { fill: '#fff7cc', stroke: '#c49a00' } });
    } else if (statement.type === 'activation') {
      const x = participantX.get(statement.participant)! + headerWidth / 2 - 8;
      nodes.push({ id: statement.id, text: statement.active ? '+' : '-', shape: 'predefinedProcess', x, y: y - 18, width: 16, height: 42, style: { fill: '#e6f4ea', stroke: '#287a3d' } });
    } else if (statement.type === 'fragment') {
      nodes.push({ id: statement.id, text: `${statement.kind}${statement.label ? `: ${statement.label}` : ''}`, shape: 'process', x: margin - 30, y: y - 20, width: Math.max(220, (sequence.participants.length - 1) * gap + headerWidth + 60), height: 42, style: { fill: '#f1ecff', stroke: '#6a48a8' } });
    }
  }

  const width = margin * 2 + Math.max(0, sequence.participants.length - 1) * gap + headerWidth;
  return { diagramType: 'sequenceDiagram', direction: 'LR', nodes, edges, subgraphs: [], bounds: { x: 0, y: 0, width, height: bottomY + headerHeight + 50 }, warnings: sequence.warnings };
}

function toFlowchart(diagram: Exclude<DiagramIR, { type: 'flowchart' }>): FlowchartExtract {
  const nodes: FlowchartNode[] = [];
  const edges: FlowchartEdge[] = [];
  const node = (id: string, text: string, shape: FlowchartNode['shape'] = 'process', style?: FlowchartNode['style']) => nodes.push({ id, text, shape, style });
  const edge = (id: string, from: string, to: string, text?: string, arrow: FlowchartEdge['arrow'] = 'end', line: FlowchartEdge['line'] = 'normal') => edges.push({ id, from, to, text, arrow, line });

  switch (diagram.type) {
    case 'sequenceDiagram': {
      for (const p of diagram.value.participants) node(p.id, `${p.kind === 'actor' ? 'Actor: ' : ''}${p.text}`, p.kind === 'actor' ? 'circle' : 'process', { fill: '#e8f3ff', stroke: '#245b8a' });
      for (const statement of diagram.value.statements) {
        if (statement.type === 'message') edge(statement.id, statement.from, statement.to, `${statement.sequenceNumber ? `${statement.sequenceNumber}. ` : ''}${statement.text}`, statement.arrow, statement.line === 'dotted' ? 'dotted' : 'normal');
        if (statement.type === 'note') node(statement.id, `Note: ${statement.text}`, 'process', { fill: '#fff7cc', stroke: '#c49a00' });
        if (statement.type === 'note') statement.participants.forEach((p, i) => edge(`${statement.id}-${i}`, p, statement.id, undefined, 'none', 'dotted'));
        if (statement.type === 'activation') node(statement.id, `${statement.active ? 'activate' : 'deactivate'} ${statement.participant}`, 'predefinedProcess', { fill: '#e6f4ea', stroke: '#287a3d' });
        if (statement.type === 'activation') edge(`${statement.id}-edge`, statement.participant, statement.id, undefined, 'none', 'dotted');
        if (statement.type === 'fragment' && statement.boundary !== 'end') node(statement.id, `${statement.kind}${statement.label ? `: ${statement.label}` : ''}`, 'process', { fill: '#f1ecff', stroke: '#6a48a8' });
      }
      return { direction: 'LR', nodes, edges, subgraphs: [], warnings: diagram.value.warnings };
    }
    case 'erDiagram': {
      for (const entity of diagram.value.entities) node(entity.id, [entity.text, ...entity.attributes.map((a) => `${a.type}  ${a.name}${a.keys.length ? `  ${a.keys.join(',')}` : ''}`)].join('\n'), 'predefinedProcess', { fill: '#f5f9ff', stroke: '#315c88' });
      for (const r of diagram.value.relationships) edge(r.id, r.from, r.to, `${r.fromCardinality} ${r.text ?? ''} ${r.toCardinality}`.trim(), 'none', r.identifying ? 'normal' : 'dotted');
      return { direction: diagram.value.direction, nodes, edges, subgraphs: [], warnings: diagram.value.warnings };
    }
    case 'architecture-beta': {
      for (const group of diagram.value.groups) { node(group.id, `Group\n${group.icon ? `${group.icon}\n` : ''}${group.text}`, 'predefinedProcess', { fill: '#f0f0f0', stroke: '#666666' }); if (group.parentId) edge(`contains-${group.parentId}-${group.id}`, group.parentId, group.id, 'contains', 'none', 'dotted'); }
      for (const service of diagram.value.services) { node(service.id, `${service.icon ? `${service.icon}\n` : ''}${service.text}`, 'process', { fill: '#e9f5ff', stroke: '#21618c' }); if (service.parentId) edge(`contains-${service.parentId}-${service.id}`, service.parentId, service.id, 'contains', 'none', 'dotted'); }
      for (const junction of diagram.value.junctions) { node(junction.id, '', 'circle', { fill: '#333333', stroke: '#111111', textColor: '#ffffff' }); if (junction.parentId) edge(`contains-${junction.parentId}-${junction.id}`, junction.parentId, junction.id, undefined, 'none', 'dotted'); }
      for (const e of diagram.value.edges) edge(e.id, e.from, e.to, undefined, e.arrow === 'both' ? 'both' : e.arrow === 'none' ? 'none' : 'end');
      return { direction: 'LR', nodes, edges, subgraphs: [], warnings: diagram.value.warnings };
    }
    case 'mindmap': {
      const mindmapShape = (shape: string): FlowchartNode['shape'] => ({ circle: 'circle', bang: 'decision', rounded: 'startEnd', cloud: 'cloud', hexagon: 'hexagon' })[shape] as FlowchartNode['shape'] ?? 'process';
      const walk = (n: MindmapNodeIR, parent?: MindmapNodeIR) => { node(n.id, `${n.icon ? `${n.icon} ` : ''}${n.text}`, mindmapShape(n.shape), { fill: n.level === 0 ? '#ffe0b2' : '#eef5ff', stroke: '#506784' }); if (parent) edge(`mind-${parent.id}-${n.id}`, parent.id, n.id, undefined, 'none'); n.children.forEach((child) => walk(child, n)); }; walk(diagram.value.root);
      return { direction: 'LR', nodes, edges, subgraphs: [], warnings: diagram.value.warnings };
    }
    case 'pie': {
      const palette = ['#4e79a7', '#f28e2b', '#e15759', '#76b7b2', '#59a14f', '#edc948', '#b07aa1', '#ff9da7'];
      if (diagram.value.title) node('pie-title', diagram.value.title, 'startEnd', { fill: '#ffffff', stroke: '#444444' });
      diagram.value.sections.forEach((s, i) => { const id = `pie-${s.id}`; node(id, `${s.label}: ${diagram.value.showData ? `${s.value} / ` : ''}${formatPercent(s.percent)}`, 'process', { fill: palette[i % palette.length], stroke: '#ffffff', textColor: '#ffffff' }); if (i > 0) edge(`pie-order-${i}`, `pie-${diagram.value.sections[i - 1]!.id}`, id, undefined, 'none'); else if (diagram.value.title) edge('pie-title-edge', 'pie-title', id, undefined, 'none'); });
      return { direction: 'TD', nodes, edges, subgraphs: [], warnings: diagram.value.warnings };
    }
  }
}

function formatPercent(percent: number): string {
  if (percent === 0) return '0.0%';
  if (percent < 0.000001) return '<0.000001%';
  if (percent < 0.1) return `${percent.toFixed(6).replace(/0+$/, '').replace(/\.$/, '')}%`;
  return `${percent.toFixed(1)}%`;
}

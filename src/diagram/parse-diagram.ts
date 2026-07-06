import { parse as parseArchitecture } from '@mermaid-js/parser';
import { parseAsync, parseErDiagram, parsePie } from 'mermaid-ast';
import { extractFlowchart } from '../flowchart/extract-flowchart.js';
import { parseMermaidFlowchart } from '../mermaid/parse-flowchart.js';
import { MermaidParseError, UnsupportedDiagramError } from '../shared/errors.js';
import type { ConversionWarning } from '../shared/types.js';
import { normalizeSourceWithMap } from './normalize-source.js';
import type { ArchitectureDiagramIR, DiagramIR, ErDiagramIR, MindmapNodeIR, SequenceDiagramIR, SequenceParticipant, SequenceStatement, SupportedDiagramType } from './types.js';

export async function parseMermaidDiagram(source: string): Promise<DiagramIR> {
  const document = normalizeSourceWithMap(source);
  const header = document.normalized.split(/\n/).map((line) => line.trim()).find((line) => line && !line.startsWith('%%'))?.split(/\s+/)[0] ?? 'unknown';
  const type = header === 'graph' || header === 'flowchart' ? 'flowchart' : header as SupportedDiagramType;
  try {
    switch (type) {
      case 'flowchart': {
        const value = extractFlowchart(parseMermaidFlowchart(document.normalized));
        value.warnings.unshift(...document.warnings);
        return { type, value };
      }
      case 'sequenceDiagram': return { type, value: parseSequence(document.normalized, document.warnings) };
      case 'erDiagram': return { type, value: parseEr(document.normalized, document.warnings) };
      case 'architecture-beta': return { type, value: await parseArchitectureAdapter(document.normalized, document.warnings) };
      case 'mindmap': return { type, value: await parseMindmap(document.normalized, document.warnings) };
      case 'pie': return { type, value: await parsePieAdapter(document.normalized, document.warnings) };
      default: throw new UnsupportedDiagramError(header);
    }
  } catch (error) {
    if (error instanceof UnsupportedDiagramError || error instanceof MermaidParseError) throw error;
    throw new MermaidParseError(error instanceof Error ? error.message : String(error));
  }
}

function parseSequence(source: string, baseWarnings: ConversionWarning[]): SequenceDiagramIR {
  const participants: SequenceParticipant[] = [];
  const statements: SequenceStatement[] = [];
  const ids = new Set<string>();
  let counter = 0;
  let autonumber = false;
  let number = 1;
  const ensure = (id: string, text = id, kind: 'participant' | 'actor' = 'participant') => {
    if (!ids.has(id)) { ids.add(id); participants.push({ id, text, kind }); }
  };
  for (const [index, raw] of source.split('\n').entries()) {
    const line = raw.trim();
    if (!line || line.startsWith('%%') || /^sequenceDiagram\b/i.test(line)) continue;
    let match = /^(participant|actor)\s+([^\s]+)(?:\s+as\s+(.+))?$/i.exec(line);
    if (match) { ensure(match[2]!, match[3]?.trim() ?? match[2]!, match[1]!.toLowerCase() as 'participant' | 'actor'); continue; }
    if (/^autonumber\b/i.test(line)) { autonumber = true; continue; }
    match = /^Note\s+(left of|right of|over)\s+([^:]+):\s*(.*)$/i.exec(line);
    if (match) {
      const ps = match[2]!.split(',').map((x) => x.trim()); ps.forEach((p) => ensure(p));
      statements.push({ type: 'note', id: `note-${++counter}`, participants: ps, placement: match[1]!.startsWith('left') ? 'left' : match[1]!.startsWith('right') ? 'right' : 'over', text: match[3]! }); continue;
    }
    match = /^(activate|deactivate)\s+([^\s]+)$/i.exec(line);
    if (match) { ensure(match[2]!); statements.push({ type: 'activation', id: `activation-${++counter}`, participant: match[2]!, active: match[1]!.toLowerCase() === 'activate' }); continue; }
    match = /^(loop|alt|opt|par|critical|break|rect|else|and|option)\b\s*(.*)$/i.exec(line);
    if (match) { statements.push({ type: 'fragment', id: `fragment-${++counter}`, kind: match[1]!.toLowerCase(), label: match[2]!, boundary: /^(else|and|option)$/i.test(match[1]!) ? 'section' : 'start' }); continue; }
    if (/^end$/i.test(line)) { statements.push({ type: 'fragment', id: `fragment-${++counter}`, kind: 'end', label: '', boundary: 'end' }); continue; }
    match = /^(.+?)(-->>|->>|-->|->|--x|-x|--\)|-\))([+-])?\s*([^:]+):\s*(.*)$/.exec(line);
    if (match) {
      const [, from, op, modifier, toRaw, text] = match; const to = toRaw!.trim(); ensure(from!); ensure(to);
      statements.push({ type: 'message', id: `message-${++counter}`, from: from!, to, text: text!, line: op!.startsWith('--') ? 'dotted' : 'solid', arrow: op!.includes('x') ? 'cross' : op!.includes(')') || op!.endsWith('>') && !op!.endsWith('>>') ? 'open' : 'end', sequenceNumber: autonumber ? String(number++) : undefined });
      if (modifier === '+') statements.push({ type: 'activation', id: `activation-${++counter}`, participant: to, active: true });
      if (modifier === '-') statements.push({ type: 'activation', id: `activation-${++counter}`, participant: from!, active: false });
      continue;
    }
    if (/^(box|create|destroy|link|links|properties|details)\b/i.test(line)) continue;
    throw new Error(`line ${index + 1}: unsupported sequence statement: ${line}`);
  }
  if (participants.length === 0) throw new Error('sequenceDiagram has no participants');
  return { participants, statements, warnings: [...baseWarnings] };
}

function parseEr(source: string, warnings: ConversionWarning[]): ErDiagramIR {
  const ast = parseErDiagram(source) as any;
  const entities = [...ast.entities.entries()].map(([id, entity]: [string, any]) => ({ id, text: entity.alias ?? entity.name, attributes: (entity.attributes ?? []).map((a: any) => ({ type: a.type, name: a.name, keys: a.keys ?? [], comment: a.comment })) }));
  if (entities.length === 0) throw new Error('erDiagram has no entities');
  const card = (value: string) => ({ ZERO_OR_ONE: 'zeroOrOne', ONLY_ONE: 'one', ZERO_OR_MORE: 'zeroOrMore', ONE_OR_MORE: 'oneOrMore' } as Record<string, string>)[value] ?? value;
  return { direction: ast.direction === 'LR' ? 'LR' : 'TD', entities, relationships: ast.relationships.map((r: any, i: number) => ({ id: `relationship-${i + 1}`, from: r.entityA, to: r.entityB, text: r.role, fromCardinality: card(r.relSpec.cardB), toCardinality: card(r.relSpec.cardA), identifying: r.relSpec.relType === 'IDENTIFYING' })), warnings };
}

async function parseArchitectureAdapter(source: string, warnings: ConversionWarning[]): Promise<ArchitectureDiagramIR> {
  const ast = await parseArchitecture('architecture', source) as any;
  if (ast.groups.length + ast.services.length + ast.junctions.length === 0) throw new Error('architecture-beta has no groups, services, or junctions');
  return { groups: ast.groups.map((g: any) => ({ id: g.id, text: g.title ?? g.id, icon: g.icon, parentId: g.in })), services: ast.services.map((s: any) => ({ id: s.id, text: s.title ?? s.id, icon: s.iconText ?? s.icon, parentId: s.in })), junctions: ast.junctions.map((j: any) => ({ id: j.id, parentId: j.in })), edges: ast.edges.map((e: any, i: number) => ({ id: `edge-${i + 1}`, from: e.lhsId, to: e.rhsId, arrow: e.lhsInto && e.rhsInto ? 'both' : e.rhsInto ? 'end' : 'none' })), warnings };
}

async function parseMindmap(source: string, warnings: ConversionWarning[]) {
  const ast = await parseAsync(source) as any;
  if (ast.type !== 'mindmap' || !ast.root) throw new Error('mindmap has no root');
  const idCounts = new Map<string, number>();
  const copy = (node: any): MindmapNodeIR => {
    const baseId = String(node.id ?? node.description ?? 'node');
    const count = (idCounts.get(baseId) ?? 0) + 1;
    idCounts.set(baseId, count);
    return { id: count === 1 ? baseId : `${baseId}-${count}`, text: node.description ?? baseId, shape: node.shape ?? 'default', level: node.level ?? 0, icon: node.icon, classes: node.cssClass ? [node.cssClass] : undefined, children: (node.children ?? []).map(copy) };
  };
  return { root: copy(ast.root), warnings };
}

async function parsePieAdapter(source: string, warnings: ConversionWarning[]) {
  const ast = await parsePie(source) as any;
  if (!ast.sections?.length) throw new Error('pie must contain at least one section');
  const labels = new Set<string>();
  for (const section of ast.sections) {
    if (!Number.isFinite(section.value) || section.value <= 0) throw new Error(`pie value for ${section.label} must be greater than zero`);
    if (labels.has(section.label)) throw new Error(`duplicate pie label: ${section.label}`); labels.add(section.label);
  }
  const total = ast.sections.reduce((sum: number, section: any) => sum + section.value, 0);
  return { title: ast.title, showData: Boolean(ast.showData), sections: ast.sections.map((section: any, i: number) => ({ id: `section-${i + 1}`, label: section.label, value: section.value, percent: section.value / total * 100 })), warnings: [...warnings, { code: 'PIE_SLICE_GEOMETRY_APPROXIMATED', message: 'Pie data is rendered as editable colored legend bars.' }] };
}

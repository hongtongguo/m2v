import { detectDiagramType } from './detect-diagram-type.js';
import { normalizeDirection, stripCodeFence } from './normalize-source.js';
import { MermaidParseError, UnsupportedDiagramError } from '../shared/errors.js';
import type { ConversionWarning, Direction, ParseResult } from '../shared/types.js';

export type InternalNodeRef = {
  id: string;
  text?: string;
  rawShape?: string;
};

export type InternalEdgeStatement = {
  type: 'edge';
  from: InternalNodeRef;
  to: InternalNodeRef;
  operator: string;
  label?: string;
};

export type InternalNodeStatement = {
  type: 'node';
  node: InternalNodeRef;
};

export type InternalStyleStatement = {
  type: 'style';
  nodeId: string;
  declarations: string;
};

export type InternalSubgraphStatement = {
  type: 'subgraph';
  id: string;
  text?: string;
};

export type InternalEndStatement = {
  type: 'end';
};

export type InternalFlowchartAst = {
  kind: 'mmd2vsdx-flowchart';
  source: string;
  direction: Direction;
  statements: Array<
    | InternalEdgeStatement
    | InternalNodeStatement
    | InternalStyleStatement
    | InternalSubgraphStatement
    | InternalEndStatement
  >;
};

const supportedHeader = /^(flowchart|graph)\s+(TD|TB|BT|LR|RL)\s*$/i;

export function parseMermaidFlowchart(source: string): ParseResult {
  const normalizedSource = stripCodeFence(source);
  const lines = normalizedSource.split(/\r?\n/);
  const headerIndex = lines.findIndex((line) => {
    const trimmed = line.trim();
    return trimmed.length > 0 && !trimmed.startsWith('%%');
  });

  if (headerIndex < 0) {
    throw new MermaidParseError('empty input');
  }

  const header = lines[headerIndex]?.trim() ?? '';
  const headerMatch = header.match(supportedHeader);
  const diagramType = detectDiagramType(normalizedSource);

  if (!headerMatch) {
    if (/^(flowchart|graph)\b/i.test(header)) {
      throw new MermaidParseError(`unsupported or missing flowchart direction in "${header}"`);
    }
    throw new UnsupportedDiagramError(diagramType);
  }

  const direction = normalizeDirection(headerMatch[2] ?? '');
  const warnings: ConversionWarning[] = [];
  const statements: InternalFlowchartAst['statements'] = [];

  for (let i = headerIndex + 1; i < lines.length; i += 1) {
    const rawLine = lines[i] ?? '';
    const line = stripComment(rawLine).trim();
    if (!line) {
      continue;
    }

    if (/^end$/i.test(line)) {
      statements.push({ type: 'end' });
      continue;
    }

    if (/^subgraph\s+/i.test(line)) {
      statements.push(parseSubgraph(line));
      continue;
    }

    if (/^style\s+/i.test(line)) {
      statements.push(parseStyle(line));
      continue;
    }

    const edge = parseEdge(line);
    if (edge) {
      statements.push(edge);
      continue;
    }

    const node = parseNodeOnly(line);
    if (node) {
      statements.push({ type: 'node', node });
      continue;
    }

    throw new MermaidParseError(`line ${i + 1}: unsupported syntax "${line}"`);
  }

  return {
    diagramType: 'flowchart',
    normalizedDirection: direction,
    ast: {
      kind: 'mmd2vsdx-flowchart',
      source: normalizedSource,
      direction,
      statements,
    } satisfies InternalFlowchartAst,
    warnings,
  };
}

function stripComment(line: string): string {
  const index = line.indexOf('%%');
  return index >= 0 ? line.slice(0, index) : line;
}

function parseSubgraph(line: string): InternalSubgraphStatement {
  const rest = line.replace(/^subgraph\s+/i, '').trim();
  const ref = parseNodeRef(rest);
  if (!ref) {
    throw new MermaidParseError(`invalid subgraph declaration "${line}"`);
  }
  return { type: 'subgraph', id: ref.id, text: ref.text };
}

function parseStyle(line: string): InternalStyleStatement {
  const match = line.match(/^style\s+([A-Za-z0-9_.:-]+)\s+(.+)$/i);
  if (!match) {
    throw new MermaidParseError(`invalid style declaration "${line}"`);
  }
  return { type: 'style', nodeId: match[1] ?? '', declarations: match[2] ?? '' };
}

function parseNodeOnly(line: string): InternalNodeRef | undefined {
  const node = parseNodeRef(line);
  return node && node.rawShape ? node : undefined;
}

function parseEdge(line: string): InternalEdgeStatement | undefined {
  const labelled = line.match(/^(.*?)--\s*(.*?)\s*-->(.*)$/);
  if (labelled) {
    return buildEdge(labelled[1] ?? '', '-->', labelled[3] ?? '', labelled[2]?.trim());
  }

  const operators = ['<-->', '-.->', '==>', '-->'];
  for (const operator of operators) {
    const index = line.indexOf(operator);
    if (index < 0) {
      continue;
    }
    return buildEdge(line.slice(0, index), operator, line.slice(index + operator.length));
  }

  const noArrow = line.match(/^(.*?)---(.*)$/);
  if (noArrow) {
    return buildEdge(noArrow[1] ?? '', '---', noArrow[2] ?? '');
  }

  return undefined;
}

function buildEdge(
  left: string,
  operator: string,
  right: string,
  explicitLabel?: string,
): InternalEdgeStatement {
  const from = parseNodeRef(left.trim());
  if (!from) {
    throw new MermaidParseError(`invalid edge source "${left.trim()}"`);
  }

  const trimmedRight = right.trim();
  const pipeLabel = trimmedRight.match(/^\|([^|]*)\|\s*(.+)$/);
  const label = explicitLabel || pipeLabel?.[1]?.trim();
  const targetText = pipeLabel ? pipeLabel[2] ?? '' : trimmedRight;
  const to = parseNodeRef(targetText.trim());
  if (!to) {
    throw new MermaidParseError(`invalid edge target "${targetText.trim()}"`);
  }

  return { type: 'edge', from, to, operator, label: label || undefined };
}

export function parseNodeRef(input: string): InternalNodeRef | undefined {
  const text = input.trim();
  if (!text) {
    return undefined;
  }

  const idMatch = text.match(/^([A-Za-z0-9_.:-]+)/);
  if (!idMatch) {
    return undefined;
  }

  const id = idMatch[1] ?? '';
  const rest = text.slice(id.length).trim();
  if (!rest) {
    return { id };
  }

  const shape = readShape(rest);
  if (!shape) {
    return undefined;
  }

  return { id, text: shape.text, rawShape: shape.rawShape };
}

function readShape(rest: string): { text: string; rawShape: string } | undefined {
  const candidates: Array<[string, string, string]> = [
    ['[(', ')]', 'database'],
    ['[[', ']]', 'predefinedProcess'],
    ['((', '))', 'circle'],
    ['[/', '/]', 'data'],
    ['[/','/]', 'data'],
    ['[', ']', 'process'],
    ['(', ')', 'startEnd'],
    ['{', '}', 'decision'],
  ];

  for (const [open, close, rawShape] of candidates) {
    if (rest.startsWith(open) && rest.endsWith(close)) {
      return {
        text: unquote(rest.slice(open.length, -close.length).trim()),
        rawShape,
      };
    }
  }

  return undefined;
}

function unquote(text: string): string {
  return text.replace(/^["']|["']$/g, '');
}

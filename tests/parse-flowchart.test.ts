import { describe, expect, it } from 'vitest';
import { parseMermaidFlowchart } from '../src/mermaid/parse-flowchart.js';
import { toDebugJson } from '../src/shared/debug-json.js';
import { readFixture } from './helpers.js';

describe('parseMermaidFlowchart', () => {
  it('parses flowchart TD', () => {
    const result = parseMermaidFlowchart('flowchart TD\n  A[Start] --> B[End]');
    expect(result.diagramType).toBe('flowchart');
    expect(result.normalizedDirection).toBe('TD');
  });

  it('parses graph LR', () => {
    const result = parseMermaidFlowchart('graph LR\n  A --> B');
    expect(result.normalizedDirection).toBe('LR');
  });

  it('normalizes TB to TD', () => {
    const result = parseMermaidFlowchart('flowchart TB\n  A --> B');
    expect(result.normalizedDirection).toBe('TD');
  });

  it('throws unsupported diagram type for sequenceDiagram', () => {
    expect(() => parseMermaidFlowchart('sequenceDiagram\nA->>B: hi')).toThrow(
      /Unsupported diagram type/,
    );
  });

  it('throws parse error for invalid Mermaid', () => {
    expect(() => parseMermaidFlowchart('flowchart TD\n  A ~~ B')).toThrow(/Mermaid parse error/);
  });

  it('parses chinese fixture', async () => {
    const result = parseMermaidFlowchart(await readFixture('chinese.mmd'));
    expect(result.normalizedDirection).toBe('TD');
  });

  it('serializes Map and Set for debug', () => {
    const json = toDebugJson({ map: new Map([['a', new Set([1])]]) });
    expect(json).toEqual({
      map: {
        __type: 'Map',
        entries: [['a', { __type: 'Set', values: [1] }]],
      },
    });
  });
});

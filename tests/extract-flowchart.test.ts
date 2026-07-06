import { describe, expect, it } from 'vitest';
import { extractFlowchart } from '../src/flowchart/extract-flowchart.js';
import { parseMermaidFlowchart } from '../src/mermaid/parse-flowchart.js';
import { readFixture } from './helpers.js';

async function extractFixture(name: string) {
  return extractFlowchart(parseMermaidFlowchart(await readFixture(name)));
}

describe('extractFlowchart', () => {
  it('extracts simple nodes and edge', async () => {
    const flowchart = await extractFixture('simple.mmd');
    expect(flowchart.nodes).toHaveLength(2);
    expect(flowchart.edges).toHaveLength(1);
  });

  it('extracts decision node and labels', async () => {
    const flowchart = await extractFixture('decision.mmd');
    expect(flowchart.nodes.find((node) => node.id === 'B')?.shape).toBe('decision');
    expect(flowchart.edges.map((edge) => edge.text)).toEqual([undefined, 'Yes', 'No']);
  });

  it('extracts edge styles and label', async () => {
    const flowchart = await extractFixture('edge-labels.mmd');
    expect(flowchart.edges.map((edge) => edge.line)).toEqual([
      'dotted',
      'thick',
      'normal',
      'normal',
    ]);
    expect(flowchart.edges[2]?.arrow).toBe('both');
    expect(flowchart.edges[3]?.text).toBe('normal label');
  });

  it('extracts chinese text', async () => {
    const flowchart = await extractFixture('chinese.mmd');
    expect(flowchart.nodes.find((node) => node.id === 'A')?.text).toBe('用户提交 Mermaid');
  });

  it('handles subgraph without failing', async () => {
    const flowchart = await extractFixture('subgraph.mmd');
    expect(flowchart.subgraphs[0]?.id).toBe('S1');
    expect(flowchart.nodes.map((node) => node.id)).toEqual(['A', 'B', 'C']);
  });
});

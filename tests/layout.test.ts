import { describe, expect, it } from 'vitest';
import { extractFlowchart } from '../src/flowchart/extract-flowchart.js';
import { runElkLayout } from '../src/layout/run-elk-layout.js';
import { parseMermaidFlowchart } from '../src/mermaid/parse-flowchart.js';
import { readFixture } from './helpers.js';

async function layoutFixture(name: string) {
  return runElkLayout(extractFlowchart(parseMermaidFlowchart(await readFixture(name))));
}

describe('runElkLayout', () => {
  it('lays out LR with increasing X', async () => {
    const positioned = await layoutFixture('lr.mmd');
    const a = positioned.nodes.find((node) => node.id === 'A');
    const c = positioned.nodes.find((node) => node.id === 'C');
    expect(c?.x ?? 0).toBeGreaterThan(a?.x ?? 0);
  });

  it('lays out TD with increasing Y', async () => {
    const positioned = await layoutFixture('simple.mmd');
    const a = positioned.nodes.find((node) => node.id === 'A');
    const b = positioned.nodes.find((node) => node.id === 'B');
    expect(b?.y ?? 0).toBeGreaterThan(a?.y ?? 0);
  });

  it('positions every node', async () => {
    const positioned = await layoutFixture('decision.mmd');
    for (const node of positioned.nodes) {
      expect(node.x).toEqual(expect.any(Number));
      expect(node.y).toEqual(expect.any(Number));
      expect(node.width).toBeGreaterThan(0);
      expect(node.height).toBeGreaterThan(0);
    }
  });

  it('does not fail on subgraph input', async () => {
    const positioned = await layoutFixture('subgraph.mmd');
    expect(positioned.nodes.length).toBeGreaterThan(0);
  });
});

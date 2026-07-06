import { mkdtemp, readFile, readdir, stat } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { convertMermaidToVsdx } from '../src/convert.js';
import { parseMermaidDiagram } from '../src/diagram/parse-diagram.js';
import { layoutDiagram } from '../src/diagram/layout-diagram.js';
import type { MindmapNodeIR } from '../src/diagram/types.js';
import { validateVsdxPackage } from '../src/vsdx/validate-vsdx-package.js';
import { rootDir } from './helpers.js';

const cases = ['sequence', 'er', 'architecture', 'mindmap', 'pie'] as const;
const expected = ['sequenceDiagram', 'erDiagram', 'architecture-beta', 'mindmap', 'pie'] as const;

describe('multi diagram support', () => {
  it('provides at least ten parser fixtures for every new diagram type', async () => {
    for (let i = 0; i < cases.length; i++) {
      const files = (await readdir(path.join(rootDir, 'fixtures/multi', cases[i]))).filter((file) => file.endsWith('.mmd'));
      expect(files.length).toBeGreaterThanOrEqual(10);
      for (const file of files) {
        const parsed = await parseMermaidDiagram(await readFile(path.join(rootDir, 'fixtures/multi', cases[i], file), 'utf8'));
        expect(parsed.type).toBe(expected[i]);
      }
    }
  });

  it('covers every supported syntax branch across the fixture matrix', async () => {
    const parsed = await Promise.all(cases.flatMap(async (type) => {
      const files = (await readdir(path.join(rootDir, 'fixtures/multi', type))).filter((file) => file.endsWith('.mmd')).sort();
      return Promise.all(files.map(async (file) => parseMermaidDiagram(await readFile(path.join(rootDir, 'fixtures/multi', type, file), 'utf8'))));
    }));
    const diagrams = parsed.flat();
    const positioned = await Promise.all(diagrams.map(layoutDiagram));

    const sequences = diagrams.filter((d) => d.type === 'sequenceDiagram').map((d) => d.value);
    expect(new Set(sequences.flatMap((d) => d.participants.map((p) => p.kind)))).toEqual(new Set(['participant', 'actor']));
    expect(new Set(sequences.flatMap((d) => d.statements.map((s) => s.type)))).toEqual(new Set(['message', 'activation', 'note', 'fragment']));
    expect(new Set(sequences.flatMap((d) => d.statements.filter((s) => s.type === 'message').map((s) => s.line)))).toEqual(new Set(['solid', 'dotted']));
    expect(new Set(sequences.flatMap((d) => d.statements.filter((s) => s.type === 'message').map((s) => s.arrow)))).toEqual(new Set(['end', 'open', 'cross']));
    expect(new Set(sequences.flatMap((d) => d.statements.filter((s) => s.type === 'note').map((s) => s.placement)))).toEqual(new Set(['left', 'right', 'over']));
    expect(new Set(sequences.flatMap((d) => d.statements.filter((s) => s.type === 'fragment').map((s) => s.kind)))).toEqual(new Set(['loop', 'opt', 'end', 'alt', 'else', 'break', 'par', 'and', 'rect', 'critical', 'option']));
    expect(sequences.some((d) => d.statements.some((s) => s.type === 'message' && s.sequenceNumber))).toBe(true);
    expect(sequences.some((d) => d.statements.some((s) => s.type === 'message' && s.from === s.to))).toBe(true);
    expect([...new Set(positioned.filter((d) => d.diagramType === 'sequenceDiagram').flatMap((d) => d.edges.map((e) => e.arrow)))]).toEqual(expect.arrayContaining(['end', 'open', 'cross']));

    const ers = diagrams.filter((d) => d.type === 'erDiagram').map((d) => d.value);
    expect(new Set(ers.map((d) => d.direction))).toEqual(new Set(['TD', 'LR']));
    expect(new Set(ers.flatMap((d) => d.relationships.flatMap((r) => [r.fromCardinality, r.toCardinality])))).toEqual(new Set(['zeroOrOne', 'one', 'zeroOrMore', 'oneOrMore']));
    expect(new Set(ers.flatMap((d) => d.relationships.map((r) => r.identifying)))).toEqual(new Set([true, false]));
    expect(new Set(ers.flatMap((d) => d.entities.flatMap((e) => e.attributes.flatMap((a) => a.keys))))).toEqual(new Set(['PK', 'UK', 'FK']));
    expect(ers.some((d) => d.entities.some((e) => e.attributes.some((a) => a.comment)))).toBe(true);

    const architectures = diagrams.filter((d) => d.type === 'architecture-beta').map((d) => d.value);
    expect(new Set(architectures.flatMap((d) => d.edges.map((e) => e.arrow)))).toEqual(new Set(['none', 'end', 'both']));
    expect(architectures.some((d) => d.groups.some((g) => g.parentId))).toBe(true);
    expect(architectures.some((d) => d.services.some((s) => s.parentId))).toBe(true);
    expect(architectures.some((d) => d.junctions.length > 0)).toBe(true);
    expect(positioned.filter((d) => d.diagramType === 'architecture-beta').flatMap((d) => d.edges.map((e) => e.id))).toContain('contains-platform-data');

    const mindmaps = diagrams.filter((d) => d.type === 'mindmap').map((d) => d.value);
    const mindmapShapes = new Set<string>();
    const visit = (node: MindmapNodeIR, ids: string[]): void => { mindmapShapes.add(node.shape); ids.push(node.id); node.children.forEach((child) => visit(child, ids)); };
    mindmaps.forEach((d) => { const ids: string[] = []; visit(d.root, ids); expect(new Set(ids).size).toBe(ids.length); });
    expect(mindmapShapes).toEqual(new Set(['default', 'square', 'rounded', 'circle', 'cloud', 'hexagon', 'bang']));
    expect(mindmaps.some((d) => d.root.children.some((c) => c.children.some((g) => g.children.length > 0)))).toBe(true);
    expect([...new Set(positioned.filter((d) => d.diagramType === 'mindmap').flatMap((d) => d.nodes.map((n) => n.shape)))]).toEqual(expect.arrayContaining(['process', 'startEnd', 'circle', 'cloud', 'hexagon', 'decision']));

    const pies = diagrams.filter((d) => d.type === 'pie').map((d) => d.value);
    expect(new Set(pies.map((d) => Boolean(d.title)))).toEqual(new Set([true, false]));
    expect(new Set(pies.map((d) => d.showData))).toEqual(new Set([true, false]));
    expect(pies.some((d) => d.sections.length > 8)).toBe(true);
    expect(pies.some((d) => d.sections.some((s) => !Number.isInteger(s.value)))).toBe(true);
  });

  it('converts and validates every fixture with four-layer debug output', async () => {
    const outputRoot = await mkdtemp(path.join(os.tmpdir(), 'mmd2vsdx-multi-'));
    for (const type of cases) {
      const files = (await readdir(path.join(rootDir, 'fixtures/multi', type))).filter((file) => file.endsWith('.mmd')).sort();
      for (const file of files) {
        const name = path.basename(file, '.mmd');
        const output = path.join(outputRoot, `${type}-${name}.vsdx`);
        const debugDir = path.join(outputRoot, `${type}-${name}-debug`);
        await convertMermaidToVsdx({ source: await readFile(path.join(rootDir, 'fixtures/multi', type, file), 'utf8'), outputPath: output, debugDir });
        expect((await stat(output)).size).toBeGreaterThan(0);
        await validateVsdxPackage(output);
        expect(await readdir(debugDir)).toEqual(expect.arrayContaining(['parse-result.json', 'diagram-ir.json', 'positioned-diagram.json', 'visio-model.json']));
      }
    }
  }, 120_000);

  it('rejects every invalid robustness fixture without producing output', async () => {
    for (const type of cases) {
      const dir = path.join(rootDir, 'fixtures/multi-invalid', type);
      const files = (await readdir(dir)).filter((file) => file.endsWith('.mmd')).sort();
      expect(files.length).toBeGreaterThanOrEqual(2);
      for (const file of files) {
        await expect(parseMermaidDiagram(await readFile(path.join(dir, file), 'utf8'))).rejects.toThrow();
      }
    }
  });
});

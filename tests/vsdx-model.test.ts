import { describe, expect, it } from 'vitest';
import type { PositionedFlowchart } from '../src/shared/types.js';
import { buildVisioModel } from '../src/vsdx/build-visio-model.js';

export const mockPositioned = {
  direction: 'TD',
  nodes: [
    {
      id: 'A',
      text: '开始',
      shape: 'process',
      x: 0,
      y: 0,
      width: 125,
      height: 55,
    },
    {
      id: 'B',
      text: '是否有效',
      shape: 'decision',
      x: 0,
      y: 120,
      width: 125,
      height: 55,
    },
  ],
  edges: [
    {
      id: 'edge_1',
      from: 'A',
      to: 'B',
      text: '下一步',
      arrow: 'end',
      line: 'normal',
    },
  ],
  subgraphs: [],
  bounds: {
    x: 0,
    y: 0,
    width: 200,
    height: 240,
  },
  warnings: [],
} satisfies PositionedFlowchart;

describe('buildVisioModel', () => {
  it('generates page, shapes, and connectors', () => {
    const model = buildVisioModel(mockPositioned);
    expect(model.page.width).toBeCloseTo((200 + 192) / 96);
    expect(model.shapes).toHaveLength(2);
    expect(model.connectors).toHaveLength(1);
  });

  it('converts coordinates and preserves chinese text', () => {
    const model = buildVisioModel(mockPositioned);
    expect(model.shapes[0]?.pinX).toBeCloseTo((0 + 125 / 2 + 96) / 96);
    expect(model.shapes[0]?.text).toBe('开始');
  });

  it('links connector shape ids', () => {
    const model = buildVisioModel(mockPositioned);
    expect(model.connectors[0]?.fromShapeId).toBe(model.shapes[0]?.id);
    expect(model.connectors[0]?.toShapeId).toBe(model.shapes[1]?.id);
  });
});

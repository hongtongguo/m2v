import type { ConversionWarning, FlowchartExtract, PositionedFlowchart } from '../shared/types.js';

export type SupportedDiagramType =
  | 'flowchart'
  | 'sequenceDiagram'
  | 'erDiagram'
  | 'architecture-beta'
  | 'mindmap'
  | 'pie';

export type SequenceParticipant = { id: string; text: string; kind: 'participant' | 'actor' };
export type SequenceStatement =
  | { type: 'message'; id: string; from: string; to: string; text: string; line: 'solid' | 'dotted'; arrow: 'none' | 'end' | 'cross' | 'open' | 'both'; sequenceNumber?: string }
  | { type: 'note'; id: string; participants: string[]; placement: 'left' | 'right' | 'over'; text: string }
  | { type: 'activation'; id: string; participant: string; active: boolean }
  | { type: 'fragment'; id: string; kind: string; label: string; boundary: 'start' | 'section' | 'end' };
export type SequenceDiagramIR = { participants: SequenceParticipant[]; statements: SequenceStatement[]; warnings: ConversionWarning[] };

export type ErDiagramIR = {
  direction: 'TD' | 'BT' | 'LR' | 'RL';
  entities: Array<{ id: string; text: string; attributes: Array<{ type: string; name: string; keys: string[]; comment?: string }> }>;
  relationships: Array<{ id: string; from: string; to: string; text?: string; fromCardinality: string; toCardinality: string; identifying: boolean }>;
  warnings: ConversionWarning[];
};

export type ArchitectureDiagramIR = {
  groups: Array<{ id: string; text: string; icon?: string; parentId?: string }>;
  services: Array<{ id: string; text: string; icon?: string; parentId?: string }>;
  junctions: Array<{ id: string; parentId?: string }>;
  edges: Array<{ id: string; from: string; to: string; arrow: 'none' | 'end' | 'both' }>;
  warnings: ConversionWarning[];
};

export type MindmapNodeIR = { id: string; text: string; shape: string; level: number; icon?: string; classes?: string[]; children: MindmapNodeIR[] };
export type MindmapDiagramIR = { root: MindmapNodeIR; warnings: ConversionWarning[] };
export type PieDiagramIR = { title?: string; showData: boolean; sections: Array<{ id: string; label: string; value: number; percent: number }>; warnings: ConversionWarning[] };

export type DiagramIR =
  | { type: 'flowchart'; value: FlowchartExtract }
  | { type: 'sequenceDiagram'; value: SequenceDiagramIR }
  | { type: 'erDiagram'; value: ErDiagramIR }
  | { type: 'architecture-beta'; value: ArchitectureDiagramIR }
  | { type: 'mindmap'; value: MindmapDiagramIR }
  | { type: 'pie'; value: PieDiagramIR };

export type PositionedDiagram = PositionedFlowchart & { diagramType?: SupportedDiagramType };


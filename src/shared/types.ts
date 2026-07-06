export type Direction = 'TD' | 'BT' | 'LR' | 'RL';

export type ParseResult = {
  diagramType: 'flowchart';
  normalizedDirection: Direction;
  ast: unknown;
  warnings: ConversionWarning[];
};

export type FlowchartExtract = {
  direction: Direction;
  nodes: FlowchartNode[];
  edges: FlowchartEdge[];
  subgraphs: FlowchartSubgraph[];
  warnings: ConversionWarning[];
};

export type FlowchartNode = {
  id: string;
  text: string;
  shape: MermaidNodeShape;
  classes?: string[];
  style?: FlowchartStyle;
};

export type MermaidNodeShape =
  | 'process'
  | 'startEnd'
  | 'decision'
  | 'database'
  | 'data'
  | 'predefinedProcess'
  | 'circle'
  | 'cloud'
  | 'hexagon'
  | 'unknown';

export type FlowchartEdge = {
  id: string;
  from: string;
  to: string;
  text?: string;
  arrow: 'none' | 'end' | 'both' | 'open' | 'cross';
  line: 'normal' | 'dotted' | 'thick';
};

export type FlowchartSubgraph = {
  id: string;
  text?: string;
  nodeIds: string[];
  direction?: Direction;
};

export type FlowchartStyle = {
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  textColor?: string;
};

export type PositionedFlowchart = {
  direction: Direction;
  nodes: PositionedNode[];
  edges: PositionedEdge[];
  subgraphs: FlowchartSubgraph[];
  bounds: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  warnings: ConversionWarning[];
};

export type PositionedNode = FlowchartNode & {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type PositionedEdge = FlowchartEdge & {
  sections?: Array<{
    startPoint?: { x: number; y: number };
    endPoint?: { x: number; y: number };
    bendPoints?: Array<{ x: number; y: number }>;
  }>;
  labelPosition?: { x: number; y: number };
};

export type VisioDocumentModel = {
  page: {
    width: number;
    height: number;
  };
  shapes: VisioShapeModel[];
  connectors: VisioConnectorModel[];
  labels: VisioLabelModel[];
};

export type VisioShapeModel = {
  id: number;
  mermaidId: string;
  prototype: VisioPrototypeName;
  text: string;
  pinX: number;
  pinY: number;
  width: number;
  height: number;
  style?: FlowchartStyle;
};

export type VisioConnectorModel = {
  id: number;
  edgeId: string;
  fromShapeId: number;
  toShapeId: number;
  text?: string;
  arrow: 'none' | 'end' | 'both' | 'open' | 'cross';
  line: 'normal' | 'dotted' | 'thick';
  points?: Array<{ x: number; y: number }>;
};

export type VisioLabelModel = {
  id: number;
  edgeId: string;
  text: string;
  pinX: number;
  pinY: number;
  width: number;
  height: number;
};

export type VisioPrototypeName =
  | 'process'
  | 'decision'
  | 'startEnd'
  | 'database'
  | 'data'
  | 'predefinedProcess'
  | 'circle'
  | 'cloud'
  | 'hexagon'
  | 'connector';

export type ConversionWarning = {
  code: string;
  message: string;
  nodeId?: string;
  edgeId?: string;
};

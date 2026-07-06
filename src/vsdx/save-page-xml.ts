import type { VisioDocumentModel, VisioShapeModel } from '../shared/types.js';
import { escapeXml, formatNumber } from './xml.js';

export function buildPageXml(model: VisioDocumentModel): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<PageContents xmlns="http://schemas.microsoft.com/office/visio/2012/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xml:space="preserve">
  <Shapes>
${model.shapes.map(shapeXml).join('\n')}
${model.connectors.map(connectorXml).join('\n')}
${model.labels.map(labelXml).join('\n')}
  </Shapes>
</PageContents>`;
}

function shapeXml(shape: VisioShapeModel): string {
  return `    <Shape ID="${shape.id}" NameU="mmd2vsdx_node_${escapeXml(shape.mermaidId)}" Type="Shape" LineStyle="0" FillStyle="0" TextStyle="0">
      <Cell N="PinX" V="${formatNumber(shape.pinX)}"/>
      <Cell N="PinY" V="${formatNumber(shape.pinY)}"/>
      <Cell N="Width" V="${formatNumber(shape.width)}"/>
      <Cell N="Height" V="${formatNumber(shape.height)}"/>
      <Cell N="LocPinX" F="Width*0.5" V="${formatNumber(shape.width / 2)}"/>
      <Cell N="LocPinY" F="Height*0.5" V="${formatNumber(shape.height / 2)}"/>
      <Cell N="Angle" V="0"/>
      <Cell N="FlipX" V="0"/>
      <Cell N="FlipY" V="0"/>
      <Cell N="ResizeMode" V="0"/>
      <Cell N="ObjType" V="1"/>
      <Cell N="TxtPinX" F="Width*0.5" V="${formatNumber(shape.width / 2)}"/>
      <Cell N="TxtPinY" F="Height*0.5" V="${formatNumber(shape.height / 2)}"/>
      <Cell N="TxtWidth" F="Width" V="${formatNumber(shape.width)}"/>
      <Cell N="TxtHeight" F="Height" V="${formatNumber(shape.height)}"/>
      <Cell N="TxtLocPinX" F="TxtWidth*0.5" V="${formatNumber(shape.width / 2)}"/>
      <Cell N="TxtLocPinY" F="TxtHeight*0.5" V="${formatNumber(shape.height / 2)}"/>
      <Cell N="TxtAngle" V="0"/>
      <Cell N="FillForegnd" V="${escapeXml(shape.style?.fill ?? '#ffffff')}"/>
      <Cell N="LineColor" V="${escapeXml(shape.style?.stroke ?? '#000000')}"/>
      <Cell N="LineWeight" V="${formatNumber((shape.style?.strokeWidth ?? 1) / 72)}"/>
${geometryXml(shape)}
      <Text>${escapeXml(shape.text)}</Text>
    </Shape>`;
}

function connectorXml(connector: VisioDocumentModel['connectors'][number]): string {
  const points = connector.points ?? [];
  const begin = points[0] ?? { x: 0, y: 0 };
  const end = points[points.length - 1] ?? { x: 1, y: 1 };
  const arrowValue = connector.arrow === 'none' || connector.arrow === 'cross' ? '0' : connector.arrow === 'open' ? '1' : '4';
  const pattern = connector.line === 'dotted' ? '2' : '1';
  const weight = connector.line === 'thick' ? '0.025' : '0.0139';
  const crossPoints = connector.arrow === 'cross' ? crossMarker(points.length > 1 ? points[points.length - 2]! : begin, end) : [];
  const extentPoints = [...points, ...crossPoints];
  const minDimension = 0.01;
  const minX = Math.min(...extentPoints.map((point) => point.x), begin.x, end.x);
  const minY = Math.min(...extentPoints.map((point) => point.y), begin.y, end.y);
  const maxX = Math.max(...extentPoints.map((point) => point.x), begin.x, end.x);
  const maxY = Math.max(...extentPoints.map((point) => point.y), begin.y, end.y);
  const width = Math.max(maxX - minX, minDimension);
  const height = Math.max(maxY - minY, minDimension);
  const pinX = minX + width / 2;
  const pinY = minY + height / 2;
  const localPoints = (points.length > 0 ? points : [begin, end]).map((point) => ({
    x: point.x - minX,
    y: point.y - minY,
  }));
  const [firstPoint = { x: 0, y: 0 }, ...remainingPoints] = localPoints;

  const geometryRows = [
    `        <Row T="MoveTo" IX="1"><Cell N="X" V="${formatNumber(firstPoint.x)}"/><Cell N="Y" V="${formatNumber(firstPoint.y)}"/></Row>`,
    ...remainingPoints.map(
      (point, index) =>
        `        <Row T="LineTo" IX="${index + 2}"><Cell N="X" V="${formatNumber(point.x)}"/><Cell N="Y" V="${formatNumber(point.y)}"/></Row>`,
    ),
    ...crossPoints.map((point, index) =>
      `        <Row T="${index % 2 === 0 ? 'MoveTo' : 'LineTo'}" IX="${remainingPoints.length + index + 2}"><Cell N="X" V="${formatNumber(point.x - minX)}"/><Cell N="Y" V="${formatNumber(point.y - minY)}"/></Row>`,
    ),
  ].join('\n');

  return `    <Shape ID="${connector.id}" NameU="mmd2vsdx_edge_${escapeXml(connector.edgeId)}" Type="Shape" LineStyle="0" FillStyle="0" TextStyle="0">
      <Cell N="PinX" V="${formatNumber(pinX)}"/>
      <Cell N="PinY" V="${formatNumber(pinY)}"/>
      <Cell N="Width" V="${formatNumber(width)}"/>
      <Cell N="Height" V="${formatNumber(height)}"/>
      <Cell N="LocPinX" F="Width*0.5" V="${formatNumber(width / 2)}"/>
      <Cell N="LocPinY" F="Height*0.5" V="${formatNumber(height / 2)}"/>
      <Cell N="Angle" V="0"/>
      <Cell N="FlipX" V="0"/>
      <Cell N="FlipY" V="0"/>
      <Cell N="ResizeMode" V="0"/>
      <Cell N="ObjType" V="2"/>
      <Cell N="BeginX" V="${formatNumber(begin.x)}"/>
      <Cell N="BeginY" V="${formatNumber(begin.y)}"/>
      <Cell N="EndX" V="${formatNumber(end.x)}"/>
      <Cell N="EndY" V="${formatNumber(end.y)}"/>
      <Cell N="EndArrow" V="${arrowValue}"/>
      <Cell N="BeginArrow" V="${connector.arrow === 'both' ? '4' : '0'}"/>
      <Cell N="LinePattern" V="${pattern}"/>
      <Cell N="LineWeight" V="${weight}"/>
      <Section N="Geometry" IX="0">
        <Cell N="NoFill" V="1"/>
        <Cell N="NoLine" V="0"/>
${geometryRows}
      </Section>
      <Text></Text>
    </Shape>`;
}

function crossMarker(previous: { x: number; y: number }, end: { x: number; y: number }): Array<{ x: number; y: number }> {
  const dx = end.x - previous.x;
  const dy = end.y - previous.y;
  const length = Math.hypot(dx, dy) || 1;
  const ux = dx / length;
  const uy = dy / length;
  const vx = -uy;
  const vy = ux;
  const half = 0.06;
  const center = { x: end.x - ux * half, y: end.y - uy * half };
  return [
    { x: center.x + ux * half + vx * half, y: center.y + uy * half + vy * half },
    { x: center.x - ux * half - vx * half, y: center.y - uy * half - vy * half },
    { x: center.x + ux * half - vx * half, y: center.y + uy * half - vy * half },
    { x: center.x - ux * half + vx * half, y: center.y - uy * half + vy * half },
  ];
}

function labelXml(label: VisioDocumentModel['labels'][number]): string {
  return `    <Shape ID="${label.id}" NameU="mmd2vsdx_label_${escapeXml(label.edgeId)}" Type="Shape" LineStyle="0" FillStyle="0" TextStyle="0">
      <Cell N="PinX" V="${formatNumber(label.pinX)}"/>
      <Cell N="PinY" V="${formatNumber(label.pinY)}"/>
      <Cell N="Width" V="${formatNumber(label.width)}"/>
      <Cell N="Height" V="${formatNumber(label.height)}"/>
      <Cell N="LocPinX" F="Width*0.5" V="${formatNumber(label.width / 2)}"/>
      <Cell N="LocPinY" F="Height*0.5" V="${formatNumber(label.height / 2)}"/>
      <Cell N="Angle" V="0"/>
      <Cell N="FlipX" V="0"/>
      <Cell N="FlipY" V="0"/>
      <Cell N="FillPattern" V="0"/>
      <Cell N="LinePattern" V="0"/>
      <Cell N="TxtPinX" F="Width*0.5" V="${formatNumber(label.width / 2)}"/>
      <Cell N="TxtPinY" F="Height*0.5" V="${formatNumber(label.height / 2)}"/>
      <Cell N="TxtWidth" F="Width" V="${formatNumber(label.width)}"/>
      <Cell N="TxtHeight" F="Height" V="${formatNumber(label.height)}"/>
      <Cell N="TxtLocPinX" F="TxtWidth*0.5" V="${formatNumber(label.width / 2)}"/>
      <Cell N="TxtLocPinY" F="TxtHeight*0.5" V="${formatNumber(label.height / 2)}"/>
      <Section N="Geometry" IX="0">
        <Cell N="NoFill" V="1"/>
        <Cell N="NoLine" V="1"/>
        <Row T="RelMoveTo" IX="1"><Cell N="X" V="0"/><Cell N="Y" V="0"/></Row>
        <Row T="RelLineTo" IX="2"><Cell N="X" V="1"/><Cell N="Y" V="0"/></Row>
        <Row T="RelLineTo" IX="3"><Cell N="X" V="1"/><Cell N="Y" V="1"/></Row>
        <Row T="RelLineTo" IX="4"><Cell N="X" V="0"/><Cell N="Y" V="1"/></Row>
        <Row T="RelLineTo" IX="5"><Cell N="X" V="0"/><Cell N="Y" V="0"/></Row>
      </Section>
      <Text>${escapeXml(label.text)}</Text>
    </Shape>`;
}

function geometryXml(shape: VisioShapeModel): string {
  if (shape.prototype === 'decision') {
    return `      <Section N="Geometry" IX="0">
        <Cell N="NoFill" V="0"/>
        <Cell N="NoLine" V="0"/>
        <Row T="RelMoveTo" IX="1"><Cell N="X" V="0.5"/><Cell N="Y" V="1"/></Row>
        <Row T="RelLineTo" IX="2"><Cell N="X" V="1"/><Cell N="Y" V="0.5"/></Row>
        <Row T="RelLineTo" IX="3"><Cell N="X" V="0.5"/><Cell N="Y" V="0"/></Row>
        <Row T="RelLineTo" IX="4"><Cell N="X" V="0"/><Cell N="Y" V="0.5"/></Row>
        <Row T="RelLineTo" IX="5"><Cell N="X" V="0.5"/><Cell N="Y" V="1"/></Row>
      </Section>`;
  }

  if (shape.prototype === 'circle') {
    return polygonGeometry(Array.from({ length: 17 }, (_, index) => {
      const angle = Math.PI / 2 - index * Math.PI * 2 / 16;
      return { x: 0.5 + Math.cos(angle) * 0.5, y: 0.5 + Math.sin(angle) * 0.5 };
    }));
  }

  if (shape.prototype === 'hexagon') {
    return polygonGeometry([
      { x: 0.25, y: 1 }, { x: 0.75, y: 1 }, { x: 1, y: 0.5 },
      { x: 0.75, y: 0 }, { x: 0.25, y: 0 }, { x: 0, y: 0.5 }, { x: 0.25, y: 1 },
    ]);
  }

  if (shape.prototype === 'cloud') {
    return polygonGeometry([
      { x: 0.18, y: 0.18 }, { x: 0.05, y: 0.32 }, { x: 0.08, y: 0.55 },
      { x: 0.2, y: 0.68 }, { x: 0.27, y: 0.88 }, { x: 0.48, y: 0.93 },
      { x: 0.62, y: 0.82 }, { x: 0.78, y: 0.88 }, { x: 0.93, y: 0.7 },
      { x: 0.9, y: 0.5 }, { x: 1, y: 0.36 }, { x: 0.88, y: 0.16 },
      { x: 0.65, y: 0.12 }, { x: 0.48, y: 0.2 }, { x: 0.32, y: 0.1 }, { x: 0.18, y: 0.18 },
    ]);
  }

  if (shape.prototype === 'startEnd') {
    return polygonGeometry([
      { x: 0.12, y: 0 }, { x: 0.88, y: 0 }, { x: 1, y: 0.22 }, { x: 1, y: 0.78 },
      { x: 0.88, y: 1 }, { x: 0.12, y: 1 }, { x: 0, y: 0.78 }, { x: 0, y: 0.22 }, { x: 0.12, y: 0 },
    ]);
  }

  return `      <Section N="Geometry" IX="0">
        <Cell N="NoFill" V="0"/>
        <Cell N="NoLine" V="0"/>
        <Row T="RelMoveTo" IX="1"><Cell N="X" V="0"/><Cell N="Y" V="0"/></Row>
        <Row T="RelLineTo" IX="2"><Cell N="X" V="1"/><Cell N="Y" V="0"/></Row>
        <Row T="RelLineTo" IX="3"><Cell N="X" V="1"/><Cell N="Y" V="1"/></Row>
        <Row T="RelLineTo" IX="4"><Cell N="X" V="0"/><Cell N="Y" V="1"/></Row>
        <Row T="RelLineTo" IX="5"><Cell N="X" V="0"/><Cell N="Y" V="0"/></Row>
      </Section>`;
}

function polygonGeometry(points: Array<{ x: number; y: number }>): string {
  return `      <Section N="Geometry" IX="0">
        <Cell N="NoFill" V="0"/>
        <Cell N="NoLine" V="0"/>
${points.map((point, index) => `        <Row T="${index === 0 ? 'RelMoveTo' : 'RelLineTo'}" IX="${index + 1}"><Cell N="X" V="${formatNumber(point.x)}"/><Cell N="Y" V="${formatNumber(point.y)}"/></Row>`).join('\n')}
      </Section>`;
}

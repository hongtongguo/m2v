import { createReadStream } from 'node:fs';
import { XMLParser } from 'fast-xml-parser';
import unzipper from 'unzipper';
import { packagePaths } from './package-paths.js';

export async function validateVsdxPackage(
  outputPath: string,
  minimumShapes = 0,
): Promise<void> {
  const files = new Map<string, Buffer>();
  const directory = await createReadStream(outputPath).pipe(unzipper.Parse({ forceStream: true }));

  for await (const entry of directory) {
    const chunks: Buffer[] = [];
    for await (const chunk of entry) {
      chunks.push(Buffer.from(chunk));
    }
    files.set(entry.path, Buffer.concat(chunks));
  }

  for (const required of Object.values(packagePaths)) {
    if (!files.has(required)) {
      throw new Error(`Missing required VSDX package part: ${required}`);
    }
  }

  const pageXml = files.get(packagePaths.page1)?.toString('utf8') ?? '';
  const parsed = new XMLParser({ ignoreAttributes: false }).parse(pageXml) as {
    PageContents?: { Shapes?: { Shape?: unknown } };
  };
  const shapes = parsed.PageContents?.Shapes?.Shape;
  const count = Array.isArray(shapes) ? shapes.length : shapes ? 1 : 0;
  if (count < minimumShapes) {
    throw new Error(`page1.xml contains ${count} shapes, expected at least ${minimumShapes}`);
  }

  const shapeList = Array.isArray(shapes) ? shapes : shapes ? [shapes] : [];
  for (const shape of shapeList as Array<{
    '@_ID'?: string;
    Cell?: Array<{ '@_N'?: string; '@_V'?: string }>;
  }>) {
    const cells = Array.isArray(shape.Cell) ? shape.Cell : [];
    for (const dimension of ['Width', 'Height']) {
      const cell = cells.find((item) => item['@_N'] === dimension);
      const value = Number.parseFloat(cell?.['@_V'] ?? '');
      if (Number.isFinite(value) && value < 0) {
        throw new Error(`shape ${shape['@_ID'] ?? '<unknown>'} has negative ${dimension}: ${value}`);
      }
    }
  }
}

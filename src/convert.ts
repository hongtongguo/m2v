import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { buildElkGraph } from './layout/build-elk-graph.js';
import { positionedFromElk } from './layout/run-elk-layout.js';
import { parseMermaidDiagram } from './diagram/parse-diagram.js';
import { layoutDiagram } from './diagram/layout-diagram.js';
import { toDebugJson } from './shared/debug-json.js';
import { writeVsdx } from './vsdx/write-vsdx.js';

export async function convertMermaidToVsdx(options: {
  source: string;
  inputPath?: string;
  outputPath: string;
  templatePath?: string;
  debugDir?: string;
}): Promise<{
  nodes: number;
  edges: number;
  warnings: number;
}> {
  const templatePath =
    options.templatePath ?? path.resolve(process.cwd(), 'templates/basic-flowchart.template.vsdx');

  const diagram = await parseMermaidDiagram(options.source);
  const extracted = diagram.value;

  if (options.debugDir) {
    await mkdir(options.debugDir, { recursive: true });
    await writeJson(options.debugDir, 'parse-result.json', toDebugJson(diagram));
    await writeJson(options.debugDir, 'diagram-ir.json', toDebugJson(diagram));
    if (diagram.type === 'flowchart') {
      await writeJson(options.debugDir, 'extracted-flowchart.json', diagram.value);
      await writeJson(options.debugDir, 'elk-input.json', buildElkGraph(diagram.value));
    }
  }

  const positioned = await layoutDiagram(diagram);

  if (options.debugDir) {
    await writeJson(options.debugDir, 'positioned-diagram.json', positioned);
    if (diagram.type === 'flowchart') {
      await writeJson(options.debugDir, 'elk-output.json', positionedFromElk(diagram.value, buildElkGraph(diagram.value)));
      await writeJson(options.debugDir, 'positioned-flowchart.json', positioned);
    }
  }

  await writeVsdx({
    positioned,
    templatePath,
    outputPath: options.outputPath,
    debugDir: options.debugDir,
  });

  if (options.debugDir) {
    await writeFile(
      path.join(options.debugDir, 'conversion-report.md'),
      [
        '# mmd2vsdx conversion report',
        '',
        `Input: ${options.inputPath ?? '<stdin>'}`,
        `Output: ${options.outputPath}`,
        `Nodes: ${positioned.nodes.length}`,
        `Edges: ${positioned.edges.length}`,
        `Warnings: ${positioned.warnings.length}`,
        '',
      ].join('\n'),
    );
  }

  return {
    nodes: positioned.nodes.length,
    edges: positioned.edges.length,
    warnings: positioned.warnings.length,
  };
}

async function writeJson(debugDir: string, fileName: string, value: unknown): Promise<void> {
  await writeFile(path.join(debugDir, fileName), `${JSON.stringify(value, null, 2)}\n`);
}

import { mkdir, readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { convertMermaidToVsdx } from '../dist/src/convert.js';

const root = path.resolve(import.meta.dirname, '..');
const inputRoot = path.join(root, 'fixtures', 'multi');
const outputRoot = path.join(root, 'artifacts', 'multi');
const types = ['sequence', 'er', 'architecture', 'mindmap', 'pie'];

for (const type of types) {
  const outputDir = path.join(outputRoot, type);
  await mkdir(outputDir, { recursive: true });
  const files = (await readdir(path.join(inputRoot, type))).filter((file) => file.endsWith('.mmd')).sort();
  for (const file of files) {
    const name = path.basename(file, '.mmd');
    const inputPath = path.join(inputRoot, type, file);
    await convertMermaidToVsdx({
      source: await readFile(inputPath, 'utf8'),
      inputPath,
      outputPath: path.join(outputDir, `${name}.vsdx`),
      debugDir: path.join(outputDir, `${name}-debug`),
    });
  }
}

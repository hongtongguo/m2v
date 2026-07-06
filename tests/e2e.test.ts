import { execFile } from 'node:child_process';
import { mkdtemp, readdir, stat, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { describe, expect, it } from 'vitest';
import { rootDir } from './helpers.js';
import { validateVsdxPackage } from '../src/vsdx/validate-vsdx-package.js';

const execFileAsync = promisify(execFile);

describe('mmd2vsdx e2e', () => {
  it('converts simple, decision, and chinese fixtures', async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), 'mmd2vsdx-e2e-'));
    for (const name of ['simple', 'decision', 'chinese']) {
      const output = path.join(dir, `${name}.vsdx`);
      await execFileAsync('node', [
        '--import',
        'tsx',
        path.join(rootDir, 'bin/mmd2vsdx.ts'),
        path.join(rootDir, `fixtures/${name}.mmd`),
        '-o',
        output,
      ]);
      expect((await stat(output)).size).toBeGreaterThan(0);
      await validateVsdxPackage(output);
    }
  }, 20_000);

  it('writes debug files', async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), 'mmd2vsdx-debug-'));
    const debugDir = path.join(dir, 'debug');
    await execFileAsync('node', [
      '--import',
      'tsx',
      path.join(rootDir, 'bin/mmd2vsdx.ts'),
      path.join(rootDir, 'fixtures/simple.mmd'),
      '-o',
      path.join(dir, 'simple.vsdx'),
      '--debug-dir',
      debugDir,
    ]);
    const files = await readdir(debugDir);
    expect(files).toEqual(
      expect.arrayContaining([
        'parse-result.json',
        'extracted-flowchart.json',
        'elk-input.json',
        'elk-output.json',
        'positioned-flowchart.json',
        'visio-model.json',
        'page1.xml',
        'conversion-report.md',
      ]),
    );
  }, 20_000);

  it('returns non-zero for unsupported diagram type', async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), 'mmd2vsdx-bad-'));
    const input = path.join(dir, 'bad.mmd');
    await writeFile(input, 'classDiagram\nA <|-- B');
    await expect(
      execFileAsync('node', [
        '--import',
        'tsx',
        path.join(rootDir, 'bin/mmd2vsdx.ts'),
        input,
        '-o',
        path.join(dir, 'bad.vsdx'),
      ]),
    ).rejects.toMatchObject({ code: 2 });
  }, 20_000);
});

import { mkdtemp, stat } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { rootDir } from './helpers.js';
import { mockPositioned } from './vsdx-model.test.js';
import { validateVsdxPackage } from '../src/vsdx/validate-vsdx-package.js';
import { writeVsdx } from '../src/vsdx/write-vsdx.js';

describe('writeVsdx', () => {
  it('generates a valid non-empty zip package', async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), 'mmd2vsdx-'));
    const outputPath = path.join(dir, 'out.vsdx');
    await writeVsdx({
      positioned: mockPositioned,
      templatePath: path.join(rootDir, 'templates/basic-flowchart.template.vsdx'),
      outputPath,
    });
    expect((await stat(outputPath)).size).toBeGreaterThan(0);
    await expect(validateVsdxPackage(outputPath, 3)).resolves.toBeUndefined();
  });
});

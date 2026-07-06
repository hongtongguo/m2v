import { readFile } from 'node:fs/promises';
import path from 'node:path';

export const rootDir = path.resolve(import.meta.dirname, '..');

export async function readFixture(name: string): Promise<string> {
  return readFile(path.join(rootDir, 'fixtures', name), 'utf8');
}

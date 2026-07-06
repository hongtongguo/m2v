import { createReadStream } from 'node:fs';
import unzipper from 'unzipper';

export async function listZipEntries(zipPath: string): Promise<string[]> {
  const directory = await createReadStream(zipPath).pipe(unzipper.Parse({ forceStream: true }));
  const entries: string[] = [];
  for await (const entry of directory) {
    entries.push(entry.path);
    entry.autodrain();
  }
  return entries;
}

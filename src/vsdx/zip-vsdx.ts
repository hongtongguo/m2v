import { createWriteStream } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import yazl from 'yazl';

export async function zipVsdx(files: Map<string, string | Buffer>, outputPath: string): Promise<void> {
  await mkdir(path.dirname(outputPath), { recursive: true });
  const zip = new yazl.ZipFile();
  for (const [filePath, content] of files) {
    zip.addBuffer(Buffer.isBuffer(content) ? content : Buffer.from(content), filePath);
  }
  zip.end();

  await new Promise<void>((resolve, reject) => {
    zip.outputStream
      .pipe(createWriteStream(outputPath))
      .on('close', resolve)
      .on('error', reject);
  });
}

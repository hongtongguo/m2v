import { readFile } from 'node:fs/promises';
import { stdin } from 'node:process';
import { Command } from 'commander';
import { ConversionError, FileSystemConversionError } from './shared/errors.js';
import { convertMermaidToVsdx } from './convert.js';

export async function runCli(argv: string[] = process.argv): Promise<void> {
  const program = new Command();
  program
    .name('mmd2vsdx')
    .argument('[input]', 'Mermaid input file. Reads stdin when omitted.')
    .requiredOption('-o, --output <path>', 'Output .vsdx path')
    .option('--debug-dir <path>', 'Write debug artifacts')
    .option('--template <path>', 'Template .vsdx path')
    .parse(argv);

  const inputPath = program.args[0] as string | undefined;
  const options = program.opts<{
    output: string;
    debugDir?: string;
    template?: string;
  }>();

  try {
    const source = inputPath ? await readFile(inputPath, 'utf8') : await readStdin();
    const result = await convertMermaidToVsdx({
      source,
      inputPath,
      outputPath: options.output,
      templatePath: options.template,
      debugDir: options.debugDir,
    });

    console.log(`Converted ${inputPath ?? '<stdin>'} -> ${options.output}`);
    console.log(`Nodes: ${result.nodes}`);
    console.log(`Edges: ${result.edges}`);
    console.log(`Warnings: ${result.warnings}`);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      const fsError = new FileSystemConversionError((error as Error).message, { cause: error });
      printAndExit(fsError);
      return;
    }
    if (error instanceof ConversionError) {
      printAndExit(error);
      return;
    }
    printAndExit(new ConversionError(error instanceof Error ? error.message : String(error), 'UNKNOWN', 1));
  }
}

async function readStdin(): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of stdin) {
    chunks.push(Buffer.from(chunk));
  }
  return Buffer.concat(chunks).toString('utf8');
}

function printAndExit(error: ConversionError): never {
  console.error(error.message);
  process.exit(error.exitCode);
}

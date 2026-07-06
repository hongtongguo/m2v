import type { ConversionWarning } from '../shared/types.js';

export type SourceDocument = { original: string; normalized: string; lineMap: number[]; warnings: ConversionWarning[] };

export function normalizeSourceWithMap(source: string): SourceDocument {
  const original = source.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  let lines = original.split('\n').map((text, index) => ({ text, line: index + 1 }));
  const warnings: ConversionWarning[] = [];
  const first = lines.findIndex((line) => line.text.trim().length > 0);
  if (first >= 0 && /^```(?:mermaid)?\s*$/i.test(lines[first]!.text.trim())) {
    lines.splice(first, 1);
    const last = lines.map((line) => line.text.trim()).lastIndexOf('```');
    if (last >= 0) lines.splice(last, 1);
  }
  const frontmatter = lines.findIndex((line) => line.text.trim().length > 0);
  if (frontmatter >= 0 && lines[frontmatter]!.text.trim() === '---') {
    const end = lines.findIndex((line, index) => index > frontmatter && line.text.trim() === '---');
    if (end >= 0) lines.splice(frontmatter, end - frontmatter + 1);
  }
  lines = lines.filter((line) => {
    if (/^\s*%%\{[\s\S]*\}%%\s*$/.test(line.text)) {
      warnings.push({ code: 'MERMAID_INIT_DIRECTIVE_IGNORED', message: 'Mermaid init directive is not rendered.' });
      return false;
    }
    return true;
  });
  return { original, normalized: lines.map((line) => line.text).join('\n'), lineMap: lines.map((line) => line.line), warnings };
}


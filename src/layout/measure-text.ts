export function measureTextBox(text: string): { width: number; height: number } {
  const maxContentWidth = 320 - 32;
  const lines = wrapText(text, maxContentWidth);
  const widest = Math.max(...lines.map((line) => measureLine(line)), 0);

  return {
    width: Math.min(320, Math.max(125, widest + 32)),
    height: Math.max(55, lines.length * 22 + 28),
  };
}

function wrapText(text: string, maxWidth: number): string[] {
  const lines: string[] = [];
  let current = '';

  for (const char of text) {
    const candidate = current + char;
    if (current && measureLine(candidate) > maxWidth) {
      lines.push(current);
      current = char;
    } else {
      current = candidate;
    }
  }

  if (current) {
    lines.push(current);
  }

  return lines.length > 0 ? lines : [''];
}

function measureLine(line: string): number {
  let width = 0;
  for (const char of line) {
    width += /[\u3400-\u9fff\uff00-\uffef]/u.test(char) ? 14 : 8;
  }
  return width;
}

import { escapeXml } from './xml.js';

export function textXml(text: string): string {
  return `<Text>${escapeXml(text)}</Text>`;
}

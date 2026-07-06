export function connectRecordXml(fromSheet: number, toSheet: number): string {
  return `<Connect FromSheet="${fromSheet}" ToSheet="${toSheet}"/>`;
}

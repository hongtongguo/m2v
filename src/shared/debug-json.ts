export function toDebugJson(value: unknown): unknown {
  if (value instanceof Map) {
    return {
      __type: 'Map',
      entries: Array.from(value.entries()).map(([key, entryValue]) => [
        toDebugJson(key),
        toDebugJson(entryValue),
      ]),
    };
  }

  if (value instanceof Set) {
    return {
      __type: 'Set',
      values: Array.from(value.values()).map((entry) => toDebugJson(entry)),
    };
  }

  if (Array.isArray(value)) {
    return value.map((entry) => toDebugJson(entry));
  }

  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([key, entryValue]) => [key, toDebugJson(entryValue)]),
    );
  }

  return value;
}

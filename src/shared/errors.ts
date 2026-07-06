export class ConversionError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly exitCode: number,
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = 'ConversionError';
  }
}

export class UnsupportedDiagramError extends ConversionError {
  constructor(diagramType: string) {
    super(`Unsupported diagram type: ${diagramType}`, 'UNSUPPORTED_DIAGRAM_TYPE', 2);
  }
}

export class MermaidParseError extends ConversionError {
  constructor(message: string) {
    super(`Mermaid parse error: ${message}`, 'MERMAID_PARSE_ERROR', 1);
  }
}

export class DiagramValidationError extends ConversionError {
  constructor(message: string) {
    super(`Diagram validation error: ${message}`, 'DIAGRAM_VALIDATION_ERROR', 1);
  }
}

export class LayoutError extends ConversionError {
  constructor(message: string, options?: ErrorOptions) {
    super(`Layout failed: ${message}`, 'LAYOUT_FAILED', 3, options);
  }
}

export class VsdxWriteError extends ConversionError {
  constructor(message: string, options?: ErrorOptions) {
    super(`VSDX generation failed: ${message}`, 'VSDX_WRITE_FAILED', 4, options);
  }
}

export class FileSystemConversionError extends ConversionError {
  constructor(message: string, options?: ErrorOptions) {
    super(`File system error: ${message}`, 'FILESYSTEM_ERROR', 5, options);
  }
}

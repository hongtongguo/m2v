export type TemplateInspection = {
  prototypeNames: string[];
};

export function inspectTemplate(): TemplateInspection {
  return {
    prototypeNames: [
      'mmd2vsdx_process',
      'mmd2vsdx_decision',
      'mmd2vsdx_start_end',
      'mmd2vsdx_database',
      'mmd2vsdx_data',
      'mmd2vsdx_predefined_process',
      'mmd2vsdx_circle',
      'mmd2vsdx_connector',
    ],
  };
}

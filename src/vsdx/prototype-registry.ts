import type { VisioPrototypeName } from '../shared/types.js';

export function prototypeNameToTemplateName(prototype: VisioPrototypeName): string {
  const names: Record<VisioPrototypeName, string> = {
    process: 'mmd2vsdx_process',
    decision: 'mmd2vsdx_decision',
    startEnd: 'mmd2vsdx_start_end',
    database: 'mmd2vsdx_database',
    data: 'mmd2vsdx_data',
    predefinedProcess: 'mmd2vsdx_predefined_process',
    circle: 'mmd2vsdx_circle',
    cloud: 'mmd2vsdx_cloud',
    hexagon: 'mmd2vsdx_hexagon',
    connector: 'mmd2vsdx_connector',
  };
  return names[prototype];
}

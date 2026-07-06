# Visio File Viewer visual validation

All 100 generated VSDX files under this directory were opened individually in Visio File Viewer and visually inspected.

| Directory | Files | Result |
|---|---:|---|
| sequence | 01–20 | PASS |
| er | 01–20 | PASS |
| architecture | 01–20 | PASS |
| mindmap | 01–20 | PASS |
| pie | 01–20 | PASS |

Checks included page bounds, text readability, node/edge presence, arrow semantics, containment, duplicate-node preservation, shape differentiation, Unicode, long text, and scrolling to the bottom of tall diagrams.

Issues found and fixed during visual validation:

- Preserved sequence open and cross arrowheads through layout and VSDX geometry.
- Included edge labels in page bounds and used ELK label positions.
- Included reverse-declaration edges in ELK layout to prevent label/node overlap.
- Preserved nested architecture group containment and rendered junctions as small circles.
- Added editable rounded, circle, cloud, hexagon, and bang geometries for mindmaps.
- Made duplicate mindmap node IDs unique so same-label nodes are not merged.
- Accepted sequence headers after leading comments instead of assuming line one.
- Preserved meaningful precision for tiny non-zero pie percentages.

# Multi-diagram fixture coverage

Every directory contains 20 intentionally distinct Mermaid sources. The automated test asserts the union of these files covers every parser/layout branch currently supported by `mmd2vsdx`. Ten additional invalid fixtures under `fixtures/multi-invalid` verify controlled failures.

| Type | Cases covered |
|---|---|
| sequence | aliases, actor/implicit participants, solid/dotted/open/cross/async arrows, autonumber, activation shorthand and statements, self-message, left/right/over notes, all fragments, leading comments, 10 participants, 24 messages, nesting, XML characters, Unicode, long labels |
| er | TD/LR, all four cardinalities, identifying/non-identifying, PK/FK/UK, comments, alias, entity-only, self/multi-edge/dense relationships, declaration order, 12-node chain, XML-safe long text, Unicode |
| architecture | standalone services, groups, four-level nested groups, group edges, junction fan-out, no/end/both/reverse arrows, containment, vertical ports, 10-service chain, disconnected components, long labels |
| mindmap | all seven shapes, single root, depth 8, 20 siblings, balanced/uneven trees, repeated labels, XML characters, multilingual Unicode, long wrapping |
| pie | title/no title, showData on/off, single/20 slices, tiny decimal/near-safe-integer values, precision, non-100 totals, XML characters, whitespace, Unicode, comments |

The scope is the support contract in `spec-multi-diagram.md`; explicitly documented degradation behavior (for example editable pie legend bars) is treated as expected output.

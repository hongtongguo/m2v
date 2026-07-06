# mmd2vsdx

Convert Mermaid diagrams into editable Visio `.vsdx` files.

## Install

```bash
npm install
npm run build
```

## CLI

```bash
mmd2vsdx input.mmd -o output.vsdx
mmd2vsdx -o output.vsdx < input.mmd
mmd2vsdx input.mmd -o output.vsdx --debug-dir ./debug
mmd2vsdx input.mmd -o output.vsdx --template ./template.vsdx
```

From this repository:

```bash
node dist/bin/mmd2vsdx.js fixtures/simple.mmd -o out/simple.vsdx
```

## Supported Mermaid

Supported Mermaid diagrams:

- `flowchart` / `graph`
- `sequenceDiagram`
- `erDiagram`
- `architecture-beta`
- `mindmap`
- `pie`

Flowcharts support `TD`, `TB`, `BT`, `LR`, and `RL` directions. `TB` is normalized to `TD`.

Supported nodes include process, start/end, decision, database, data, predefined process, and circle forms. Supported edges include normal, dotted, thick, bidirectional arrows, and labels written as `-- label -->` or `-->|label|`.

## Limits

This is a local CLI only. It does not repair Mermaid with an LLM or embed the full diagram as an image. Architecture icons use text placeholders, pie slices use editable legend bars, mindmap icon/class metadata has a basic visual treatment, and sequence actor links do not render interactive menus. Subgraph containers are preserved in metadata but are not rendered as Visio containers yet.

## Debug Mode

Pass `--debug-dir` to write intermediate artifacts:

```text
parse-result.json
diagram-ir.json
positioned-diagram.json
extracted-flowchart.json
elk-input.json
elk-output.json
positioned-flowchart.json
visio-model.json
page1.xml
conversion-report.md
```

## Template

`templates/basic-flowchart.template.vsdx` is required to exist. The writer currently generates a minimal editable VSDX package directly and validates the required package parts. Custom template paths are accepted and checked for existence.

## Manual Visio Check

Open the generated `.vsdx` in Microsoft Visio. Verify that shapes are selectable and editable, text can be changed, connectors are visible, and Chinese text is preserved.

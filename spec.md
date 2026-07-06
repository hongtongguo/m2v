# Codex Subagents 拆分：mmd2vsdx CLI

> 本文只描述现有 `flowchart / graph` 转 VSDX 功能。新增图类型支持见 [spec-multi-diagram.md](./spec-multi-diagram.md)。

## 项目总目标

实现一个本地 CLI：

```bash
mmd2vsdx input.mmd -o output.vsdx
```

输入合法 Mermaid flowchart，输出可编辑 Visio `.vsdx` 文件。

核心链路：

```text
Mermaid source
→ Mermaid AST
→ Flowchart nodes/edges
→ ELK layout
→ VSDX writer
→ output.vsdx
```

禁止：

```text
- 不使用 LLM 修复 Mermaid
- 不使用 SVG 嵌入作为主路径
- 不使用 Microsoft Visio COM 自动化
- 不使用 Aspose / yFiles / JointJS+ 等商业库
- 不做 Web 服务
- 不做 GUI
```

---

# 推荐 Codex 执行方式

不要一上来让多个 subagent 随意开工。先让主 agent 创建共享契约和测试骨架，再让 subagents 并行。

执行顺序：

```text
Step 0：主 agent 创建项目骨架、共享类型、fixtures
Step 1：subagent-parser 实现 Mermaid -> AST
Step 2：subagent-layout 实现 AST/flowchart extract -> ELK layout
Step 3：subagent-vsdx 实现 PositionedFlowchart -> VSDX
Step 4：主 agent 集成 CLI 和端到端测试
```

---

# Step 0：主 agent 预处理任务

## 目标

先创建所有 subagent 都要依赖的公共文件，避免 subagent 之间互相改接口。

## 任务说明

创建 TypeScript 项目骨架。

必须创建：

```text
package.json
tsconfig.json
README.md

src/
  convert.ts
  cli.ts

src/shared/
  types.ts
  errors.ts
  debug-json.ts

fixtures/
  simple.mmd
  decision.mmd
  branch.mmd
  lr.mmd
  chinese.mmd
  edge-labels.mmd
  styles.mmd
  subgraph.mmd

tests/
  smoke.test.ts
```

## package 依赖

安装或写入：

```text
typescript
tsx
vitest
commander
mermaid-ast
elkjs
fast-xml-parser 或 @xmldom/xmldom
unzipper 或 yauzl
yazl 或 archiver
```

## 共享类型：src/shared/types.ts

必须定义这些类型，后续 subagent 不允许私自修改字段名。

```ts
export type Direction = 'TD' | 'BT' | 'LR' | 'RL';

export type ParseResult = {
  diagramType: 'flowchart';
  normalizedDirection: Direction;
  ast: unknown;
  warnings: ConversionWarning[];
};

export type FlowchartExtract = {
  direction: Direction;
  nodes: FlowchartNode[];
  edges: FlowchartEdge[];
  subgraphs: FlowchartSubgraph[];
  warnings: ConversionWarning[];
};

export type FlowchartNode = {
  id: string;
  text: string;
  shape: MermaidNodeShape;
  classes?: string[];
  style?: FlowchartStyle;
};

export type MermaidNodeShape =
  | 'process'
  | 'startEnd'
  | 'decision'
  | 'database'
  | 'data'
  | 'predefinedProcess'
  | 'circle'
  | 'unknown';

export type FlowchartEdge = {
  id: string;
  from: string;
  to: string;
  text?: string;
  arrow: 'none' | 'end' | 'both';
  line: 'normal' | 'dotted' | 'thick';
};

export type FlowchartSubgraph = {
  id: string;
  text?: string;
  nodeIds: string[];
  direction?: Direction;
};

export type FlowchartStyle = {
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  textColor?: string;
};

export type PositionedFlowchart = {
  direction: Direction;
  nodes: PositionedNode[];
  edges: PositionedEdge[];
  subgraphs: FlowchartSubgraph[];
  bounds: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  warnings: ConversionWarning[];
};

export type PositionedNode = FlowchartNode & {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type PositionedEdge = FlowchartEdge & {
  sections?: Array<{
    startPoint?: { x: number; y: number };
    endPoint?: { x: number; y: number };
    bendPoints?: Array<{ x: number; y: number }>;
  }>;
  labelPosition?: { x: number; y: number };
};

export type VisioDocumentModel = {
  page: {
    width: number;
    height: number;
  };
  shapes: VisioShapeModel[];
  connectors: VisioConnectorModel[];
};

export type VisioShapeModel = {
  id: number;
  mermaidId: string;
  prototype: VisioPrototypeName;
  text: string;
  pinX: number;
  pinY: number;
  width: number;
  height: number;
  style?: FlowchartStyle;
};

export type VisioConnectorModel = {
  id: number;
  edgeId: string;
  fromShapeId: number;
  toShapeId: number;
  text?: string;
  arrow: 'none' | 'end' | 'both';
  line: 'normal' | 'dotted' | 'thick';
  points?: Array<{ x: number; y: number }>;
};

export type VisioPrototypeName =
  | 'process'
  | 'decision'
  | 'startEnd'
  | 'database'
  | 'data'
  | 'predefinedProcess'
  | 'circle'
  | 'connector';

export type ConversionWarning = {
  code: string;
  message: string;
  nodeId?: string;
  edgeId?: string;
};
```

## fixtures

创建以下 fixtures。

### fixtures/simple.mmd

```mermaid
flowchart TD
  A[Start] --> B[End]
```

### fixtures/decision.mmd

```mermaid
flowchart TD
  A[Start] --> B{Pass?}
  B -->|Yes| C[Do work]
  B -->|No| D[Stop]
```

### fixtures/branch.mmd

```mermaid
flowchart TD
  A[Start] --> B[Step 1]
  A --> C[Step 2]
  B --> D[End]
  C --> D
```

### fixtures/lr.mmd

```mermaid
flowchart LR
  A[Left] --> B[Middle]
  B --> C[Right]
```

### fixtures/chinese.mmd

```mermaid
flowchart TD
  A[用户提交 Mermaid] --> B{是否有效}
  B -->|是| C[生成 Visio 文件]
  B -->|否| D[返回错误]
```

### fixtures/edge-labels.mmd

```mermaid
flowchart TD
  A[Start] -.-> B[Dotted]
  B ==> C[Thick]
  C <--> D[Both]
  D -- normal label --> E[End]
```

### fixtures/styles.mmd

```mermaid
flowchart TD
  A[Start] --> B[End]
  style A fill:#f9f,stroke:#333,stroke-width:2px,color:#111
```

### fixtures/subgraph.mmd

```mermaid
flowchart TD
  subgraph S1[Group One]
    A[Start] --> B[Step]
  end
  B --> C[End]
```

## Step 0 验收

运行：

```bash
npm install
npm run build
npm test
```

至少保证项目骨架能编译，测试可以运行。

---

# Subagent 1：parser

## 名称

```text
subagent-parser
```

## 目标

实现 Mermaid 源码到 `ParseResult` 的解析层。

只负责：

```text
Mermaid source -> ParseResult
```

不负责：

```text
- 提取 nodes / edges
- ELK layout
- VSDX 生成
- CLI 集成
```

## 允许修改的文件

```text
src/mermaid/
  detect-diagram-type.ts
  normalize-source.ts
  parse-flowchart.ts

src/shared/
  debug-json.ts

tests/
  parse-flowchart.test.ts
```

不要修改：

```text
src/shared/types.ts
src/layout/*
src/vsdx/*
src/convert.ts
src/cli.ts
```

## 必须导出 API

```ts
import type { ParseResult } from '../shared/types';

export function detectDiagramType(source: string): string;

export function parseMermaidFlowchart(source: string): ParseResult;
```

## 功能要求

支持：

```text
flowchart TD
flowchart TB
flowchart BT
flowchart LR
flowchart RL
graph TD
graph TB
graph BT
graph LR
graph RL
```

方向归一化：

```text
TB -> TD
```

非 flowchart / graph 应该抛出明确错误。

非法 Mermaid 应该抛出明确错误。

中文 Mermaid 不应该失败。

## Debug serializer

`mermaid-ast` 的 AST 可能包含 `Map` / `Set`，实现：

```ts
export function toDebugJson(value: unknown): unknown;
```

要求：

```text
- Map 转成 { __type: "Map", entries: [...] }
- Set 转成 { __type: "Set", values: [...] }
- 普通 object / array 保持可 JSON.stringify
```

## 测试要求

创建 `tests/parse-flowchart.test.ts`，覆盖：

```text
1. flowchart TD 可以解析
2. graph LR 可以解析
3. flowchart TB normalizedDirection 为 TD
4. sequenceDiagram 抛 unsupported diagram type 错误
5. 非法 Mermaid 抛 parse error
6. fixtures/chinese.mmd 可以解析
7. toDebugJson 能处理 Map / Set
```

## 验收命令

```bash
npm test -- parse-flowchart
npm run build
```

---

# Subagent 2：extract + layout

## 名称

```text
subagent-layout
```

## 目标

实现：

```text
ParseResult -> FlowchartExtract -> PositionedFlowchart
```

也就是：

```text
从 Mermaid AST 提取 flowchart nodes / edges
然后用 elkjs 做自动布局
```

## 允许修改的文件

```text
src/flowchart/
  extract-flowchart.ts
  normalize-text.ts
  shape-map.ts
  edge-map.ts
  style-map.ts

src/layout/
  measure-text.ts
  build-elk-graph.ts
  run-elk-layout.ts

tests/
  extract-flowchart.test.ts
  layout.test.ts
```

不要修改：

```text
src/shared/types.ts
src/mermaid/*
src/vsdx/*
src/convert.ts
src/cli.ts
```

## 必须导出 API

```ts
import type {
  ParseResult,
  FlowchartExtract,
  PositionedFlowchart,
} from '../shared/types';

export function extractFlowchart(parseResult: ParseResult): FlowchartExtract;

export function measureTextBox(text: string): {
  width: number;
  height: number;
};

export async function runElkLayout(flowchart: FlowchartExtract): Promise<PositionedFlowchart>;
```

## 节点映射要求

支持：

```text
A[Text]       -> process
A(Text)       -> startEnd
A{Text}       -> decision
A[(Text)]     -> database
A[/Text/]     -> data
A[[Text]]     -> predefinedProcess
A((Text))     -> circle
```

未知 shape fallback：

```text
unknown -> process
```

并产生 warning。

## 边映射要求

支持：

```text
A --> B              arrow=end,  line=normal
A --- B              arrow=none, line=normal
A -.-> B             arrow=end,  line=dotted
A ==> B              arrow=end,  line=thick
A -- label --> B     text=label
A -->|label| B       text=label
A <--> B             arrow=both
```

## ELK layout 要求

默认使用：

```ts
{
  'elk.algorithm': 'layered',
  'elk.direction': 'DOWN',
  'elk.edgeRouting': 'ORTHOGONAL',
  'elk.spacing.nodeNode': '50',
  'elk.layered.spacing.nodeNodeBetweenLayers': '80'
}
```

方向映射：

```text
TD -> DOWN
BT -> UP
LR -> RIGHT
RL -> LEFT
```

## 文本尺寸估算

实现 deterministic 的估算，不依赖 canvas/native font。

建议：

```text
英文字符宽度：8 px
中文字符宽度：14 px
padding：32 px
最小宽度：125 px
最小高度：55 px
最大宽度：320 px，超过后换行估算
```

## subgraph 要求

最低要求：

```text
- 遇到 subgraph 不失败
- 保留 subgraph 内的 nodes / edges
- 可以暂不渲染 container
- 若无法完整处理，写 warning
```

## 测试要求

创建：

```text
tests/extract-flowchart.test.ts
tests/layout.test.ts
```

覆盖：

```text
1. simple.mmd 提取 2 nodes / 1 edge
2. decision.mmd 提取 decision 节点和 Yes/No labels
3. edge-labels.mmd 提取 dotted / thick / both / label
4. chinese.mmd 文本提取正确
5. lr.mmd layout 后 X 大体递增
6. simple.mmd TD layout 后 Y 大体递增
7. 每个 positioned node 都有 x/y/width/height
8. subgraph.mmd 不失败
```

## 验收命令

```bash
npm test -- extract-flowchart
npm test -- layout
npm run build
```

---

# Subagent 3：vsdx writer

## 名称

```text
subagent-vsdx
```

## 目标

实现：

```text
PositionedFlowchart -> output.vsdx
```

这个 subagent 可以完全使用 mock `PositionedFlowchart` 开发，不需要等待 Mermaid parser 和 ELK layout。

## 允许修改的文件

```text
src/vsdx/
  coordinate-transform.ts
  build-visio-model.ts
  unzip-vsdx.ts
  zip-vsdx.ts
  package-paths.ts
  load-page-xml.ts
  save-page-xml.ts
  inspect-template.ts
  prototype-registry.ts
  shape-id.ts
  clone-shape.ts
  clone-connector.ts
  patch-xform.ts
  patch-text.ts
  patch-style.ts
  patch-connects.ts
  update-page-size.ts
  recalc-document.ts
  validate-vsdx-package.ts
  write-vsdx.ts

templates/
  basic-flowchart.template.vsdx
  README.md

tests/
  vsdx-model.test.ts
  vsdx-package.test.ts
```

不要修改：

```text
src/shared/types.ts
src/mermaid/*
src/flowchart/*
src/layout/*
src/convert.ts
src/cli.ts
```

## 必须导出 API

```ts
import type {
  PositionedFlowchart,
  VisioDocumentModel,
} from '../shared/types';

export function buildVisioModel(positioned: PositionedFlowchart): VisioDocumentModel;

export async function writeVsdx(options: {
  positioned: PositionedFlowchart;
  templatePath: string;
  outputPath: string;
  debugDir?: string;
}): Promise<void>;
```

## 坐标转换要求

ELK 坐标：

```text
左上角原点
Y 轴向下
px
```

Visio 坐标：

```text
左下角原点
中心点 PinX / PinY
inch
```

规则：

```ts
const pxPerInch = 96;
const marginPx = 96;

widthInch = widthPx / pxPerInch;
heightInch = heightPx / pxPerInch;

pinX = (xPx + widthPx / 2 + marginPx) / pxPerInch;
pinY = (pageHeightPx - (yPx + heightPx / 2 + marginPx)) / pxPerInch;
```

页面大小：

```ts
pageWidthPx = bounds.width + marginPx * 2;
pageHeightPx = bounds.height + marginPx * 2;
```

## template.vsdx 策略

使用：

```text
templates/basic-flowchart.template.vsdx
```

模板中需要包含 prototype shapes，NameU：

```text
mmd2vsdx_process
mmd2vsdx_decision
mmd2vsdx_start_end
mmd2vsdx_database
mmd2vsdx_data
mmd2vsdx_predefined_process
mmd2vsdx_circle
mmd2vsdx_connector
```

如果无法立刻创建真实 Visio template，则先实现：

```text
1. 模板路径存在性校验
2. package validation 框架
3. XML patch 模块
4. 用 tests/fixtures/template-minimal.vsdx 或测试生成 zip 包模拟
```

但最终必须支持真实 `basic-flowchart.template.vsdx`。

## Shape 生成要求

对每个 node：

```text
1. 根据 node.shape 选择 prototype
2. clone prototype XML
3. 分配新 Shape ID
4. 设置 NameU = mmd2vsdx_node_<node.id>
5. patch PinX / PinY / Width / Height
6. patch Text
7. patch fill / stroke / strokeWidth / textColor
```

## Connector 生成要求

对每条 edge：

```text
1. clone connector prototype
2. 分配新 Shape ID
3. 设置 NameU = mmd2vsdx_edge_<edge.id>
4. patch edge label
5. patch arrow
6. patch line style
7. patch begin/end points
8. 写 Connect records
```

优先级：

```text
第一阶段：connector 可见
第二阶段：箭头和 label 正确
第三阶段：connector 尽量 glue 到 shape
```

## Package validation

输出文件必须验证：

```text
- 是 zip
- 包含 [Content_Types].xml
- 包含 _rels/.rels
- 包含 visio/document.xml
- 包含 visio/pages/pages.xml
- 包含 visio/pages/page1.xml
- page1.xml 是合法 XML
- page1.xml 中 shape 数量 >= nodes + edges
```

## Debug 输出

如果传入 `debugDir`，写出：

```text
debug/visio-model.json
debug/page1.xml
```

## 测试要求

使用 mock `PositionedFlowchart`：

```ts
const mockPositioned = {
  direction: 'TD',
  nodes: [
    {
      id: 'A',
      text: '开始',
      shape: 'process',
      x: 0,
      y: 0,
      width: 125,
      height: 55,
    },
    {
      id: 'B',
      text: '是否有效',
      shape: 'decision',
      x: 0,
      y: 120,
      width: 125,
      height: 55,
    },
  ],
  edges: [
    {
      id: 'edge_1',
      from: 'A',
      to: 'B',
      text: '下一步',
      arrow: 'end',
      line: 'normal',
    },
  ],
  subgraphs: [],
  bounds: {
    x: 0,
    y: 0,
    width: 200,
    height: 240,
  },
  warnings: [],
} satisfies PositionedFlowchart;
```

测试覆盖：

```text
1. buildVisioModel 能生成 page / shapes / connectors
2. shape 坐标转换正确
3. 中文文本保留
4. connector fromShapeId / toShapeId 正确
5. writeVsdx 能生成非空文件
6. 输出文件是合法 zip
7. 必要 VSDX package 文件存在
```

## 验收命令

```bash
npm test -- vsdx
npm run build
```

---

# Subagent 4：cli integration

## 名称

```text
subagent-integration
```

## 目标

只负责把前面三个 subagent 的模块串起来，形成最终 CLI。

## 允许修改的文件

```text
src/convert.ts
src/cli.ts
bin/mmd2vsdx.ts
src/diagnostics/
README.md
package.json
tests/e2e.test.ts
```

不要大幅修改：

```text
src/mermaid/*
src/flowchart/*
src/layout/*
src/vsdx/*
src/shared/types.ts
```

除非是修正 import path 或明显集成错误。

## 必须实现 API

```ts
export async function convertMermaidToVsdx(options: {
  source: string;
  inputPath?: string;
  outputPath: string;
  templatePath?: string;
  debugDir?: string;
}): Promise<{
  nodes: number;
  edges: number;
  warnings: number;
}>;
```

内部调用：

```text
parseMermaidFlowchart()
→ extractFlowchart()
→ runElkLayout()
→ writeVsdx()
```

## CLI 要求

支持：

```bash
mmd2vsdx input.mmd -o output.vsdx
mmd2vsdx -o output.vsdx < input.mmd
mmd2vsdx input.mmd -o output.vsdx --debug-dir ./debug
mmd2vsdx input.mmd -o output.vsdx --template ./template.vsdx
```

## 退出码

```text
0  成功
1  输入非法 / Mermaid parse error
2  不支持的 Mermaid diagram type
3  布局失败
4  VSDX 生成失败
5  文件系统错误
```

## 普通输出

成功时打印：

```text
Converted input.mmd -> output.vsdx
Nodes: 4
Edges: 4
Warnings: 0
```

## Debug report

当 `--debug-dir` 存在时，最终 debug 目录应包含：

```text
parse-result.json
extracted-flowchart.json
elk-input.json
elk-output.json
positioned-flowchart.json
visio-model.json
page1.xml
conversion-report.md
```

如果某些文件由对应模块生成，integration 只负责确保路径正确、最终文件存在。

## E2E 测试

创建 `tests/e2e.test.ts`。

测试：

```text
1. mmd2vsdx fixtures/simple.mmd -o out/simple.vsdx
2. mmd2vsdx fixtures/decision.mmd -o out/decision.vsdx
3. mmd2vsdx fixtures/chinese.mmd -o out/chinese.vsdx
4. debug-dir 模式输出必要 debug 文件
5. unsupported diagram type 返回非 0
```

## README

README 必须说明：

```text
1. 安装方式
2. CLI 用法
3. 支持的 Mermaid 语法
4. 当前限制
5. debug 模式
6. template.vsdx 要求
7. 如何用 Visio 人工验证
```

## 验收命令

```bash
npm run build
npm test
node dist/bin/mmd2vsdx.js fixtures/simple.mmd -o out/simple.vsdx
node dist/bin/mmd2vsdx.js fixtures/chinese.mmd -o out/chinese.vsdx --debug-dir out/debug-chinese
```

---

# 给 Codex 的总控 Prompt

把下面这段作为主任务 prompt。

```text
你要实现 mmd2vsdx CLI：输入 Mermaid flowchart，输出可编辑 Visio .vsdx。

请按 subagent 工作包拆分执行，不要让不同 subagent 大范围修改同一批文件。

第一步先创建共享类型、fixtures、项目骨架。共享类型放在 src/shared/types.ts，后续 subagent 不要私自改字段名。

然后并行或分阶段执行四个工作包：

1. subagent-parser：
   只实现 src/mermaid/* 和 tests/parse-flowchart.test.ts。
   目标是 Mermaid source -> ParseResult。

2. subagent-layout：
   只实现 src/flowchart/*、src/layout/* 和对应 tests。
   目标是 ParseResult -> FlowchartExtract -> PositionedFlowchart。

3. subagent-vsdx：
   只实现 src/vsdx/*、templates/* 和对应 tests。
   目标是 PositionedFlowchart -> output.vsdx。
   可以使用 mock PositionedFlowchart 开发，不要依赖 parser/layout 完成。

4. subagent-integration：
   只实现 src/convert.ts、src/cli.ts、bin/mmd2vsdx.ts、README 和 e2e tests。
   目标是串起 parse -> extract -> layout -> writeVsdx，形成最终 CLI。

禁止：
- 不要使用 LLM 修复 Mermaid
- 不要使用 SVG 嵌入作为主路径
- 不要依赖本机安装 Microsoft Visio
- 不要使用商业库
- 不要做 Web 服务或 GUI

最终验收：
- npm install 成功
- npm run build 成功
- npm test 成功
- mmd2vsdx fixtures/simple.mmd -o out/simple.vsdx 成功
- mmd2vsdx fixtures/decision.mmd -o out/decision.vsdx 成功
- mmd2vsdx fixtures/chinese.mmd -o out/chinese.vsdx --debug-dir out/debug-chinese 成功
- 输出 .vsdx 是合法 zip package，包含 [Content_Types].xml、_rels/.rels、visio/document.xml、visio/pages/pages.xml、visio/pages/page1.xml
- README 写清楚用法、支持范围、限制和人工 Visio 验证方式
```

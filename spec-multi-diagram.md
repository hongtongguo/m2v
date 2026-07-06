# mmd2vsdx 新增 Mermaid 图类型支持 Spec

> 本文只描述新增的 `sequenceDiagram`、`erDiagram`、`architecture-beta`、`mindmap`、`pie` 支持；现有 `flowchart / graph` 基线见 [spec.md](./spec.md)。

## 背景

当前实现链路是：

```text
Mermaid source
→ parseMermaidFlowchart
→ FlowchartExtract
→ PositionedFlowchart
→ VisioDocumentModel
→ VSDX
```

这个链路把 `flowchart / graph` 作为唯一领域模型。新增 `sequenceDiagram`、`erDiagram`、`architecture-beta`、`mindmap`、`pie` 后，不能继续把所有图强行转成 `FlowchartExtract`，否则会丢失语义：

- `sequenceDiagram` 的核心是 participant/lifeline/message/note/fragment。
- `erDiagram` 的核心是 entity/attribute/cardinality/relationship。
- `architecture-beta` 的核心是 group/service/junction/edge/icon。
- `mindmap` 的核心是层级树。
- `pie` 的核心是 section/value，不是节点连线图。

## 技术调研结论

Mermaid 官方文档当前版本显示为 11.15.0。

参考资料：

- Sequence diagram：`https://mermaid.ai/open-source/syntax/sequenceDiagram.html`
- ER diagram：`https://mermaid.ai/open-source/syntax/entityRelationshipDiagram.html`
- Architecture diagram：`https://mermaid.ai/open-source/syntax/architecture.html`
- Mindmap：`https://mermaid.ai/open-source/syntax/mindmap.html`
- Pie chart：`https://mermaid.ai/open-source/syntax/pie.html`

本项目已依赖 `mermaid-ast@0.8.2`。本地检查结论：

- `mermaid-ast` 已导出 `parseSequence`、`parseErDiagram`、`parsePie`、`parseAsync`；包根入口未导出 `parseMindmap`。
- `parsePie` 是 async parser；统一入口必须允许 async parse。
- `mermaid-ast` 的通用 `detectDiagramType / parse / parseAsync` 不支持 `architecture-beta`。
- 其传递依赖 `@mermaid-js/parser@0.6.3` 已支持 `parse('architecture', source)`；应提升为直接依赖并通过 adapter 使用。

因此推荐方案：

```text
保留现有 flowchart 路径
+ 新增 Mermaid diagram dispatcher
+ 新增各图类型 Domain Model
+ 新增统一 PositionedDiagram / VisioDocumentModel adapter
+ architecture-beta 使用官方 `@mermaid-js/parser` adapter
```

## 非目标

第一阶段不做：

- 不使用 SVG 嵌入作为主输出路径。
- 不实现 Mermaid 所有图类型。
- 不追求与 Mermaid renderer 像素级一致。
- 不支持交互能力，例如 sequence actor link 菜单。
- 不支持 Mermaid icon pack 的真实图标渲染；icon 先以文本或基础图形占位。
- 不支持通过 LLM 修复非法 Mermaid。
- 不破坏现有 flowchart fixtures、debug 文件和 CLI 用法。

## 支持范围 MVP

### sequenceDiagram

必须支持：

- `participant A`
- `actor User`
- `participant A as Alice`
- 隐式 participant：消息里首次出现即创建。
- 消息：`->`、`-->`、`->>`、`-->>`、`-x`、`--x`、`-)`、`--)`
- 激活：`activate A`、`deactivate A`、消息箭头 `+/-` 简化写法如 `A->>+B: call`
- note：`Note left of A: text`、`Note right of A: text`、`Note over A,B: text`
- fragment：`loop`、`alt/else`、`opt`、`par/and`、`critical/option`、`break`
- `autonumber`：保留并渲染编号文本

降级支持：

- `box ... end` 渲染为 participant 背景分组。
- actor link/properties/details 只保留 warning，不渲染交互。
- half-arrow 和 central connection 第一阶段可报 unsupported syntax，错误信息必须明确。

### erDiagram

必须支持：

- entity-only statement。
- relationship statement：`ENTITY ||--o{ OTHER : label`。
- cardinality：`|o`、`||`、`}o`、`}|` 及左右方向变体。
- identifying / non-identifying：`--` 实线、`..` 虚线。
- entity attribute block：

```mermaid
erDiagram
  CUSTOMER {
    string id PK
    string name
  }
```

- entity alias。
- unicode entity/attribute/relationship label。

降级支持：

- classDef / class / style 只转成基础 fill/stroke/textColor；不支持复杂 CSS。
- markdown formatting 去掉 Markdown 标记后作为纯文本进入 Visio。

### architecture-beta

必须支持：

- header：`architecture-beta`
- group：

```text
group public_api(cloud)[Public API]
group private_api(cloud)[Private API] in public_api
```

- service：

```text
service database1(database)[My Database]
service server(server)[Server] in private_api
```

- junction：

```text
junction junctionCenter
junction junctionCenter in private_api
```

- edge：

```text
db:R -- L:server
db:R --> L:server
db:R <-- L:server
db:R <--> L:server
server{group}:B --> T:subnet{group}
```

降级支持：

- icon name 保留到模型；VSDX 第一阶段渲染为基础形状加 icon 文本。
- Mermaid iconify/custom icon pack 不解析真实图标。
- architecture config 中的 `randomize`、`nodeSeparation`、`idealEdgeLengthMultiplier`、`edgeElasticity`、`numIter` 第一阶段只解析并忽略，给 warning。

### mindmap

必须支持：

- header：`mindmap`
- indentation hierarchy。
- root + children。
- node shapes：default、square、rounded、circle、bang、cloud、hexagon。
- icon：`::icon(...)` 保留为文本/metadata。
- class：`:::className` 保留为 classes。

降级支持：

- markdown strings 转纯文本。
- unclear indentation 按 Mermaid 规则：选择最近的更小缩进作为 parent。
- tidy-tree config 第一阶段可忽略并给 warning。

### pie

必须支持：

- header：`pie`
- `showData`
- `title`
- `"label" : positiveNumber`
- 小数值。

降级支持：

- 负数和 0 必须报 parse/validation error。
- label 中 markdown 作为纯文本。
- pie slice 颜色第一阶段使用固定 palette，不支持 Mermaid theme 完整映射。

## 新共享模型

新增文件：

```text
src/diagram/
  types.ts
  parse-mermaid.ts
  extract-diagram.ts
  layout-diagram.ts
```

新增通用类型：

```ts
export type SupportedDiagramType =
  | 'flowchart'
  | 'sequenceDiagram'
  | 'erDiagram'
  | 'architecture-beta'
  | 'mindmap'
  | 'pie';

export type MermaidDiagramParseResult =
  | FlowchartParseResult
  | SequenceParseResult
  | ErParseResult
  | ArchitectureParseResult
  | MindmapParseResult
  | PieParseResult;

export type DiagramIR =
  | FlowchartDiagramIR
  | SequenceDiagramIR
  | ErDiagramIR
  | ArchitectureDiagramIR
  | MindmapDiagramIR
  | PieDiagramIR;

export type PositionedDiagram =
  | PositionedFlowchartDiagram
  | PositionedSequenceDiagram
  | PositionedErDiagram
  | PositionedArchitectureDiagram
  | PositionedMindmapDiagram
  | PositionedPieDiagram;
```

兼容要求：

- 现有 `ParseResult`、`FlowchartExtract`、`PositionedFlowchart` 不立即删除。
- `convertMermaidToVsdx` 内部改用新 dispatcher，但 flowchart adapter 继续调用现有 parser/extractor/layout。
- debug 输出文件新增通用命名，同时保留 flowchart 旧命名：

```text
parse-result.json
diagram-ir.json
positioned-diagram.json
visio-model.json

extracted-flowchart.json      # 仅 flowchart 保留
positioned-flowchart.json     # 仅 flowchart 保留
```

## Parser 设计

新增：

```text
src/mermaid/parse-diagram.ts
src/mermaid/parse-sequence.ts
src/mermaid/parse-er.ts
src/mermaid/parse-architecture.ts
src/mermaid/parse-mindmap.ts
src/mermaid/parse-pie.ts
```

规则：

- `parseMermaidDiagram(source)` 是 async 函数。
- 先 strip code fence、frontmatter、Mermaid init directive，并保留 warning。
- diagram type detection 由本项目实现，不能完全依赖 `mermaid-ast`，因为它不识别 `architecture-beta`。
- `flowchart / graph` 继续走 `parseMermaidFlowchart`。
- `sequenceDiagram` 走项目内语义 parser；`mermaid-ast.parseSequence` 只用于基础契约对照。
- `erDiagram` 走 `mermaid-ast.parseErDiagram`。
- `mindmap` 走 `mermaid-ast.parseAsync` 并断言 AST type。
- `pie` 必须走 `await mermaid-ast.parsePie` 或 `parseAsync`。
- `architecture-beta` 走 `@mermaid-js/parser.parse('architecture', source)` adapter。

错误要求：

- 不支持的图类型抛 `UnsupportedDiagramError(type)`。
- 已支持图类型但语法失败抛 `MermaidParseError`，message 带行号或原始 parser message。
- async parser failure 不允许吞掉堆栈；debug 模式写入 error summary。

## Diagram IR 设计

### SequenceDiagramIR

```ts
export type SequenceDiagramIR = {
  type: 'sequenceDiagram';
  participants: SequenceParticipant[];
  statements: SequenceStatementIR[];
  warnings: ConversionWarning[];
};

export type SequenceParticipant = {
  id: string;
  text: string;
  kind: 'participant' | 'actor';
  groupId?: string;
};

export type SequenceMessageIR = {
  type: 'message';
  id: string;
  from: string;
  to: string;
  text: string;
  line: 'solid' | 'dotted';
  arrow: 'none' | 'end' | 'cross' | 'open' | 'both';
  activateTarget?: boolean;
  deactivateSource?: boolean;
  sequenceNumber?: string;
};
```

### ErDiagramIR

```ts
export type ErDiagramIR = {
  type: 'erDiagram';
  direction: Direction;
  entities: ErEntityIR[];
  relationships: ErRelationshipIR[];
  warnings: ConversionWarning[];
};

export type ErEntityIR = {
  id: string;
  text: string;
  attributes: Array<{
    type: string;
    name: string;
    keys: Array<'PK' | 'FK' | 'UK'>;
    comment?: string;
  }>;
};

export type ErRelationshipIR = {
  id: string;
  from: string;
  to: string;
  text?: string;
  fromCardinality: 'zeroOrOne' | 'one' | 'zeroOrMore' | 'oneOrMore';
  toCardinality: 'zeroOrOne' | 'one' | 'zeroOrMore' | 'oneOrMore';
  identifying: boolean;
};
```

### ArchitectureDiagramIR

```ts
export type ArchitectureDiagramIR = {
  type: 'architecture-beta';
  groups: ArchitectureGroupIR[];
  services: ArchitectureServiceIR[];
  junctions: ArchitectureJunctionIR[];
  edges: ArchitectureEdgeIR[];
  warnings: ConversionWarning[];
};

export type ArchitectureGroupIR = {
  id: string;
  text: string;
  icon?: string;
  parentId?: string;
};

export type ArchitectureServiceIR = {
  id: string;
  text: string;
  icon?: string;
  parentId?: string;
};

export type ArchitectureEdgeIR = {
  id: string;
  from: string;
  to: string;
  fromSide?: 'T' | 'B' | 'L' | 'R';
  toSide?: 'T' | 'B' | 'L' | 'R';
  fromGroupBoundary?: boolean;
  toGroupBoundary?: boolean;
  arrow: 'none' | 'end' | 'start' | 'both';
};
```

### MindmapDiagramIR

```ts
export type MindmapDiagramIR = {
  type: 'mindmap';
  root: MindmapNodeIR;
  warnings: ConversionWarning[];
};

export type MindmapNodeIR = {
  id: string;
  text: string;
  shape: 'default' | 'square' | 'rounded' | 'circle' | 'bang' | 'cloud' | 'hexagon';
  level: number;
  icon?: string;
  classes?: string[];
  children: MindmapNodeIR[];
};
```

### PieDiagramIR

```ts
export type PieDiagramIR = {
  type: 'pie';
  title?: string;
  showData: boolean;
  sections: Array<{
    id: string;
    label: string;
    value: number;
    percent: number;
  }>;
  warnings: ConversionWarning[];
};
```

## Layout 设计

### sequenceDiagram layout

不使用 ELK。采用确定性二维布局：

```text
x: participant index * participantGap
y: statement index * rowGap
```

渲染元素：

- participant 顶部和底部各一个 header box。
- lifeline 为竖线。
- message 为水平 connector。
- note 为矩形 annotation。
- loop/alt/opt/par/critical/break 为半透明 fragment container。
- activation 为 lifeline 上窄矩形。

### erDiagram layout

使用 ELK layered：

- entity 是 ELK node。
- relationship 是 ELK edge。
- entity node 尺寸由 entity name + attributes 文本测量。
- relationship cardinality marker 不作为独立 node，写入 connector 端点文本或靠近端点的小文本 shape。

### architecture-beta layout

使用 ELK layered + compound nodes：

- group 映射为 ELK compound node。
- service/junction 为 child node。
- edge 使用 side metadata 影响 port constraint；第一阶段可以只保留 side 到 VSDX connector routing metadata。
- group boundary edge 渲染为 group container 边界连接，无法精确连接时 fallback 到 adjacent service。

### mindmap layout

不使用通用 layered。采用 tree layout：

- root 居中。
- 第一层 children 左右交替分布。
- 第二层以后沿对应侧向外展开。
- sibling 使用固定 vertical gap。
- parent-child 使用 curved 或 elbow connector。

### pie layout

不使用 ELK。

- 根据 sections value 计算 total、startAngle、endAngle、percent。
- VSDX 第一阶段可用以下两种方案之一：
  1. 真实 pie slice geometry：用 Visio geometry section 写扇形。
  2. 可编辑近似方案：每个 section 生成 colored sector-like shape，外加 legend。
- 如果实现真实扇形成本过高，MVP 允许用 stacked legend + percentage labels 表达数据，但必须给 warning：`PIE_SLICE_GEOMETRY_APPROXIMATED`。

## VSDX 渲染设计

现有 `VisioDocumentModel` 只表达 shapes/connectors。新增：

```ts
export type VisioDocumentModel = {
  page: { width: number; height: number };
  shapes: VisioShapeModel[];
  connectors: VisioConnectorModel[];
  groups?: VisioGroupModel[];
  annotations?: VisioAnnotationModel[];
};
```

新增 prototype：

```ts
export type VisioPrototypeName =
  | existing prototypes
  | 'participant'
  | 'actor'
  | 'lifeline'
  | 'note'
  | 'fragment'
  | 'entity'
  | 'attributeTable'
  | 'architectureService'
  | 'architectureGroup'
  | 'junction'
  | 'mindmapNode'
  | 'pieSlice'
  | 'legendItem';
```

要求：

- 所有输出元素必须是可编辑 Visio shape/connector。
- 禁止把整张图作为 SVG/PNG 嵌入。
- 可以用基础 Visio geometry 近似 Mermaid 视觉效果。
- 页面大小根据 positioned bounds 自动扩展。

## 文件拆分

```text
src/diagram/
  types.ts
  extract-diagram.ts
  layout-diagram.ts
  build-visio-document.ts

src/sequence/
  extract-sequence.ts
  layout-sequence.ts
  sequence-to-visio.ts

src/er/
  extract-er.ts
  layout-er.ts
  er-to-visio.ts

src/architecture/
  parse-architecture.ts
  extract-architecture.ts
  layout-architecture.ts
  architecture-to-visio.ts

src/mindmap/
  extract-mindmap.ts
  layout-mindmap.ts
  mindmap-to-visio.ts

src/pie/
  extract-pie.ts
  layout-pie.ts
  pie-to-visio.ts
```

## Fixtures

新增：

```text
fixtures/sequence-basic.mmd
fixtures/sequence-fragments.mmd
fixtures/er-basic.mmd
fixtures/er-attributes.mmd
fixtures/architecture-basic.mmd
fixtures/architecture-groups.mmd
fixtures/mindmap-basic.mmd
fixtures/mindmap-shapes.mmd
fixtures/pie-basic.mmd
fixtures/pie-show-data.mmd
```

## 测试矩阵

新增测试：

```text
tests/parse-diagram.test.ts
tests/extract-sequence.test.ts
tests/extract-er.test.ts
tests/parse-architecture.test.ts
tests/extract-mindmap.test.ts
tests/extract-pie.test.ts
tests/layout-diagram.test.ts
tests/e2e-multi-diagram.test.ts
```

必须覆盖：

1. `sequenceDiagram` 不再抛 unsupported diagram type。
2. `erDiagram` 不再抛 unsupported diagram type。
3. `architecture-beta` 不再抛 unsupported diagram type。
4. `mindmap` 不再抛 unsupported diagram type。
5. `pie` 不再抛 unsupported diagram type，并验证 async parser 被 await。
6. 每种图至少生成一个合法 `.vsdx` package。
7. 每种图 debug-dir 都输出 `parse-result.json`、`diagram-ir.json`、`positioned-diagram.json`、`visio-model.json`。
8. 现有 flowchart 全部测试继续通过。
9. 非目标语法要么保留 warning，要么抛明确 unsupported syntax，不允许静默丢失。

## 实施顺序

### Phase 1：架构改造

- 新增 `SupportedDiagramType`、`DiagramIR`、`PositionedDiagram`。
- 新增 async `parseMermaidDiagram` dispatcher。
- `convertMermaidToVsdx` 改为 async parse dispatcher。
- 保持 flowchart 输出完全不变。

验收：

```bash
npm run build
npm test
```

### Phase 2：parser/extractor

- 接入 `sequenceDiagram`、`erDiagram`、`mindmap`、`pie` 的 `mermaid-ast` parser。
- 接入 `@mermaid-js/parser` 的 architecture parser 并转换为项目 IR。
- 输出各自 IR。

验收：

```bash
npm test -- parse-diagram extract-sequence extract-er parse-architecture extract-mindmap extract-pie
```

### Phase 3：layout

- sequence deterministic layout。
- er ELK layout。
- architecture ELK compound layout。
- mindmap tree layout。
- pie angle layout。

验收：

```bash
npm test -- layout-diagram
```

### Phase 4：VSDX adapters

- 为每个 PositionedDiagram 转 VisioDocumentModel。
- 扩展 writer 支持新增 prototype/group/annotation。
- 输出可编辑 shape/connector。

验收：

```bash
npm test -- e2e-multi-diagram
node dist/bin/mmd2vsdx.js fixtures/sequence-basic.mmd -o out/sequence.vsdx
node dist/bin/mmd2vsdx.js fixtures/er-basic.mmd -o out/er.vsdx
node dist/bin/mmd2vsdx.js fixtures/architecture-basic.mmd -o out/architecture.vsdx
node dist/bin/mmd2vsdx.js fixtures/mindmap-basic.mmd -o out/mindmap.vsdx
node dist/bin/mmd2vsdx.js fixtures/pie-basic.mmd -o out/pie.vsdx
```

## README 更新要求

README 的支持范围改为：

```text
Supported Mermaid diagrams:
- flowchart / graph
- sequenceDiagram
- erDiagram
- architecture-beta
- mindmap
- pie
```

并增加每种图的限制说明，尤其：

- architecture icon 是占位渲染。
- pie slice geometry 可能是近似。
- mindmap icon/class 只保留 metadata 或基础文本。
- sequence actor links 不渲染交互菜单。

## 完成定义

完成必须满足：

- `npm run build` 通过。
- `npm test` 通过。
- 六类图：flowchart、sequence、ER、architecture、mindmap、pie 都能通过 CLI 输出合法 `.vsdx`。
- 输出 `.vsdx` 中主要元素是可编辑 shape/connector，不是整图图片。
- debug JSON 能解释 parse、IR、layout、Visio model 四层数据。
- README/spec 与实际支持范围一致。

# 为什么这样拆

这版和普通 SWE agent 拆分不同，重点是：

```text
1. 先固定 src/shared/types.ts，避免接口漂移
2. subagent-vsdx 可以用 mock 数据独立推进
3. subagent-layout 不需要关心 VSDX
4. subagent-parser 不需要关心 nodes/edges 提取
5. integration 最后只做 glue code，不参与核心模块实现
```

这样 Codex 更容易并行做，也更容易最后 merge。

---

# 技术方案定稿（2026-06-20）

> 本节是对前述“追加 Spec”的实现级补充与修正。如有冲突，以本节为准。

## 1. 调研范围与结论

### 1.1 已验证版本

当前 lockfile 中的实际版本：

```text
mermaid-ast            0.8.2
@mermaid-js/parser     0.6.3（mermaid-ast 的传递依赖）
elkjs                  0.9.3
```

2026-06-20 查询 npm registry：

```text
mermaid-ast latest         0.8.2
@mermaid-js/parser latest  1.1.1
mermaid latest             11.15.0
```

参考一手资料：

- Mermaid Sequence syntax：`https://mermaid.ai/open-source/syntax/sequenceDiagram.html`
- Mermaid ER syntax：`https://mermaid.ai/open-source/syntax/entityRelationshipDiagram.html`
- Mermaid Architecture syntax：`https://mermaid.ai/open-source/syntax/architecture.html`
- Mermaid Mindmap syntax：`https://mermaid.ai/open-source/syntax/mindmap.html`
- Mermaid Pie syntax：`https://mermaid.ai/open-source/syntax/pie.html`
- Mermaid architecture parser 源码：`packages/mermaid/src/diagrams/architecture/architectureParser.ts`
- `@mermaid-js/parser` 类型：`dist/src/language/generated/ast.d.ts`

### 1.2 本地契约探针结论

不能仅根据导出名称判断 parser 可用性。对实际 AST 的探针结果如下：

| 类型 | 可用入口 | 结论 |
|---|---|---|
| flowchart | 项目内 `parseMermaidFlowchart` | 保持现状 |
| sequence | `mermaid-ast.parseSequence` | 基础 actor/message 可用，但 0.8.2 会丢失 fragment 内 message，note text 也可能缺失，不可作为唯一语义源 |
| ER | `mermaid-ast.parseErDiagram` | entity、attribute、relationship、style AST 可用；cardinality 方向必须做契约映射 |
| architecture | `@mermaid-js/parser.parse('architecture', source)` | 0.6.3 已能返回 group/service/junction/edge 完整 AST，应使用官方 parser |
| mindmap | `mermaid-ast.parseAsync` | 包根入口没有导出 `parseMindmap`；必须走 `parseAsync`，并增加 AST 断言 |
| pie | `await mermaid-ast.parsePie` | 可用；必须 await，并在 adapter 层做业务校验 |

由此修正前述方案：

1. `architecture-beta` 不自研正则 parser，改用 `@mermaid-js/parser` 官方 grammar。
2. 将 `@mermaid-js/parser@0.6.3` 提升为项目直接依赖并精确锁定，禁止依赖传递可见性。
3. 暂不升级到 `@mermaid-js/parser@1.1.1`；升级属于独立变更，必须先跑全量 parser contract tests。
4. `sequenceDiagram` 使用项目内行级语义 parser；`parseSequence` 只作为可选的辅助校验和差异检测，不能驱动 IR。
5. `mindmap` 使用 `parseAsync`，不能引用不存在的根导出 `parseMindmap`。

### 1.3 当前 VSDX writer 的真实约束

当前 `templates/basic-flowchart.template.vsdx` 是占位文本，writer 没有克隆模板，而是从零生成 VSDX OOXML。现有 writer 还有以下限制：

- 普通节点除 decision 外均写成矩形。
- connector 是静态 Geometry，页面没有 `<Connects>` 胶合记录。
- `fromShapeId/toShapeId` 只存在于内存模型，未完整写入 page XML。
- 没有 group、z-index、通用 path、圆弧或端点装饰模型。
- package validation 只检查文件和 shape 数量，不能证明 Visio 可打开或连接可编辑。

因此不再扩展“template prototype”抽象。正确方向是扩展通用 ShapeSheet/Geometry writer。

## 2. 总体架构

```text
source
  -> normalizeSourceWithMap
  -> detectSupportedDiagramType
  -> parser adapter
  -> typed DiagramIR
  -> diagram-specific layout
  -> PositionedDiagram
  -> diagram-specific scene adapter
  -> VisioDocumentModel
  -> ShapeSheet XML writer
  -> VSDX package validation
```

模块依赖只能单向：

```text
mermaid adapters -> diagram IR -> layout -> scene adapter -> vsdx writer
```

parser AST、ELK AST 和 XML DOM 均不得跨越各自 adapter 边界。

### 2.1 目录结构

```text
src/
  diagram/
    types.ts
    normalize-source.ts
    detect-diagram-type.ts
    parse-diagram.ts
    layout-diagram.ts
    build-visio-document.ts
    conversion-stats.ts
  sequence/
    parse-sequence.ts
    sequence-types.ts
    layout-sequence.ts
    sequence-to-visio.ts
  er/
    parse-er.ts
    er-types.ts
    layout-er.ts
    er-to-visio.ts
  architecture/
    parse-architecture.ts
    architecture-types.ts
    layout-architecture.ts
    architecture-to-visio.ts
  mindmap/
    parse-mindmap.ts
    mindmap-types.ts
    layout-mindmap.ts
    mindmap-to-visio.ts
  pie/
    parse-pie.ts
    pie-types.ts
    layout-pie.ts
    pie-to-visio.ts
  vsdx/
    geometry.ts
    build-page-xml.ts
    build-connects-xml.ts
    validate-vsdx-package.ts
```

现有 flowchart 文件暂不搬迁，只增加 adapter，减少回归范围。

## 3. 公共契约

### 3.1 SourceDocument 与行号映射

normalize 不能只返回字符串，否则移除 frontmatter/directive 后 parser 行号会错位。

```ts
type SourceDocument = {
  original: string;
  normalized: string;
  lineMap: number[]; // normalized line index -> original 1-based line number
  warnings: ConversionWarning[];
};
```

处理顺序：

1. 去除 UTF-8 BOM。
2. 去除最外层 Mermaid code fence。
3. 跳过 YAML frontmatter。
4. 跳过 `%%{init: ...}%%` directive，但保留 warning。
5. 保留普通 `%%` comment 的行位置；各 parser 自行忽略。
6. 统一 CRLF 为 LF，不修改 label 内部空格。

所有 parse error 使用 `lineMap` 恢复原文件行号。

### 3.2 判别联合

```ts
type SupportedDiagramType =
  | 'flowchart'
  | 'sequenceDiagram'
  | 'erDiagram'
  | 'architecture-beta'
  | 'mindmap'
  | 'pie';

type DiagramIR =
  | { type: 'flowchart'; value: FlowchartExtract }
  | { type: 'sequenceDiagram'; value: SequenceDiagramIR }
  | { type: 'erDiagram'; value: ErDiagramIR }
  | { type: 'architecture-beta'; value: ArchitectureDiagramIR }
  | { type: 'mindmap'; value: MindmapDiagramIR }
  | { type: 'pie'; value: PieDiagramIR };
```

dispatcher 和后续 switch 必须使用 `assertNever`，防止新增类型时静默落入 flowchart。

### 3.3 错误与 warning

```ts
type SourceLocation = {
  line: number;
  column?: number;
  endLine?: number;
  endColumn?: number;
};

type ConversionWarning = {
  code: string;
  message: string;
  diagramType?: SupportedDiagramType;
  elementId?: string;
  location?: SourceLocation;
};
```

错误分类：

- `UnsupportedDiagramError`：header 不在支持列表。
- `MermaidParseError`：目标类型已支持，但输入语法非法。
- `DiagramValidationError`：AST 合法但引用、数值或结构不满足转换约束。
- `LayoutError`：布局器失败或产出非有限坐标。
- `VsdxWriteError`：OOXML/package 生成失败。

禁止 catch 后只返回 warning。会导致元素缺失的情况必须失败；只有明确列入降级表的能力才允许 warning。

## 4. Parser 技术方案

### 4.1 Dispatcher

```ts
async function parseMermaidDiagram(source: string): Promise<DiagramIR> {
  const document = normalizeSourceWithMap(source);
  const type = detectSupportedDiagramType(document.normalized);

  switch (type) {
    case 'flowchart':
      return { type, value: extractFlowchart(parseMermaidFlowchart(document.normalized)) };
    case 'sequenceDiagram':
      return { type, value: parseSequenceDiagram(document) };
    case 'erDiagram':
      return { type, value: parseErDiagramAdapter(document) };
    case 'architecture-beta':
      return { type, value: await parseArchitectureDiagram(document) };
    case 'mindmap':
      return { type, value: await parseMindmapDiagram(document) };
    case 'pie':
      return { type, value: await parsePieDiagram(document) };
    default:
      return assertNever(type);
  }
}
```

### 4.2 sequenceDiagram

#### 决策

实现项目内、单遍、基于行的语义 parser。原因是 `mermaid-ast@0.8.2` 最新版在实测中丢失嵌套 statement，无法满足 fragment MVP。

parser 不使用“大正则解析整个文件”，而是：

1. lexer 把每一行识别为 declaration/message/note/block-control/directive。
2. block stack 构造 fragment tree。
3. participant table 维护声明顺序和隐式 participant。
4. activation stack 校验 activate/deactivate 配对。
5. autonumber state 在 IR 构建阶段分配稳定编号。

```ts
type SequenceStatementIR =
  | SequenceMessageIR
  | SequenceNoteIR
  | SequenceActivationIR
  | SequenceFragmentIR;

type SequenceFragmentIR = {
  type: 'fragment';
  id: string;
  kind: 'loop' | 'alt' | 'opt' | 'par' | 'critical' | 'break' | 'rect';
  sections: Array<{
    label: string;
    statements: SequenceStatementIR[];
  }>;
  location: SourceLocation;
};
```

message operator 映射必须集中在表中：

```text
-> / -->       open arrow
->> / -->>     filled arrow
-x / --x       cross end
-) / --)       open async end
<<->> / <<-->> bidirectional（若 lexer 识别失败则明确报 unsupported）
```

solid/dotted 和 end marker 分开建模，不再使用一个模糊的 `arrow` 字段。

首期边界：

- 支持文档中列出的 participant、actor、message、activation、note、box、autonumber 和 fragment。
- `create`/`destroy` 进入 IR；布局表现为 lifeline 起止，不做动画语义。
- actor link/properties/details 解析后 warning，不渲染交互。
- block 未闭合、else/and/option 出现在错误 block 中、deactivate 下溢均报错。
- 同一行用分号串联多个 statement 暂不支持，报带行号的错误，不静默截断。

`mermaid-ast.parseSequence` 仅在 contract test 中用于基础样例对照，不在生产路径中二次解析，避免一份输入由两个 parser 给出冲突错误。

### 4.3 erDiagram

使用 `parseErDiagram`，立即复制为项目 IR，不把第三方 Map/AST 留到后续阶段。

必须建立 cardinality 契约测试。已知输入：

```text
CUSTOMER ||--o{ ORDER : places
```

在 `mermaid-ast@0.8.2` 中得到的 `cardA/cardB` 命名与直觉端点方向相反。adapter 必须以 fixture 语义为准映射到：

```ts
type ErRelationshipIR = {
  from: string;
  to: string;
  fromCardinality: ErCardinality;
  toCardinality: ErCardinality;
  identifying: boolean;
};
```

不得直接把 `cardA` 赋给 `fromCardinality`。

校验：

- relationship 引用的隐式 entity 允许创建空 attribute entity。
- alias 仅用于显示，ID 始终使用 entity key。
- attribute key 只接受 PK/FK/UK。
- style 只允许 fill/stroke/stroke-width/color 白名单；其他 CSS warning。

### 4.4 architecture-beta

使用：

```ts
import { parse } from '@mermaid-js/parser';
const ast = await parse('architecture', document.normalized);
```

AST 已验证包含：

```text
groups:    id/icon/title/in
services:  id/icon/iconText/title/in
junctions: id/in
edges:     lhsId/lhsGroup/lhsDir/lhsInto/rhsId/rhsGroup/rhsDir/rhsInto/title
```

adapter 规则：

- `lhsInto/rhsInto` 分别映射 begin/end arrow，不能只生成一个 `arrow`。
- `lhsGroup/rhsGroup` 表示 endpoint 是 group boundary，不是普通 service。
- `in` 必须引用已存在 group；允许前向引用，但 adapter 完成后统一校验。
- group parent 图必须无环。
- service/junction/group ID 全局唯一。
- side 只接受 L/R/T/B，其他值报 validation error。
- icon/iconText 只保留 metadata，首期用基础形状和短文本表示。

### 4.5 mindmap

使用：

```ts
const ast = await parseAsync(document.normalized);
if (ast.type !== 'mindmap') throw new MermaidParseError(...);
```

禁止 deep import `mermaid-ast/dist/...`，该路径不在 package exports 中。

规则：

- AST 无 root 时失败。
- 复制 `id/description/shape/icon/cssClass/level/children`。
- 递归复制时检查 ID 唯一、level 连续和最大深度。
- 默认最大节点数 2000、最大深度 100，超过时失败，避免递归和页面尺寸失控。
- icon 与 class 的组合语法以 parser contract fixture 为准；parser 不接受的写法不自行猜测修复。

### 4.6 pie

使用 `await parsePie`，adapter 中校验：

- 至少一个 section。
- label 非空。
- value 必须是 finite 且 `> 0`。
- label 必须唯一；重复 label 报 validation error，避免 legend 和 slice 无法一一对应。
- total 必须 finite 且大于 0。
- percent 在 adapter 中计算，最后一项显示百分比用 `100 - previousRoundedSum` 消除展示舍入误差，但几何角度始终使用原始 value。

## 5. Layout 技术方案

所有 layout 输出坐标统一为像素、左上角原点、Y 向下。进入 VSDX scene adapter 时统一翻转 Y。

### 5.1 公共要求

```ts
type Bounds = { x: number; y: number; width: number; height: number };
```

- 所有数字必须 `Number.isFinite`。
- bounds 必须包含全部 shape、connector bend point 和 label。
- 相同 IR 必须产生稳定输出；不得使用随机布局。
- ID 和输入顺序作为最后的 deterministic tie-breaker。

### 5.2 Sequence 布局

不使用 ELK，采用两遍布局。

第一遍测量：

1. participant header 宽度取文本宽度、actor 最小宽度和消息跨度需求的最大值。
2. 展平 statement tree 为 row，同时记录 fragment 起止 row。
3. note、self-message 和长 message 提高对应 row height。
4. activation 使用每个 participant 的栈分配横向 offset。

第二遍定位：

```text
participantGap = 48px
headerHeight   = 48px
baseRowHeight  = 42px
fragmentPad    = 12px
activationW   = 10px
```

- participant X 由累积 header width + gap 得出，不使用固定 index 乘法。
- self-message 生成右侧三段折线并占用额外宽度。
- note over A,B 的宽度覆盖两个 lifeline 中心。
- nested fragment 从最内层向外计算 bounds，section separator 是独立横线。
- box 背景在 participant header 后绘制，覆盖其 actor 范围。
- bottom header 位于最后 statement 之后。

### 5.3 ER 布局

使用 ELK layered：

```text
elk.algorithm = layered
elk.direction = IR direction
elk.edgeRouting = ORTHOGONAL
elk.layered.considerModelOrder.strategy = NODES_AND_EDGES
```

entity 尺寸：

- header 固定 32px 高。
- 每个 attribute 24px 高。
- 三列为 type/name/keys，列宽根据文本测量。
- 空 attribute entity 仍有 header 和最小 body 高度。

ELK 只决定 entity 和 edge route。crow's-foot/cardinality marker 在 scene adapter 中根据 connector 首末段方向生成，不作为 ELK node，避免干扰布局。

### 5.4 Architecture 布局

使用 ELK compound graph：

- group -> compound node。
- nested group/service/junction -> children。
- L/R/T/B -> fixed-side ELK port。
- edge -> port-to-port edge。
- group boundary endpoint -> group 自身 port。

布局选项：

```text
elk.algorithm = layered
elk.edgeRouting = ORTHOGONAL
elk.hierarchyHandling = INCLUDE_CHILDREN
elk.portConstraints = FIXED_SIDE
```

若 ELK 对跨层 compound edge 失败，不允许把 endpoint 悄悄改为“邻近 service”。fallback 是保留 node 位置，使用项目内 Manhattan router 对该 edge 单独路由，并产生 `ARCH_EDGE_ROUTING_FALLBACK` warning。

group 绘制顺序按 depth 从浅到深，container 在 children 之前，以保证 z-order。

### 5.5 Mindmap 布局

不引入额外布局依赖，使用确定性双侧 tidy tree：

1. root 的一级 children 按输入顺序交替分配 left/right，使两侧累计 subtree height 尽量平衡。
2. post-order 计算每个 subtree 所需高度。
3. pre-order 分配中心 Y；child 区间在 parent 区间内居中。
4. X = side * depth * horizontalGap，并加上各层最大 node width。
5. connector 使用三次 Bezier 的可编辑近似；若 writer 首期不支持 Bezier，则使用 elbow polyline。

不能简单使用固定 sibling gap，否则深层 subtree 会重叠。

### 5.6 Pie 布局

不用 ELK。每个 slice 生成一个闭合多边形扇区：

```text
startAngle = accumulated / total * 2PI - PI/2
endAngle   = (accumulated + value) / total * 2PI - PI/2
segments   = max(2, ceil(abs(end-start) / radians(7.5)))
points     = [center, sampled arc points..., center]
```

这是可编辑 ShapeSheet polygon，不是 SVG/PNG。最大角步长 7.5 度，整圆最多 48 段，视觉误差可控且实现稳定。

- slice label 放在半径 0.65R 处。
- 小于 5% 的 slice label 移到 pie 外侧，并加 leader line。
- legend 固定在 pie 右侧，过长时换列。
- palette 至少 10 色，超过后循环并改变明度；相邻 slice 不允许同色。
- 只有 polygon 生成失败时才允许 legend-only fallback，并给 `PIE_GEOMETRY_FALLBACK` warning。

## 6. VSDX Scene 与 OOXML writer

### 6.1 模型

用通用几何替代不断增长的 prototype union：

```ts
type VisioGeometry =
  | { kind: 'rectangle'; cornerRadius?: number }
  | { kind: 'ellipse' }
  | { kind: 'polygon'; points: Point[] }
  | { kind: 'path'; segments: VisioPathSegment[] };

type VisioPathSegment =
  | { kind: 'moveTo'; point: Point }
  | { kind: 'lineTo'; point: Point }
  | { kind: 'arcTo'; point: Point; sagitta: number };

type VisioShapeModel = {
  id: number;
  semanticId: string;
  bounds: Bounds;
  geometry: VisioGeometry;
  text?: string;
  style: VisioStyle;
  zIndex: number;
  metadata?: Record<string, string>;
};

type VisioConnectorModel = {
  id: number;
  semanticId: string;
  from?: VisioEndpoint;
  to?: VisioEndpoint;
  points: Point[];
  beginMarker: LineMarker;
  endMarker: LineMarker;
  line: LineStyle;
  zIndex: number;
};
```

`labels` 可以保留为无边框 shape，但也进入统一 z-order。

### 6.2 Geometry writer

- rectangle -> `RelMoveTo/RelLineTo`。
- ellipse -> `Ellipse` row。
- polygon -> `MoveTo + LineTo...`，强制闭合。
- rounded rectangle -> 使用 ArcTo 或首期退化为 rectangle，并给 shape-level warning。
- connector -> absolute `MoveTo/LineTo`。
- 文本必须设置 `TxtPin*`，并支持 horizontal/vertical alignment。
- 所有颜色在 writer 前规范为 `#RRGGBB`，禁止原样写入任意 CSS。

### 6.3 Connector glue

page XML 必须增加 `<Connects>`。每个有 from/to endpoint 的 connector 写 BeginX/EndX glue record，并关联目标 shape 和 connection side。仅有静态 geometry 不算完成。

验收要检查：

- connector 的 `fromShapeId/toShapeId` 均存在。
- `<Connects>` 引用的 shape ID 均存在。
- 每条普通关系至少有 begin/end 两条 connect record。
- annotation leader line 可只胶合一端。

### 6.4 ER marker

不要依赖未验证的 Visio arrow code 表。crow's-foot 使用独立、无填充的小 path shape 绘制，随 connector 端点和首末段方向旋转：

```text
zero:  circle
one:   perpendicular bar
many:  three-prong foot
```

marker 与关系 connector 共享 `semanticId` metadata，便于 debug 和后续选择。标记是可编辑 shape。

### 6.5 Group 策略

MVP 中 architecture group、sequence box/fragment 是“视觉容器 shape”，不是 Visio 原生 group。原因是原生 group 需要父子 ShapeSheet 坐标和 group relationship，风险较高且不影响元素独立编辑。

不得在文档中声称支持整体拖动 group。后续版本若实现原生 group，应单独增加 group package/coordinate tests。

## 7. 转换入口与兼容性

`convertMermaidToVsdx` 保持 async API，但返回通用统计：

```ts
type ConversionResult = {
  diagramType: SupportedDiagramType;
  elements: number;
  connectors: number;
  warnings: number;
};
```

CLI 成功输出改为使用 `elements/connectors`，不再把所有类型称为 nodes/edges。为避免 API 突然破坏，可在一个 minor version 中保留 deprecated `nodes/edges` 别名。

默认 template 参数继续接受以兼容 CLI，但当前 writer 只验证路径存在，不消费模板内容。README 必须明确这一点；后续可移除这个误导参数，不能让新增方案继续依赖它。

### 7.1 Debug artifacts

所有类型统一输出：

```text
normalized-source.mmd
parse-result.json
diagram-ir.json
positioned-diagram.json
visio-model.json
page1.xml
conversion-report.md
```

flowchart 额外保留旧文件：

```text
extracted-flowchart.json
elk-input.json
elk-output.json
positioned-flowchart.json
```

第三方 AST 中的 `Map`、circular `$container`、parser internal token 不直接 JSON.stringify。`parse-result.json` 只写经过 sanitize 的 adapter input summary。

## 8. 测试策略

### 8.1 Parser contract tests

每种第三方 parser 至少固定以下契约：

- 包版本与入口可导入。
- 最小合法输入 AST discriminator 正确。
- unicode label 不丢失。
- 非法输入抛错。
- sequence fragment/message/note 不依赖已知缺陷 AST。
- ER 四种 cardinality 两端方向映射正确。
- architecture 四种 arrow 方向、group endpoint 和 nested group 正确。
- mindmap 七种 shape、icon、class 分别正确。
- pie async 已 await，title/showData/decimal 正确。

parser dependency 任何升级都必须先通过这一组测试。

### 8.2 IR 与布局测试

- 使用 inline source 测 parser -> IR。
- 使用手工 IR 测 layout，避免 parser 缺陷掩盖布局问题。
- 验证 bounds、finite coordinates、无 shape overlap（允许 container 包含 child）。
- 相同输入连续运行两次，positioned JSON 必须一致。
- sequence 验证 nested fragment、self-message 和 activation stack。
- mindmap 验证不平衡深树不会重叠。
- pie 验证角度总和为 2PI、多边形闭合、tiny slice label 在外部。

### 8.3 VSDX tests

package validation 增强：

1. 所有必需 OOXML part 存在。
2. 所有 XML 均可解析。
3. shape ID 唯一。
4. Width/Height/Pin/Geometry 数字 finite 且非负。
5. connector glue 引用有效。
6. polygon path 闭合。
7. page bounds 包含全部元素。
8. 文本经过 XML escape 后可往返读取。

每种图至少一个 e2e fixture 生成 VSDX，并断言关键 semantic ID 出现在 page XML。

### 8.4 人工 Visio 验收

自动测试不能证明 Microsoft Visio 的完整兼容性。每个阶段 release 前在 Visio 或兼容 viewer 中检查：

- 文件无修复提示打开。
- 文本可编辑。
- 普通 shape 可移动。
- connector 端点保持胶合。
- pie slice 是独立 shape。
- 中文、emoji 和 XML 特殊字符正常。

人工验收结果记录在 `docs/compatibility.md`，包含应用版本和平台。

## 9. 实施计划与门禁

### Phase 0：契约测试和 writer 基线

- 添加第三方 parser probe tests。
- 记录 sequence parser 已知缺陷，防止误接入。
- 增强 VSDX validator，确认当前 flowchart 基线。

门禁：现有 tests 全通过，新增 probe tests 全通过。

### Phase 1：公共 dispatcher 与 scene model

- 实现 SourceDocument、type detection、DiagramIR union。
- convert 切换 dispatcher，flowchart 走兼容 adapter。
- 引入通用 Geometry 和 Connects writer。
- flowchart 输出视觉和 CLI 行为保持兼容。

门禁：flowchart fixtures 的 shape/connectors/text 数量不变，新增 glue 校验通过。

### Phase 2：低风险类型

按 `pie -> mindmap -> ER` 顺序实现 parser、layout、scene adapter。

原因：pie 不依赖图布局，mindmap 是确定性树，ER 可复用 ELK；三者能先验证通用 geometry、z-order、marker 和 debug 管线。

门禁：三类 e2e VSDX 和人工打开检查通过。

### Phase 3：architecture-beta

- 提升 `@mermaid-js/parser@0.6.3` 为直接依赖。
- 实现 compound graph、fixed-side ports、group boundary edge。
- 实现 Manhattan fallback router。

门禁：nested group、四种 arrow、group endpoint fixtures 通过。

### Phase 4：sequenceDiagram

- 实现 lexer、block stack、activation stack。
- 实现两遍 layout 和 fragment/box/note scene。
- 增加深层嵌套与错误恢复测试。

sequence 最后实施，因为语法和布局状态最多，且第三方 parser 无法承担核心语义。

门禁：所有 MVP statement、嵌套 fragment、自消息、autonumber 和中英文 e2e 通过。

### Phase 5：文档与兼容性

- README 支持矩阵与限制。
- `docs/compatibility.md` 人工验证记录。
- 移除旧测试中“sequence 必须 unsupported”的断言。
- 全量 build/test/fixtures。

## 10. 风险与控制

| 风险 | 影响 | 控制措施 |
|---|---|---|
| 第三方 AST 版本漂移 | adapter 运行时失败 | 直接依赖、lockfile、contract tests、AST discriminator assertion |
| sequence 自研 parser 范围膨胀 | 交付延期 | 严格限定 MVP，未知 statement 明确失败，不做猜测恢复 |
| ELK compound edge 不稳定 | architecture 连线错误 | fixed ports + per-edge Manhattan fallback |
| Visio ShapeSheet 兼容差异 | 文件打开修复提示 | 从简单 Geometry 开始、增强 XML validator、人工 Visio matrix |
| connector 只有视觉线无胶合 | 编辑体验不合格 | `<Connects>` 作为 Phase 1 门禁 |
| 大图页面和布局失控 | 内存/耗时过高 | 节点/depth 限制、finite/bounds 校验、超限明确失败 |
| pie 圆弧实现复杂 | writer 风险扩大 | 采用最多 48 段的可编辑 polygon，不依赖 SVG 或 ArcTo |

## 11. 最终支持矩阵

| 能力 | MVP | 降级/限制 |
|---|---|---|
| flowchart/graph | 保持当前能力 | 当前 subgraph 仍是 warning |
| sequenceDiagram | participant、message、note、activation、fragment、box、autonumber、create/destroy | link/properties/details 不渲染交互；分号多 statement 暂不支持 |
| erDiagram | entity、attribute、relationship、cardinality、alias、基础 style | 复杂 CSS/Markdown 转基础文本或 warning |
| architecture-beta | group/service/junction/edge、嵌套 group、side port、group endpoint | icon 为基础形状/文本；layout config 暂不生效 |
| mindmap | hierarchy、七种 shape、icon/class metadata | icon 不加载 icon pack；复杂 Markdown 转纯文本 |
| pie | title、showData、正数/小数、独立可编辑 slice、legend | slice 为高精度 polygon，不追求像素级圆弧 |

## 12. 完成定义补充

除前述完成定义外，还必须满足：

- 生产代码不 deep import 第三方包的 `dist` 内部文件。
- `@mermaid-js/parser` 是直接依赖且版本有 contract test。
- sequence 生产路径不依赖存在 statement 丢失问题的第三方 AST。
- 非 flowchart 不经过 `FlowchartExtract`。
- page XML 有有效 connector `<Connects>`。
- pie 的每个 slice 是独立可编辑 shape。
- architecture group endpoint 不静默改接 service。
- 所有 parser 降级都有稳定 warning code；所有数据丢失风险都必须失败。

import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..', 'fixtures', 'multi');

// Each fixture exercises a distinct syntax family. Keep the coverage assertions in
// tests/multi-diagram.test.ts aligned with this matrix when adding parser support.
const cases = {
  sequence: [
    `sequenceDiagram
participant A as Alice Client
participant B as Bob Service
A->>B: Solid request
B-->>A: Dotted response`,
    `sequenceDiagram
actor User as Human User
participant API
User->API: Open arrow
API-->User: Dotted open response`,
    `sequenceDiagram
autonumber
A->>B: First
B->>C: Second
C-->>A: Done`,
    `sequenceDiagram
participant A
participant B
A->>+B: Start
B-->>-A: Finish
activate A
A->>A: Self work
deactivate A`,
    `sequenceDiagram
A->>B: Work
Note left of A: Client note
Note right of B: Server note
B-->>A: Done`,
    `sequenceDiagram
A->>B: Send
Note over A: Local note
Note over A,B: Shared note
B-->>A: Ack`,
    `sequenceDiagram
loop Retry until ready
A->>B: Attempt
opt Cached result
B-->>A: Fast result
end
end`,
    `sequenceDiagram
alt Success
A->>B: Commit
else Failure
A--xB: Cancel
end
break Circuit open
B-xA: Stop
end`,
    `sequenceDiagram
par Worker one
A->>B: Task
and Worker two
A->>C: Task
end
rect Maintenance window
C--)A: Async notice
end`,
    `sequenceDiagram
critical Transaction
A->>B: Prepare
option Rollback
B--xA: Abort
end
A-)B: Fire and forget`,
    `sequenceDiagram
participant P01 as Participant 01
participant P02 as Participant 02
participant P03 as Participant 03
participant P04 as Participant 04
participant P05 as Participant 05
participant P06 as Participant 06
participant P07 as Participant 07
participant P08 as Participant 08
participant P09 as Participant 09
participant P10 as Participant 10
P01->>P10: Wide participant span
P10-->>P01: Return across diagram`,
    `sequenceDiagram
participant A as R&D <Client>
participant B as API & Worker
A->>B: Encode <request> & preserve "quotes"
Note over A,B: XML-sensitive <>& characters
B-->>A: Result > expected`,
    `%% leading comment
sequenceDiagram

A->>B: Before blank line
%% middle comment
B-->>A: After comment`,
    `sequenceDiagram
loop Outer retry
alt Accepted
A->>B: Submit
opt Audit
B->>C: Record
end
else Rejected
B--xA: Reject
end
end`,
    `sequenceDiagram
participant Left
participant Right
Right->>Left: Reverse declaration direction
Left-->>Right: Forward response
Right-)Left: Reverse async`,
    `sequenceDiagram
A->>A: Solid self
A-->>A: Dotted self
A-xA: Cross self
A-)A: Open self`,
    `sequenceDiagram
participant Worker
activate Worker
Worker->>Worker: Phase one
activate Worker
Worker->>Worker: Phase two
deactivate Worker
deactivate Worker`,
    `sequenceDiagram
autonumber
${Array.from({ length: 24 }, (_, i) => `${String.fromCharCode(65 + i % 6)}->>${String.fromCharCode(65 + (i + 1) % 6)}: Message ${i + 1}`).join('\n')}`,
    `sequenceDiagram
actor 用户 as 中文用户
participant 服务 as 订单服务
participant 存储 as 数据存储
用户->>服务: 创建订单
服务->>存储: 持久化
存储-->>服务: 已保存
服务-->>用户: 创建成功`,
    `sequenceDiagram
participant Browser
participant ExtremelyLongBackendServiceName
Browser->>ExtremelyLongBackendServiceName: This is a deliberately very long message label that exercises page expansion without clipping either endpoint or label
Note over Browser,ExtremelyLongBackendServiceName: A deliberately long shared note containing enough text to exercise wide note geometry and page bounds
ExtremelyLongBackendServiceName-->>Browser: Compact response`,
  ],
  er: [
    `erDiagram
  CUSTOMER ||--o{ ORDER : places`,
    `erDiagram
  direction LR
  PERSON ||--|| PASSPORT : has`,
    `erDiagram
  USER |o--o| PROFILE : may_have`,
    `erDiagram
  AUTHOR }o--o{ BOOK : contributes_to`,
    `erDiagram
  PARENT ||--|{ CHILD : raises`,
    `erDiagram
  ACCOUNT {
    string id PK
    string email UK
    datetime created_at
  }
  ACCOUNT ||--o{ SESSION : opens`,
    `erDiagram
  ORDER_ITEM {
    int order_id PK, FK "parent order"
    int product_id PK, FK "catalog product"
    decimal quantity "must be positive"
  }
  ORDER ||--|{ ORDER_ITEM : contains`,
    `erDiagram
  p[Person] {
    string full_name
  }
  p ||--o{ PET : owns`,
    `erDiagram
  CATEGORY ||--o{ CATEGORY : contains
  CATEGORY }|..|{ PRODUCT : classifies`,
    `erDiagram
  顾客 ||--o{ 订单 : 创建
  订单 }o--|| 商店 : 属于`,
    `erDiagram
  SETTINGS {
    string key PK
    string value
    datetime updated_at
  }`,
    `erDiagram
  E01 ||--|| E02 : next
  E02 ||--|| E03 : next
  E03 ||--|| E04 : next
  E04 ||--|| E05 : next
  E05 ||--|| E06 : next
  E06 ||--|| E07 : next
  E07 ||--|| E08 : next
  E08 ||--|| E09 : next
  E09 ||--|| E10 : next
  E10 ||--|| E11 : next
  E11 ||--|| E12 : next`,
    `erDiagram
  AUDIT_EVENT {
    string globally_unique_event_identifier PK "long primary key description"
    string actor_display_name "human readable actor name"
    string serialized_payload "potentially long serialized content"
  }
  AUDIT_EVENT }o--|| EXTREMELY_LONG_AGGREGATE_ROOT_NAME : belongs_to_a_deliberately_long_relationship`,
    `erDiagram
  A ||..o{ B : optional_non_identifying
  B }o..o{ C : many_non_identifying
  C }|..|| D : required_non_identifying`,
    `erDiagram
  USER ||--o{ MESSAGE : sends
  USER ||--o{ MESSAGE : receives
  USER ||--o{ MESSAGE : moderates`,
    `erDiagram
  NODE ||--o{ NODE : children
  NODE }o--|| TREE : belongs_to
  TREE ||--o{ SNAPSHOT : captures`,
    `erDiagram
  商品 {
    string 商品编号 PK "全局唯一"
    string 商品名称
    decimal 单价
  }
  分类 ||--o{ 商品 : 包含`,
    `erDiagram
  CHILD ||--|| PARENT : declared_before_blocks
  PARENT {
    string id PK
  }
  CHILD {
    string id PK
    string parent_id FK
  }`,
    `erDiagram
  HUB ||--o{ A : routes
  HUB ||--o{ B : routes
  HUB ||--o{ C : routes
  HUB ||--o{ D : routes
  HUB ||--o{ E : routes
  HUB ||--o{ F : routes
  HUB ||--o{ G : routes
  HUB ||--o{ H : routes`,
    `erDiagram
  direction LR
  TENANT ||--o{ USER : contains
  TENANT ||--o{ PROJECT : owns
  USER }o--o{ PROJECT : collaborates
  PROJECT ||--o{ TASK : contains
  USER ||--o{ TASK : assigned
  TASK }o--o{ TAG : tagged`,
  ],
  architecture: [
    `architecture-beta
service api(server)[Public API]
service db(database)[Primary DB]
api:R --> L:db`,
    `architecture-beta
group cloud(cloud)[Cloud]
service api(server)[API] in cloud
service db(database)[DB] in cloud
api:R --> L:db`,
    `architecture-beta
group platform(cloud)[Platform]
group data(database)[Data] in platform
service warehouse(disk)[Warehouse] in data`,
    `architecture-beta
service source(server)[Source]
junction split
service left(server)[Left]
service right(server)[Right]
source:R --> L:split
split:T --> B:left
split:B --> T:right`,
    `architecture-beta
service client(internet)[Client]
service gateway(server)[Gateway]
client:R -- L:gateway`,
    `architecture-beta
service producer(server)[Producer]
service broker(queue)[Broker]
producer:R --> L:broker
broker:L <-- R:producer`,
    `architecture-beta
service east(server)[East]
service west(server)[West]
east:R <--> L:west`,
    `architecture-beta
group edge(cloud)[Edge Zone]
service ingress(internet)[Ingress] in edge
junction router in edge
service worker(server)[Worker] in edge
ingress:R --> L:router
router:R --> L:worker`,
    `architecture-beta
group cn(cloud)[China Region]
service api(server)[Order API] in cn
service storage(disk)[Object Store] in cn
api:B --> T:storage`,
    `architecture-beta
group root(cloud)[Root]
group apps(server)[Applications] in root
group data(database)[Data Tier] in root
service web(internet)[Web] in apps
service api(server)[API] in apps
service db(database)[Database] in data
web:R --> L:api
api:R --> L:db`,
    `architecture-beta
service standalone(server)[Standalone Service]`,
    `architecture-beta
service s01(server)[S01]
service s02(server)[S02]
service s03(server)[S03]
service s04(server)[S04]
service s05(server)[S05]
service s06(server)[S06]
service s07(server)[S07]
service s08(server)[S08]
service s09(server)[S09]
service s10(server)[S10]
s01:R --> L:s02
s02:R --> L:s03
s03:R --> L:s04
s04:R --> L:s05
s05:R --> L:s06
s06:R --> L:s07
s07:R --> L:s08
s08:R --> L:s09
s09:R --> L:s10`,
    `architecture-beta
service source(server)[Source]
junction hub
service a(server)[A]
service b(server)[B]
service c(server)[C]
service d(server)[D]
service e(server)[E]
source:R --> L:hub
hub:R --> L:a
hub:R --> L:b
hub:R --> L:c
hub:R --> L:d
hub:R --> L:e`,
    `architecture-beta
group l1(cloud)[Level 1]
group l2(server)[Level 2] in l1
group l3(database)[Level 3] in l2
group l4(disk)[Level 4] in l3
service leaf(server)[Leaf] in l4`,
    `architecture-beta
service north(server)[North]
service south(server)[South]
service east(server)[East]
service west(server)[West]
north:B --> T:south
east:L --> R:west
south:T --> B:north`,
    `architecture-beta
service a(server)[A]
service b(server)[B]
service c(server)[C]
a:R -- L:b
b:R <--> L:c
c:L <-- R:a`,
    `architecture-beta
service client(internet)[A Client With A Deliberately Long Display Name]
service backend(server)[An Extremely Long Backend Processing Service Name]
client:R --> L:backend`,
    `architecture-beta
service alpha(server)[Alpha]
service beta(database)[Beta]
service gamma(disk)[Gamma]
service delta(queue)[Delta]
alpha:R --> L:beta
gamma:R --> L:delta`,
    `architecture-beta
group outer(cloud)[Outer]
group inner(server)[Inner] in outer
service api(server)[API] in inner
service db(database)[DB] in outer
api:R --> L:db`,
    `architecture-beta
group frontend(cloud)[Frontend Group]
group backend(cloud)[Backend Group]
service web(internet)[Web] in frontend
service api(server)[API] in backend
frontend:R --> L:backend
web:R --> L:api`,
  ],
  mindmap: [
    `mindmap
  root((Project))
    Plan
    Build
    Verify`,
    `mindmap
  root[Square root]
    Child
      Grandchild
        Great grandchild`,
    `mindmap
  root(Rounded root)
    A[Square]
    B(Rounded)`,
    `mindmap
  root((Circle root))
    A((Circle))
    B)Cloud(`,
    `mindmap
  root{{Hexagon root}}
    A{{Hexagon}}
    B))Bang((`,
    `mindmap
  root(Project)
    Planning
      Scope
      Risks
    Delivery
      Build
      Verify`,
    `mindmap
  root(Shared child labels)
    Branch A
      Review
    Branch B
      Review`,
    `mindmap
  root(Unicode 世界)
    中文节点
      验证 ✓
    Symbol ★`,
    `mindmap
  root(Long labels)
    A deliberately long child label used to exercise text measurement and wrapping
    Short`,
    `mindmap
  root(Many siblings)
    One
    Two
    Three
    Four
    Five
    Six
    Seven
    Eight`,
    `mindmap
  root(Single root only)`,
    `mindmap
  root(Depth test)
    L1
      L2
        L3
          L4
            L5
              L6
                L7
                  L8`,
    `mindmap
  root(Twenty siblings)
${Array.from({ length: 20 }, (_, i) => `    Child ${String(i + 1).padStart(2, '0')}`).join('\n')}`,
    `mindmap
  root(国际化)
    中文：订单处理
    日本語：注文処理
    한국어: 주문 처리
    Español: tramitación
    Русский: обработка`,
    `mindmap
  root(Duplicate stress)
    Branch 1
      Same
    Branch 2
      Same
    Branch 3
      Same
    Branch 4
      Same
    Branch 5
      Same`,
    `mindmap
  root(Default)
    Square[Square]
    Rounded(Rounded)
    Circle((Circle))
    Cloud)Cloud(
    Hexagon{{Hexagon}}
    Bang))Bang((`,
    `mindmap
  root(R&D <Core>)
    Encode & preserve
    Quotes "and" apostrophes
    Greater > less <`,
    `mindmap
  root(Uneven branches)
    Short
    Medium
      Child
    Deep
      One
        Two
          Three
            Four`,
    `mindmap
  root(Balanced tree)
    A
      A1
      A2
      A3
    B
      B1
      B2
      B3
    C
      C1
      C2
      C3`,
    `mindmap
  root(Long multilingual text)
    This child contains a deliberately long English sentence intended to exercise wrapping and page sizing
    这是一个用于验证长文本换行、页面边界以及中文字体渲染是否稳定的节点
    Final short node`,
  ],
  pie: [
    `pie
  "Alpha" : 40
  "Beta" : 60`,
    `pie showData
  "Alpha" : 25
  "Beta" : 75`,
    `pie
  title Quarterly mix
  "Q1" : 10
  "Q2" : 20
  "Q3" : 30
  "Q4" : 40`,
    `pie showData
  title Decimal values
  "Small" : 0.5
  "Large" : 99.5`,
    `pie
  title Equal distribution
  "A" : 1
  "B" : 1
  "C" : 1
  "D" : 1`,
    `pie showData
  title Many slices
  "One" : 1
  "Two" : 2
  "Three" : 3
  "Four" : 4
  "Five" : 5
  "Six" : 6
  "Seven" : 7
  "Eight" : 8
  "Nine" : 9`,
    `pie
  title Escaped label
  "API: success" : 80
  "API failure" : 20`,
    `pie showData
  title 中文分布
  "成功" : 88
  "失败" : 12`,
    `%% leading comment
pie
  %% section comment
  "Visible" : 2
  "Hidden" : 3`,
    `pie showData
  title Large values
  "Requests" : 1000000
  "Errors" : 2500
  "Retries" : 12500`,
    `pie showData
  title Single slice
  "Everything" : 1`,
    `pie
  title Twenty slices
${Array.from({ length: 20 }, (_, i) => `  "Slice ${String(i + 1).padStart(2, '0')}" : ${i + 1}`).join('\n')}`,
    `pie showData
  title Tiny decimals
  "Tiny" : 0.000001
  "Small" : 0.000099
  "Rest" : 0.9999`,
    `pie showData
  title Very large values
  "Primary" : 9007199254740000
  "Secondary" : 1000`,
    `pie
  title XML-sensitive labels
  "R&D" : 40
  "A < B" : 30
  "C > D" : 30`,
    `pie    showData

  title     Flexible whitespace

  "One"      :      1
  "Two" : 2`,
    `pie showData
  title 国际化分布
  "日本語" : 10
  "한국어" : 20
  "Español" : 30
  "中文" : 40`,
    `pie
  title Non-100 total
  "A" : 2
  "B" : 3
  "C" : 7`,
    `pie showData
  title Precision
  "A" : 0.333333
  "B" : 0.666667`,
    `%% comments around every section
pie showData
  title Comment stress
  %% before alpha
  "Alpha" : 11
  %% before beta
  "Beta" : 22
  %% before gamma
  "Gamma" : 33`,
  ],
};

const invalidCases = {
  sequence: [
    `sequenceDiagram\nA ??? B: invalid operator`,
    `sequenceDiagram`,
  ],
  er: [
    `erDiagram\n  A invalid B : broken`,
    `erDiagram`,
  ],
  architecture: [
    `architecture-beta\nservice`,
    `architecture-beta`,
  ],
  mindmap: [
    `mindmap`,
    `mindmap\n  root(Unclosed`,
  ],
  pie: [
    `pie\n  "Zero" : 0`,
    `pie\n  "Duplicate" : 1\n  "Duplicate" : 2`,
  ],
};

for (const [type, sources] of Object.entries(cases)) {
  const dir = path.join(root, type);
  await mkdir(dir, { recursive: true });
  await Promise.all(sources.map((source, index) => writeFile(path.join(dir, `${String(index + 1).padStart(2, '0')}.mmd`), `${source}\n`)));
}

for (const [type, sources] of Object.entries(invalidCases)) {
  const dir = path.resolve(import.meta.dirname, '..', 'fixtures', 'multi-invalid', type);
  await mkdir(dir, { recursive: true });
  await Promise.all(sources.map((source, index) => writeFile(path.join(dir, `${String(index + 1).padStart(2, '0')}.mmd`), `${source}\n`)));
}

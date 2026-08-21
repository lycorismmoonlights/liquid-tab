# 关键决策

## 2026-04-03: 用仓库内文件做跨线程上下文，而不是依赖单线程对话

### 决策

建立以 [`PROJECT_CONTEXT.md`](/Volumes/HP%20P900/goole_ui_pro/PROJECT_CONTEXT.md) 为入口、`docs/` 为主体、`docs/threads/` 为线程补充的文档系统。

### 原因

- 新线程天然看不到旧线程对话
- 仓库文件是所有线程都能直接读取的共享介质
- 轻量 Markdown 成本低，适合持续维护

### 影响

- 项目进展会以文件形式沉淀下来
- 每次完成较大改动时，需要多做一次简短文档更新

## 已有长期约定: 状态持久化统一走状态框架

### 决策

所有持久化字段统一登记在 [`script.js`](/Volumes/HP%20P900/goole_ui_pro/script.js) 的 `PERSISTED_STATE_FIELDS`，运行时写入统一通过 `stateStore`。

### 原因

- 避免新功能把 `localStorage` 调用散落到各处
- 降低新线程接手时的理解成本

### 参考

- [`STATE_FRAMEWORK.md`](/Volumes/HP%20P900/goole_ui_pro/STATE_FRAMEWORK.md)

## 2026-04-16: 搜索联想向 Chrome Omnibox 的 provider/ranker 模型靠拢

### 决策

搜索联想不再按“本地数组 + 远端数组”直接拼接，而是把每个来源都转成带 `providerType`、`priority/relevance`、canonical key 和展示字段的候选项，再统一做去重、配额和排序。

### 原因

- Chrome Omnibox 的体验来自多来源召回和统一融合，而不是单一搜索引擎建议
- 站点直达、实体词、拼写容错、词根扩展、内容结果和零输入推荐需要不同权重与来源配额
- 后续接入点击反馈、访问频次、书签或更复杂模型时，需要稳定的候选结构

### 影响

- 后端 [`api/_lib/search-suggest.js`](/Volumes/HP%20P900/goole_ui_pro/api/_lib/search-suggest.js) 负责远端 provider、站点/实体/拼写/零输入候选和 API 级 ranker
- 前端 [`script.js`](/Volumes/HP%20P900/goole_ui_pro/script.js) 负责本地 provider、空输入推荐和远端候选的二次融合
- 新增联想来源时，应先定义 providerType 和 quota/demotion，再进入统一 ranker

## 2026-04-16: `recent` 只做展示，`history` 承担联想行为记忆

### 决策

新增隐藏持久化字段 `history`，用于保存最多 48 条搜索/访问行为；原有 `recent` 保持最多 4 条，只负责首页“最近浏览”展示。

### 原因

- Chrome 式排序需要访问次数、最近访问时间和上次 provider 来源，4 条展示数据不够做排序记忆
- 首页 UI 不应该因为排序模型需要更多历史而变长
- 清空最近浏览时，用户直觉上也应该清掉排序记忆

### 影响

- `addRecentEntry(entry)` 同时更新 `history` 和 `recent`
- `stateStore.clearRecent()` 同时清空两者
- 本地搜索联想优先从 `history` 召回，只有旧用户没有 `history` 时才回退到 `recent`

## 2026-04-16: Ranker 改为显式 feature vector + weights

### 决策

前端本地 ranker 和后端 `/api/suggest` ranker 都先提取 feature vector，再通过 weights 计算最终分数；后端模型标记更新为 `omnibox-feature-ranker-v2`。

### 原因

- 搜索联想排序需要持续调参，显式 feature 比散落的加减分更容易理解和比较
- 后续可以围绕 feature 做 A/B 权重实验、调试输出或轻量 ML rerank
- 前后端 ranker 使用同一类概念，避免一个地方是行为特征，另一个地方只是 opaque relevance

### 影响

- 前端 `script.js` 中的本地联想排序现在经过 `createSearchSuggestionFeatureVector()` 和 `scoreSearchSuggestionFeatures()`
- 后端 `api/_lib/search-suggest.js` 中的远端联想排序现在经过 `createRankerFeatureVector()` 和 `scoreRankerFeatures()`
- 新增权重时应先进入 feature vector，再更新 weights，不要直接改排序处的加法表达式

## 2026-04-17: 本地 query 模板只做意图化兜底，不再固定铺满列表

### 决策

前端 `query_template` 不再对所有 query 使用同一组固定后缀；它会先匹配影视、硬件、开发、AI、Chrome、iOS 等意图词表，再按远端 provider 的候选数量决定补几条。未命中明确词域时，通用兜底最多保留 3 条。

### 原因

- 固定后缀会让不同搜索词看起来联想内容一模一样，违背 Chrome Omnibox 的“按当前输入召回”体验
- 本地模板的价值是无网、接口慢或远端不足时补位，而不是替代搜索引擎和站点/实体 provider
- 查询意图词表比全局后缀更容易继续扩展和调试

### 影响

- `query_template` 的候选数量现在由 `getLocalQueryExpansionLimit()` 控制
- 远端搜索引擎、实体、站点、历史和内容 provider 足够时，本地模板只留下少量补位
- 后续扩充本地联想时应新增意图集或 provider，而不是恢复全局固定后缀

# 2026-04-16 Chrome Omnibox 搜索联想升级

## 2026-09-15 更新

- 后端升级到 `omnibox-freshness-ranker-v3`，引擎排名和独立引擎共同推荐作为热度近似信号；不是全网搜索量。
- `api/_lib/recent-news.js` 从 Google News 读取已知媒体/官方来源，使用真实发布日期并限定 7 天、2 条候选；不把抓取时间或标题中的年份当作新鲜度。
- 前端保留原始搜索/网址直达操作，其余远端结果使用一次后端总分；静态模板和过时历史降权。
- 本地验证：`npm install`、`npm test`、`npm run dev`，默认 `http://127.0.0.1:4178`，端口可用 `PORT` 调整。
- 本次工作从远端 `ed466bc` 恢复，分支为 `codex/suggest-freshness-ranking`；接手继续先读当前状态和工作日志。

## 背景

用户希望搜索联想继续往 Chrome 的方向做。前一版已经有本地记录、快捷入口、词根扩展、搜索引擎联想和 Wikipedia 内容结果，但整体仍偏“数组拼接 + priority 排序”。

## 本次方向

把联想逻辑整理成更像 Chrome Omnibox 的多 provider 融合：

- provider 召回：本地记录、快捷入口、常用入口、站点索引、实体索引、拼写容错、搜索引擎、内容结果、词根扩展
- canonical 去重：URL 去掉 hash/search、域名去 `www.`；实体用 `entityId`；搜索项用规范化文本
- 排序融合：每条候选有 `providerType` 和 `priority/relevance`
- 来源配额：避免 Wikipedia、搜索引擎或本地记录单一路径刷屏
- 零输入：前端优先展示最近/快捷/常用，后端 API 也支持空 query 返回常用站点

## 改动文件

- [`api/_lib/search-suggest.js`](/Volumes/HP%20P900/goole_ui_pro/api/_lib/search-suggest.js)
- [`api/suggest.js`](/Volumes/HP%20P900/goole_ui_pro/api/suggest.js)
- [`script.js`](/Volumes/HP%20P900/goole_ui_pro/script.js)
- [`docs/CURRENT_STATUS.md`](/Volumes/HP%20P900/goole_ui_pro/docs/CURRENT_STATUS.md)
- [`docs/NEXT_STEPS.md`](/Volumes/HP%20P900/goole_ui_pro/docs/NEXT_STEPS.md)
- [`docs/DECISIONS.md`](/Volumes/HP%20P900/goole_ui_pro/docs/DECISIONS.md)
- [`docs/WORK_LOG.md`](/Volumes/HP%20P900/goole_ui_pro/docs/WORK_LOG.md)

## 验证

- `node --check api/_lib/search-suggest.js`
- `node --check api/suggest.js`
- `node --check script.js`
- Node 直接调用 handler：
  - 空输入返回 `zero` provider 的常用站点
  - `goole` 返回 `spell` provider 的 Google
  - `chrome 地址栏` 返回实体 `Chrome Omnibox` 和词根扩展

## 后续接手提示

已经补上第一版真实行为信号：

- `history` 最多保留 48 条搜索/访问行为
- `recent` 仍只展示首页 4 条
- `visitCount`、`lastVisitedAt`、`lastProviderType` 会影响本地联想排序
- 搜索提交、网址直达、联想点击、快捷入口点击都会记录 provider 来源
- 前后端 ranker 已拆成 feature vector + weights；后端模型标记为 `omnibox-feature-ranker-v2`
- 设置面板已新增“联想调试”，打开后能看到每条候选的 score/provider/features
- `/api/suggest?debug=1` 会返回后端 `debugFeatures`
- 输入非空 query 时，前端会立即生成 `query_template` 本地扩展候选，所以即使 API 不可用也会有多条联想
- 联想面板视觉已改为 Chrome 式白色高密度列表，搜索项使用放大镜图标，说明性 header 默认隐藏
- 2026-04-17 追加：`query_template` 已从固定全局后缀改为意图化兜底，并会根据远端 provider 数量动态收缩；未命中明确词域时最多保留 3 条通用兜底，不要再让同一组模板铺满所有 query

注意：如果直接用 `file://.../index.html` 打开页面，后端 `/api/suggest` 不会运行，调试时只能看到本地联想和本地二次排序。要验证站点/实体/拼写等后端 provider，需要走 Vercel 生产环境或本地 serverless 环境。

下一步如果继续追 Chrome 味道，可以继续加强这些信号：

- 最近访问时间
- 访问频次
- 点击过的 suggestion 类型
- 书签/固定站点
- 是否从当前输入命中过 URL/title/entity

这些信号应先转成候选特征，不要直接在 UI 渲染处硬改排序。

## Ranker 接手提示

- 前端入口：`createSearchSuggestionFeatureVector()`、`scoreSearchSuggestionFeatures()`
- 后端入口：`createRankerFeatureVector()`、`scoreRankerFeatures()`
- 新增排序因素时，先新增 feature，再在 weights 里调权重。
- 肉眼验证入口：设置 -> 联想调试 -> 显示分数。

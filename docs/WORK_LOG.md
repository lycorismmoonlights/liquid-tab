# 工作日志

这是跨线程共享的追加式日志。每条尽量简短，重点写“这次做了什么、影响什么、下一步是什么”。

---

## 2026-12-02

- 在 `styles.css` 中调整搜索框左侧 G 的日间液态玻璃样式，在 `script.js` 中将圆标接入现有的 Chromium 折射滤镜。
- 随后将 G 字形改为半透明四色笔画，加上斜向高光、细描边和下缘阴影。预览见 `output/playwright/search-mark-glass-g.png`。
- 本地 Chrome 在 1280px 和 393px 宽度下均已验证滤镜生效、彩色字形和搜索输入正常。窄屏下另已检查纯透明和夜间模式的滤镜关闭。9 项回归测试通过。
- 根据后续反馈，在 `index.html` 中把彩色字形换为单色 SVG，在 `styles.css` 中收轻底座高光并移除圆标的独立色散效果。Chrome 已检查桌面和窄屏下日夜主题与两种材质的全部 8 种组合。当前预览为 `output/playwright/search-mark-mono-day.png` 和 `output/playwright/search-mark-mono-night.png`。

---

## 2026-09-16

### 主题

搜索联想生产发布与复核完成

- 功能提交 `6c77b0e` 已推送 `origin/codex/suggest-freshness-ranking`，未合并 `main`，原 PR #1 未修改
- 09-15 发布生产部署 `dpl_D3xLfy5iW7G8NCwm73cHfvjuEZi5`，09-16 复核状态为 Ready，正式域名为 `https://liquid-tab.vercel.app`
- 正式站首页与脚本 HTTP 200，线上 `script.js` 与本地逐字一致；`黑寡妇`、`iphone`、`github` 接口均返回 HTTP 200 和 `omnibox-freshness-ranker-v3`
- 生产页移动端 393x852 实测近期报道更新、候选可见且无横向溢出；浏览器控制台 0 错误/警告。真实手机软键盘尚未验证
- 再次运行 `npm test`，9 项通过；最近 24 小时该部署无 5xx 日志，但有一条 `DEP0169 url.parse()` 弃用警告，对应请求成功，调用来源未定位
- 热度仍为引擎顺序与共同推荐的近似信号，近期内容按真实发布日期加权；不宣称接入全网实时搜索量

---

## 2026-09-15

### 主题

搜索联想优先近期内容和当前引擎推荐

### 完成内容

- 修复 Google 中文联想的编码问题，保留原始引擎排名并增加独立引擎共同推荐加分
- 新增已知媒体/官方来源的近期报道候选，校验标题相关性和真实发布时间；最多 2 条，7 天后失效
- 移除按标题长度打破同分的排序方式，避免短旧词插队；前端只应用一次后端总分
- 降低静态实体与模板权重，旧历史频次逐渐衰减；保留原始搜索与网址直达操作
- 缩短 API 缓存，新增 XML 解析依赖、回归测试和本地联调命令

### 验证与交接

- `npm test`：9 项通过，覆盖排序、编码、共同推荐、发布时间、来源过滤、模板退出和失败降级
- `node --check script.js`、`git diff --check` 通过
- 原工作目录所在外置盘掉线后，从 `codex/bottom_navigation_bar_blur_effect` 的 `ed466bc` 恢复到本机持久副本；恢复基线的 `script.js` 与线上文件逐字一致
- 外置盘已恢复，确认原仓库无未提交修改后，将同基线补丁同步回原仓库，工作分支为 `codex/suggest-freshness-ranking`；不使用仍缺少后续修改的 `main` 覆盖线上
- 原仓库执行 `npm ci --ignore-scripts`、`npm test`、语法和 diff 检查通过
- Playwright 实测桌面 1440x1000 与移动端 393x852；`黑寡妇`、`iphone`、`github` 返回不同的真实联想，近期报道带日期并参与排序，移动端无横向溢出，方向键与 Esc 正常，控制台 0 错误/警告

---

## 2026-08-21

### 主题

统一 Windows Chrome 自定义弹窗的滚动条

### 完成内容

- 设置与快捷入口弹窗改为细窄、透明轨道的圆角滚动条
- 弹窗滚动或鼠标靠近弹窗右缘时显示，静止后自动隐藏
- 保留浏览器原生滚轮、触控板、键盘和滑块拖拽行为
- Mac、移动端与其他浏览器继续使用系统滚动条

### 验证

- 已通过 `node --check script.js`
- 已通过 `git diff --check`
- 已用 Playwright 模拟 Windows Chrome：弹窗轨道透明、宽度为 `10px`，靠边/滚动显示、滚轮滚动与自动隐藏均生效
- 已用独立 Mac 会话确认弹窗继续使用系统 `auto` 滚动条；两种环境控制台均无错误或警告

---

## 2026-08-19

### 主题

修正 logo 日夜模式并拉开 Windows Chrome 首屏间距

### 完成内容

- 只交换 Google logo 的日夜配色：白天固定为白色，夜间使用壁纸自适应的深色
- 其他文字、搜索框、快捷卡片和最近浏览的主题配色保持原样
- Windows 桌面版 Chrome 将搜索区首段上边距从 28px 增至 60px，使搜索区及后续组件整体下移
- 快捷区与最近浏览的内部及相互间距未改

### 验证

- 已通过 `node --check script.js`
- 已通过 `git diff --check`
- 已用 Playwright 模拟 Windows Chrome：logo 到搜索区间距为 60px，搜索区到快捷区仍为 34px，快捷区到最近浏览仍为 42px
- 已确认白天 logo 为 `rgba(255, 255, 255, 0.98)`，夜间 logo 为壁纸自适应深色；浏览器控制台无错误或警告

---

## 2026-08-19

### 主题

把 Windows Chrome 的页面滚动条改为 macOS 式悬浮滚动条

### 完成内容

- 仅在 Windows 桌面版 Chrome 隐藏占位式原生滚动条，Mac、移动端和其他浏览器保持原行为
- 新增半透明圆角悬浮滑块，不占页面布局宽度
- 滚动或鼠标靠近窗口右侧时显示，停止交互约 0.9 秒后自动淡出
- 保留轨道点击、滑块拖拽、滚轮和键盘滚动能力

### 验证

- 已通过 `node --check script.js`
- 已通过 `git diff --check`
- 已用 Playwright 模拟 Windows Chrome：原生滚动条宽度为 `0px`，无页面 gutter，滚动/靠边显示、自动隐藏和滑块拖拽均生效
- 已用独立 Mac 会话确认自定义滚动条保持禁用，不覆盖 macOS 系统滚动条

---

## 2026-04-17

### 主题

修正本地 query 模板导致不同搜索词联想内容相同的问题

### 完成内容

- 前端 `query_template` 从固定后缀列表改为按查询意图分流
- 为影视、硬件、开发、AI、Chrome、iOS 等常见词域配置不同扩展词表
- 远端 provider 返回足够候选时，本地模板会自动收缩为 1 到 3 条补位；远端不足时才承担完整兜底
- 未命中明确词域的通用兜底最多保留 3 条，避免普通 query 继续被同一组泛化模板刷屏
- “黑寡妇”等特定 query 不再只套用通用“电影/演员/百科/图片/视频”模板，而会混合蜘蛛、演员、键盘、版本、英文等更贴近真实联想的候选

### 验证

- 已通过 `node --check script.js`
- 已通过 `node --check api/_lib/search-suggest.js`
- 已通过 `node --check api/suggest.js`
- 已通过 `git diff --check`

---

## 2026-04-03

### 主题

建立跨线程上下文文档系统

### 完成内容

- 新增根入口 [`PROJECT_CONTEXT.md`](/Volumes/HP%20P900/goole_ui_pro/PROJECT_CONTEXT.md)
- 新增 `docs/` 核心文档：项目概览、当前状态、下一步、关键决策、工作日志
- 新增 [`docs/threads/README.md`](/Volumes/HP%20P900/goole_ui_pro/docs/threads/README.md) 和 [`docs/threads/THREAD_TEMPLATE.md`](/Volumes/HP%20P900/goole_ui_pro/docs/threads/THREAD_TEMPLATE.md)
- 更新 [`README.md`](/Volumes/HP%20P900/goole_ui_pro/README.md)，把新的上下文入口暴露到根文档

### 影响

- 后续新线程可以优先读文件恢复上下文
- 项目进度不再只存在于单个对话里

### 下一步建议

- 以后每次完成重要任务时，追加一条日志
- 复杂任务额外写一份 `docs/threads/*.md` 交接文件

### 补充

- 阅读顺序已经正式写入 [`docs/CONTEXT_MECHANISM.md`](/Volumes/HP%20P900/goole_ui_pro/docs/CONTEXT_MECHANISM.md)

---

## 2026-04-03

### 主题

搜索联想升级为桌面端液态玻璃弹层，并接入 Vercel 联网联想

### 完成内容

- 完成桌面端搜索联想弹层，补上键盘导航、点击外部关闭、回车执行等交互
- 前端联想改为本地记录、网址直达、快捷方式与远端联想混合排序
- 新增 [`api/suggest`](/Volumes/HP%20P900/goole_ui_pro/api/suggest.js) 和聚合逻辑 [`api/_lib/search-suggest.js`](/Volumes/HP%20P900/goole_ui_pro/api/_lib/search-suggest.js)
- 接入词根扩展、Google/Bing/DuckDuckGo 联想与 Wikipedia 内容结果
- 修正英文词根质量问题，并过滤远端乱码联想结果
- 已推送 GitHub `main`，并部署到 Vercel 生产域名 `liquid-tab.vercel.app`

### 影响

- 搜索框体验从纯本地补全升级为更接近浏览器 omnibox 的混合联想
- 前端不再直接请求第三方联想接口，CORS 和浏览器侧失败率明显降低
- 项目从纯静态原型演进为“静态前端 + 轻量 serverless API”的结构

### 下一步建议

- 把同一套联想体验补到移动端
- 继续调排序策略，减少内容结果过重或词根结果过早冒头的情况
- 视需要补一份 `/api/suggest` 的接口说明，方便后续线程继续接

---

## 2026-04-16

### 主题

搜索联想向 Chrome Omnibox 风格的 provider/ranker 架构推进

### 完成内容

- 重构 [`api/_lib/search-suggest.js`](/Volumes/HP%20P900/goole_ui_pro/api/_lib/search-suggest.js)，新增站点索引、实体索引、拼写容错、零输入推荐、provider 配额、canonical 去重和 relevance 排序
- 更新 [`api/suggest.js`](/Volumes/HP%20P900/goole_ui_pro/api/suggest.js)，让空输入也能通过同一套后端模型返回零输入候选
- 更新 [`script.js`](/Volumes/HP%20P900/goole_ui_pro/script.js)，把前端本地最近记录、快捷入口、常用入口和远端候选统一进本地 ranker 二次融合
- 更新联想弹层标题逻辑，能区分零输入、拼写容错、站点/实体、词根和内容联想
- 追加关键决策与当前状态文档

### 验证

- 已通过 `node --check api/_lib/search-suggest.js`
- 已通过 `node --check api/suggest.js`
- 已通过 `node --check script.js`
- 已用 Node 直接调用 `/api/suggest` handler 验证空输入、`goole` 拼写容错和 `chrome 地址栏` 实体联想

### 下一步建议

- 接入真实点击反馈、访问频次和最近访问时间，让排序从规则权重进一步走向可学习模型
- 把硬编码站点/实体 catalog 抽成可配置数据或真实索引
- 为 `/api/suggest` 补接口说明，固定 `providerType`、`relevance`、`stats` 的兼容约定

---

## 2026-04-16

### 主题

为 Chrome 式联想补本地行为信号

### 完成内容

- 新增隐藏持久化字段 `history`，最多保留 48 条搜索/访问行为
- 保留 `recent` 作为首页展示列表，最多 4 条；`history` 用于联想排序记忆
- `addRecentEntry(entry)` 现在会记录 `visitCount`、`firstVisitedAt`、`lastVisitedAt`、`lastProviderType`、`lastBadge` 和 `lastQuery`
- 本地联想 ranker 已把访问频次、最近访问时间和 provider affinity 纳入分数
- 搜索提交、网址直达、联想点击、快捷入口点击都会记录来源 provider
- `stateStore.clearRecent()` 现在会同时清空可见最近记录和隐藏排序历史

### 验证

- 已通过 `node --check script.js`

### 下一步建议

- 增加设置项文案，明确“清空最近浏览”也会清除排序记忆
- 若继续靠近 Chrome，可把 `history` 的行为信号导出为更明确的 feature 对象，便于之后接入 ML rerank 或 A/B 权重实验

---

## 2026-04-16

### 主题

把联想排序改成显式 feature vector

### 完成内容

- 前端本地 ranker 新增 `createSearchSuggestionFeatureVector()` 和 `scoreSearchSuggestionFeatures()`
- 后端 suggest ranker 新增 `createRankerFeatureVector()` 和 `scoreRankerFeatures()`
- 后端模型标记从 `omnibox-provider-ranker-v1` 升级为 `omnibox-feature-ranker-v2`
- 排序分数不再散落为临时加减法，而是由 base priority、文本命中、导航加分、零输入加分、频次、最近访问、provider affinity、provider demotion、typo penalty 等 feature 组合而成

### 下一步建议

- 做一个开发态 debug 开关，临时显示每条候选的 feature breakdown，方便肉眼调权重
- 根据真实使用一两天后的 `history` 数据，微调 feature weights 和 provider quotas

---

## 2026-04-16

### 主题

补上联想排序的可见调试入口

### 完成内容

- 设置面板新增“联想调试”开关
- 前端联想项在调试开启时显示 `score`、`providerType` 和主要 feature breakdown
- `/api/suggest` 支持 `debug=1`，后端会返回 `debugFeatures` 和 `debugScore`
- 补充说明：直接用 `file://` 打开页面时，后端 `/api/suggest` 不会运行，只能验证本地联想与本地排序

### 验证

- 已通过 `node --check api/_lib/search-suggest.js`
- 已通过 `node --check api/suggest.js`
- 已通过 `node --check script.js`
- 已用 `getRemoteSuggestions({ debug: true })` 验证后端返回 `debugFeatures`

---

## 2026-04-16

### 主题

把联想面板从“结果卡片”改成真正的候选列表

### 完成内容

- 输入非空 query 时，前端会立即生成本地 query 扩展候选，不再依赖 `/api/suggest` 才能出现多条联想
- 搜索候选第一条改为“query - 搜索引擎 搜索”的 omnibox 行
- 联想上限提高到 10 条，本地候选上限提高到 8 条
- 新增 `query_template` providerType，并接入本地 ranker 的 quota/demotion
- 联想面板视觉改为更接近 Chrome 的白色高密度列表，隐藏说明性 header，搜索项使用放大镜图标，网址/内容项保留方形缩略占位
- 桌面聚焦时搜索区会扩展到接近视口宽度，让联想面板从小卡片变成 omnibox 式宽列表

### 验证

- 已通过 `node --check script.js`
- 已通过 `node --check api/_lib/search-suggest.js`
- 已通过 `node --check api/suggest.js`
- 已通过 `git diff --check`
- 已用本地静态服务 + Playwright/Chrome 验证输入“黑寡妇”时返回 9 条候选，并生成截图 `/tmp/liquid-tab-suggest-wide2.png`

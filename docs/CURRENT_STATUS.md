# 当前状态

更新日期：2026-08-21

## 当前项目状态

项目已经是一个可直接打开使用的静态前端原型，核心 UI、视觉风格切换、状态持久化与基础交互都已经成型；同时已补上 Vercel Serverless 搜索联想接口，并把联想逻辑推进到更接近 Chrome Omnibox 的“多 provider 召回 + canonical 去重 + 分数融合 + 来源配额”模型。

## 已经稳定的部分

- 根目录静态文件可直接运行：`index.html`、`styles.css`、`script.js`
- Windows 桌面版 Chrome 的页面与设置/快捷入口弹窗统一使用半透明滚动条：不再显示宽白轨道，滚动或鼠标靠近对应右侧边缘时显示，静止后自动隐藏；Mac 和移动端仍使用系统滚动条
- 日/夜主题的 logo 配色已独立于其他组件修正：白天显示白色 logo，夜间使用壁纸自适应深色 logo；Windows Chrome 的组件组整体与 logo 拉开额外间距
- 已接入桌面端搜索联想弹层，联想窗口沿用液态玻璃视觉
- 搜索联想已支持“本地历史行为 + 快捷入口 + 零输入常用入口 + 站点索引 + 实体索引 + 拼写容错 + 词根扩展 + 联网建议 + 内容结果”的混合排序
- 前端已拆分 `recent` 与 `history`：`recent` 只展示 4 条，`history` 保留最多 48 条用于访问次数、最近访问时间和 provider 来源排序
- 设置面板新增“联想调试”开关，打开后会在联想项下显示 provider、score 和主要排序 feature，方便确认排序模型是否生效
- 输入任意非空 query 时，前端会立即生成 Chrome 式本地 query 扩展候选；本地兜底已经按查询意图分流，并会在远端候选足够时自动降到少量补位，未命中明确词域的通用兜底最多 3 条，避免不同 query 看起来套同一组模板
- 联想面板已改成更接近 Chrome 的高密度白色宽列表：桌面聚焦时扩展到接近视口宽度、隐藏说明性头部、使用搜索图标行、提高候选数量上限
- `/api/suggest` 已输出 `providerType`、`relevance`、扩展 stats 和 `omnibox-feature-ranker-v2` 模型标记，便于后续继续调权重
- Vercel 生产环境已可稳定返回真实联想结果，GitHub 与部署链路已打通
- 状态读写已有统一框架，避免新线程继续把持久化逻辑写散
- 已接入现成液态玻璃相关库，减少重复造轮子
- 现有 README 已经能说明项目用途与基本使用方式

## 当前结构上的真实情况

- 仓库里有一个 `app/` 目录，但当前可用实现仍然以根目录静态文件为主
- `api/` 目录承载 Vercel Serverless Functions，目前主要提供 `/api/suggest`；候选召回和排序主体在 [`api/_lib/search-suggest.js`](/Volumes/HP%20P900/goole_ui_pro/api/_lib/search-suggest.js)
- 线程之间的上下文之前主要依赖人工口头说明，缺少统一交接入口
- 本次已经开始补齐跨线程文档系统

## 当前最重要的约束

- 任何新增持久化字段都要先走状态框架
- 搜索联想的前端降级路径要保留，远端接口失败时不能影响本地联想与基本搜索
- 如果直接用 `file://` 打开 `index.html`，`/api/suggest` 后端联想不会运行；此时只能验证本地联想、历史行为和调试分数。需要后端 provider 时用 Vercel 生产环境或本地 serverless 开发环境。
- Chrome 式联想现在依赖 providerType、priority/relevance、canonical key、provider quota 和显式 ranking feature；后续加新来源时应先作为 provider 接入，再进入统一 ranker
- `query_template` 只用于本地兜底和补位，不应使用固定全局后缀刷满候选列表；远端搜索引擎、站点、实体、历史和内容 provider 应优先决定主要联想内容
- 用户行为信号通过 [`script.js`](/Volumes/HP%20P900/goole_ui_pro/script.js) 的 `history` 字段维护；不要把访问计数或时间戳散写到 DOM 或单独 localStorage key
- 功能变更完成后，应同步更新文档中的“当前状态”和“下一步”
- 如果一次线程涉及较复杂分析、试验或交接，应留下单独线程记录

## 本次建立文档系统后的预期状态

- 新线程可以只看文档就知道项目是什么、做到哪了、接下来做什么
- 重要决策和进展能被沉淀到仓库，而不是停留在单一对话里
- 后续再开线程时，可以优先读文件而不是重新问项目背景

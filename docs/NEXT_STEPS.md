# 下一步

更新日期：2026-08-21

## 高优先级

- 后续每次有实质变更时，同步更新 [`docs/CURRENT_STATUS.md`](/Volumes/HP%20P900/goole_ui_pro/docs/CURRENT_STATUS.md) 和 [`docs/WORK_LOG.md`](/Volumes/HP%20P900/goole_ui_pro/docs/WORK_LOG.md)
- 新线程在开始改动前，先检查 [`docs/threads/`](/Volumes/HP%20P900/goole_ui_pro/docs/threads/README.md) 是否已经有同类任务的交接文档
- 搜索联想继续迭代时，优先沿用 provider/ranker 模型，不要回退成前端或 API 里各自手写排序
- 本地 `query_template` 只能作为远端不足时的兜底补位；继续调体验时优先扩充真实 provider 或意图词表，不要再用一组固定后缀铺满所有 query
- 下次能接触实体 Windows 设备时，复核页面和设置弹窗滚动条在 Chrome 触控板、鼠标滚轮和 100%/125% 系统缩放下的滑块尺寸、拖拽手感，以及 logo 与组件组的新间距

## 建议下一批可继续推进的方向

- 把桌面端这套搜索联想补到移动端，并决定移动端弹层是跟随搜索框展开，还是改成全宽面板
- 继续优化 Chrome 式排序，下一步重点是用真实使用数据微调 feature weights、provider 动态配额和更稳定的 URL/title 特征
- 可以在设置里补一个“清除搜索历史/排序记忆”的明确入口；当前“清空最近浏览”已经会同时清除隐藏 `history`
- 把站点/实体 catalog 从硬编码演进为可配置数据源，或者接入真正的历史记录/书签/站点索引
- 如果后续要长期保留 `api/`，可以补一份简单的接口说明，写清 `/api/suggest` 的输入、输出、`providerType`、`relevance` 和降级策略
- 把当前主要页面模块梳理成更明确的区块说明，方便以后做局部重构
- 如果后续会反复做视觉实验，可按主题或功能建立更细的线程交接文件
- 若项目未来转向构建型工程，可补一份“迁移路线”文档，避免根目录静态实现和新结构并行失控

## 什么时候要新建线程记录

- 一次改动跨越多个文件，且有明显设计取舍
- 做了实验分支、备选方案比较或失败尝试
- 后续接手者如果不看过程就容易重复踩坑

## 接手建议

如果你是新线程，第一步先读 [`PROJECT_CONTEXT.md`](/Volumes/HP%20P900/goole_ui_pro/PROJECT_CONTEXT.md)，第二步看当前状态，第三步只打开与你任务直接相关的源码文件。

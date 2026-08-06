# PdfToolbox 分阶段验收计划

> 状态：正式计划，待执行
> 日期：2026-08-06
> 适用范围：Sprint 0–5 的入口、范围、验收、Go/No-Go 与回滚
> 关联：`PdfToolbox-验证与验收计划.md`、`PdfToolbox-前后端并行协作计划.md`

## 1. 通用规则

每个 Sprint 开始前检查入口条件，结束时形成范围、证据、已知限制和回写记录。任何 Go/No-Go 都以实际验证为准；不能只用“代码已写完”“已合并”或“编译通过”替代验收。

通用命令为 `cargo test`、`npm run lint`、`npm run build`；具体 Sprint 可增加样本回归和人工检查。命令失败、未确认的契约变更、active Core 回归失败或敏感信息风险均为 No-Go。

## 2. Sprint 0：基线审计

| 项目 | 规则 |
|---|---|
| 入口 | 当前工作区、工具/命令/风险矩阵可读取；Core 10 范围已确认 |
| 范围 | 工具矩阵、命令矩阵、前端入口、后端能力、构建基线和风险清单 |
| 非目标 | 不以审计替代实现、迁移或发布验收 |
| DoD | 每个 Core 工具的状态、入口、命令和风险可追溯；blocked 项明确原因 |
| 验收 | 审查 `项目计划/审计输出/`，必要时运行基线命令并记录结果 |
| Go/No-Go | 信息完整且风险有归属后可进 Sprint 1；关键事实未知则 No-Go |
| 回写 | 审计输出、审查报告、`State/current.md`、`State/pitfalls.md` |

## 3. Sprint 1：契约冻结与迁移基础

| 项目 | 规则 |
|---|---|
| 入口 | Sprint 0 矩阵已更新；Core 10 范围和迁移策略明确 |
| 范围 | Tool/Command/Error Contract、adapter、统一 `ToolRunResponse`、legacy 映射与状态模型 |
| 非目标 | 不将未验证 Advanced/Experimental 工具升为 active；不做在线能力 |
| DoD | 命令、camelCase 参数、输出、错误码与 adapter 一致；前后端可按冻结契约并行 |
| 验收 | adapter/单元测试、`cargo test`、`npm run lint`、`npm run build` |
| Go/No-Go | Core 契约和迁移边界无漂移才可进 Sprint 2/3；命令未注册或返回不明则 No-Go |
| 回写 | 工具/命令矩阵、ContractMigration、协作记录、State |

## 4. Sprint 2：首页工具中心

| 项目 | 规则 |
|---|---|
| 入口 | 首页信息架构与 UI 规范已读取；Core 六项与状态治理已确认 |
| 范围 | 导航、搜索、Core 快捷区、分类网格、`pending`/`paused` 显示与窄屏布局 |
| 非目标 | 最近使用/常用工具、在线入口可用化、复制两套工具卡片 |
| DoD | 搜索匹配名称/描述/别名；pending 禁用、paused 隐藏、空状态不视为 active；可访问性基线通过 |
| 验收 | `npm run lint`、`npm run build`、键盘/焦点/1024px 人工检查 |
| Go/No-Go | 状态不可误导且 Core 入口清楚才可通过；任何未实现工具可执行即 No-Go |
| 回写 | 首页计划、交互与可访问性记录、工具矩阵、State |

## 5. Sprint 3：通用工具工作台

| 项目 | 规则 |
|---|---|
| 入口 | 契约冻结；详情页与状态模型计划已读取；adapter 可用 |
| 范围 | 普通三栏工作台、输入/设置/处理/预览/结果面板、错误恢复与窄屏纵向流程 |
| 非目标 | 取消、真实进度、处理日志、第一阶段 FAQ 内容 |
| DoD | UI 只消费 `ToolRunResponse`；右栏保留状态/动作与隐私说明；FAQ 仅预留；多输出规则不被破坏 |
| 验收 | `npm run lint`、`npm run build`、键盘/ARIA/reduced motion/长文件名/小窗口检查 |
| Go/No-Go | 处理状态、重试重置和结果动作稳定才可通过；直接 legacy 判断或重复 invoke 为 No-Go |
| 回写 | 详情页计划、组件拆分计划、可访问性记录、State |

## 6. Sprint 4：特殊工具与 Core 回归

| 项目 | 规则 |
|---|---|
| 入口 | 普通工作台稳定；特殊工具契约、样本与依赖状态明确 |
| 范围 | 优先拆分、旋转等特殊模块；创建 test-assets 与 Core 10 Rust 结构回归 |
| 非目标 | 未确认外部依赖、OCR/HEIC/在线功能的启用 |
| DoD | 特殊模块复用基础组件；Core 10 回归与无效 PDF 错误路径可运行 |
| 验收 | `cargo test`、`npm run lint`、`npm run build`、按验证计划进行中文水印/页码/旋转人工检查 |
| Go/No-Go | Core 10 结构和视觉结果通过才可进入发布准备；任何 Core 回归失败为 No-Go |
| 回写 | 验证与验收记录、风险矩阵、State、工具/命令矩阵 |

## 7. Sprint 5：质量、发布与回滚准备

| 项目 | 规则 |
|---|---|
| 入口 | 前四个 Sprint DoD 完成或已批准限制明确；Core 10 回归已建立 |
| 范围 | 回归收敛、性能/小窗口检查、文档同步、发布候选与回滚说明 |
| 非目标 | 借发布窗口新增未经计划的新功能；默认启用在线能力 |
| DoD | Core 10 满足 `PdfToolbox-验证与验收计划.md` 的发布级 Go 条件；已知风险、限制与回滚步骤完整 |
| 验收 | 全量 `cargo test`、`npm run lint`、`npm run build`、Core 样本回归、人工视觉检查；Tauri 安装包构建按发布决策另行执行 |
| Go/No-Go | 由发布评审基于验证证据决定；Playwright 如未到确认门禁，不是当前必须项 |
| 回写 | 发布记录、审查报告、State、风险矩阵、版本说明与回滚说明 |

## 8. 回滚规则

回滚以最小可恢复范围为准：撤回导致失败的实现或契约变更，恢复经验证的 adapter/命令组合，将受影响工具降为 `pending` 或 `paused`，保留失败记录并安排复测。Core 工具阻塞风险不得被隐藏；Experimental 失败可隔离入口但仍须记录限制。

## 9. 计划与状态回写清单

每个 Sprint 结束前至少检查并按需更新：总计划、相应页面/契约计划、`PdfToolbox-验证与验收计划.md`、审计输出、`PdfToolbox-计划完整性审查报告.md`、`State/current.md` 与 `State/pitfalls.md`。若 Sprint 完成了重要阶段，必须写入当前状态。

## 10. 决策门禁

- “每 Sprint 一个集成分支 + 短生命周期任务分支”仅为推荐协作方案；在并行 Sprint 开始前最终确认。
- Playwright 建议在 Sprint 5 前评估，不作为已启用能力。
- 最近使用/常用工具、Core 快捷区最终项数、在线能力第二阶段范围，均须按各自计划的门禁确认后才可进入实现。

# Enterprise Planning Package Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 补齐七份项目级正式计划，并使总计划、审查报告、开发前必读规则和当前状态保持一致。

**Architecture:** 七份计划按“产品信息架构 → 页面工作区 → 交互基线 → 验证门禁 → 协作治理 → 分阶段验收”分层。未确认事项统一记录为推荐方案和决策门禁，不修改任何业务源码。

**Tech Stack:** Markdown、Git、现有 ToolContract / CommandContract / ErrorContract / ContractMigration 文档。

---

### Task 1: 产品信息架构与首页计划

**Files:**
- Create: `项目治理/01-产品与前端/PdfToolbox-产品信息架构计划.md`
- Create: `项目治理/01-产品与前端/PdfToolbox-首页改版计划.md`

- [ ] **Step 1: 创建产品信息架构计划**

写入目标、范围、信息架构、导航、工具状态、搜索、离线边界、决策门禁和验收。固定第一阶段首页顺序为“顶部导航 → 搜索 → Core 快捷区 → 分类网格”；标记最近使用和常用工具为“推荐不做，首页 Sprint 前确认”；固定在线入口为禁用的“规划中”。

- [ ] **Step 2: 创建首页改版计划**

定义 Core 六项为合并、拆分、压缩、旋转、删除、图片转 PDF；定义搜索匹配名称、描述和别名；定义 pending 禁用、paused 隐藏、空状态不得视为 active；记录桌面与小窗口验收和与 `ToolCatalog` / `ToolCard` 的交接。

- [ ] **Step 3: 验证交叉引用**

Run: `Select-String -Path '项目治理/01-产品与前端/PdfToolbox-产品信息架构计划.md','项目治理/01-产品与前端/PdfToolbox-首页改版计划.md' -Pattern 'ToolContract|pending|paused|Core|决策门禁'`

Expected: 两个文件都引用 ToolContract，且首页计划包含状态治理和 Core 六项。

### Task 2: 详情页与可访问性计划

**Files:**
- Create: `项目治理/01-产品与前端/PdfToolbox-详情页改版计划.md`
- Create: `项目治理/01-产品与前端/PdfToolbox-交互与可访问性计划.md`

- [ ] **Step 1: 创建详情页改版计划**

定义普通工具三栏工作台、特殊工具模块、输入/预览/结果职责、移动端降级、错误恢复和结果动作。固定多输出工具在中栏预览下方显示文件卡片，右栏只放状态和动作；固定 FAQ 第一阶段不渲染、隐私说明保留；要求 UI 只消费 `ToolRunResponse`。

- [ ] **Step 2: 创建交互与可访问性计划**

定义键盘顺序、焦点环、ARIA 标签、表单标签与错误关联、图标按钮 Tooltip、颜色对比、reduced motion、长文件名截断、小窗口和屏幕阅读器基础要求；明确适用于首页和详情页。

- [ ] **Step 3: 验证状态和契约边界**

Run: `Select-String -Path '项目治理/01-产品与前端/PdfToolbox-详情页改版计划.md','项目治理/01-产品与前端/PdfToolbox-交互与可访问性计划.md' -Pattern 'ToolRunResponse|隐私优先|常见问题|ARIA|reduced motion'`

Expected: 详情页计划覆盖统一结果和右栏规则；可访问性计划覆盖 ARIA 与 reduced motion。

### Task 3: 验证与验收计划

**Files:**
- Create: `项目治理/04-审计与验收/PdfToolbox-验证与验收计划.md`
- Reference: `docs/superpowers/specs/2026-08-06-core10-regression-design.md`

- [ ] **Step 1: 创建验证与验收计划**

把已批准的 Core 10 回归设计转为正式规则：`test-assets/` 合成资产、Core 10 Rust 结构回归、无效 PDF 错误路径、人工检查中文水印/页码/旋转、失败记录字段、常规门禁和发布 Go/No-Go。

- [ ] **Step 2: 写明未生效范围**

记录 Playwright 为“推荐延后到 Sprint 5 前确认”，Tauri 安装包构建为发布门禁但不属于当前样本回归执行范围；不得将两者写成当前已启用能力。

- [ ] **Step 3: 验证基线一致性**

Run: `Select-String -Path '项目治理/04-审计与验收/PdfToolbox-验证与验收计划.md' -Pattern 'test-assets|Core 10|cargo test|npm run lint|npm run build|Go/No-Go'`

Expected: 正式计划完整覆盖已批准规格中的资产、自动化、人工检查和门禁。

### Task 4: 并行协作与分阶段验收计划

**Files:**
- Create: `项目治理/03-执行与协作/PdfToolbox-前后端并行协作计划.md`
- Create: `项目治理/03-执行与协作/PdfToolbox-分阶段验收计划.md`

- [ ] **Step 1: 创建前后端并行协作计划**

定义契约冻结、前端 adapter/mock、后端命令迁移、交付物、阻塞报告和合并顺序。将“每 Sprint 集成分支 + 前后端短生命周期任务分支”标为推荐方案，要求并行开发前确认；禁止在未冻结命令、参数、输出和错误码时合并跨端变更。

- [ ] **Step 2: 创建分阶段验收计划**

为 Sprint 0-5 分别定义入口条件、范围、非目标、DoD、验收命令、手工检查、Go/No-Go、回滚条件和必须回写的文档。Core 10 的发布级 DoD 必须依赖验证与验收计划，不能只依赖编译结果。

- [ ] **Step 3: 验证治理交接**

Run: `Select-String -Path '项目治理/03-执行与协作/PdfToolbox-前后端并行协作计划.md','项目治理/03-执行与协作/PdfToolbox-分阶段验收计划.md' -Pattern '契约冻结|分支|阻塞|Go/No-Go|回滚|验证与验收'`

Expected: 协作计划覆盖冻结与分支；分阶段验收计划覆盖 Go/No-Go、回滚和验证依赖。

### Task 5: 同步治理入口与状态

**Files:**
- Modify: `项目治理/03-执行与协作/PdfToolbox-企业级前后端并行开发总计划.md`
- Modify: `项目治理/04-审计与验收/PdfToolbox-计划完整性审查报告.md`
- Modify: `AGENTS.md`
- Modify: `项目治理/05-状态与风险/当前状态.md`

- [ ] **Step 1: 更新总计划与审查报告**

把七份文件加入总计划的执行入口；将审查报告的七项“缺失计划”更新为“已补齐，待执行”，同时保留实现与验收尚未完成的事实。

- [ ] **Step 2: 更新开发前必读规则**

在 `AGENTS.md` 的计划目录、任务类型表和测试/验收读取规则中加入七份文件；首页、详情页、可访问性、协作、验收任务必须能定位到对应文档。

- [ ] **Step 3: 更新当前状态**

在 `项目治理/05-状态与风险/当前状态.md` 记录：用户已确认建立 `test-assets/`、直接覆盖 Core 10、采用 Rust 自动化加人工视觉检查；记录七份计划已建立但尚未开始源码实施。

- [ ] **Step 4: 最终文档验证**

Run: `git diff --check`

Expected: 无空白错误；七个文件存在，治理入口均能引用它们，且没有 `TODO`、`TBD` 或把待确认方案写成已生效需求。

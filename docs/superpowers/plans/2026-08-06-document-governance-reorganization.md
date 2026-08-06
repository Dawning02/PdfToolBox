# Document Governance Reorganization Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 将当前平铺和分散的项目规则、计划、状态、任务与审计资料迁移为可导航、可恢复、分类明确的 `项目治理/` 文档体系。

**Architecture:** `项目治理/README.md` 作为唯一导航入口，按总览、前端、后端契约、执行协作、审计验收、状态风险和历史归档分层。`docs/superpowers/` 保留原位作为规格与执行计划来源；文档分支和源码快照分支已分别提供恢复基线。

**Tech Stack:** Markdown、Git、PowerShell、现有 `AGENTS.md` 与 `State` 治理规则。

---

### Task 1: 创建治理目录、导航和生命周期文件

**Files:**
- Create: `项目治理/README.md`
- Create: `项目治理/00-总览与决策/项目治理索引.md`
- Create: `项目治理/00-总览与决策/开发进度看板.md`
- Create: `项目治理/00-总览与决策/决策登记册.md`

- [ ] **Step 1: 创建七个分类目录和四个治理入口文件**

建立 `00-总览与决策`、`01-产品与前端`、`02-后端与契约`、`03-执行与协作`、`04-审计与验收/审计输出`、`05-状态与风险`、`90-历史归档/历史任务`、`90-历史归档/历史开发文档`。在 README 中写明：当前分支为文档治理分支、文档恢复提交 `3d24a97`、源码恢复提交 `9a86017`、`docs/superpowers/` 不移动、`.codex/` 和 `.vs/` 不纳入治理资料。

- [ ] **Step 2: 写入索引的分类与读取顺序**

索引必须列出每个分类的用途、权威文档、状态含义（草案/已确认/待执行/执行中/已验证/已归档）和开发前阅读顺序：先总览、状态风险、总计划、完整性审查，再按任务类型进入产品前端、后端契约、协作或验收分类。

- [ ] **Step 3: 写入进度看板和决策登记册初始内容**

进度看板记录 Sprint 1 契约冻结、七份正式计划待执行、Core 10 样本回归未建立、当前阻塞与下一步。决策登记册记录已确认的 Core 10、`test-assets/`、adapter 迁移、离线边界，以及仍待门禁确认的首页快捷区、Playwright、分支模式、`split` 别名、`pdf_to_text` 和在线能力。

- [ ] **Step 4: 验证入口文件完整性**

Run:

```powershell
Get-ChildItem -LiteralPath '项目治理' -Recurse -File | Select-Object -ExpandProperty FullName
Select-String -LiteralPath '项目治理/README.md','项目治理/00-总览与决策/项目治理索引.md' -Pattern '3d24a97|9a86017|docs/superpowers|开发前'
```

Expected: 四个入口文件和目标分类目录存在，且 README 记录两个恢复提交与来源目录例外。

### Task 2: 迁移产品与前端计划

**Files:**
- Move: `项目计划/PdfToolbox-产品信息架构计划.md` → `项目治理/01-产品与前端/`
- Move: `项目计划/PdfToolbox-首页改版计划.md` → `项目治理/01-产品与前端/`
- Move: `项目计划/PdfToolbox-详情页改版计划.md` → `项目治理/01-产品与前端/`
- Move: `项目计划/PdfToolbox-交互与可访问性计划.md` → `项目治理/01-产品与前端/`
- Move: `项目计划/PdfToolbox-前端UI风格规范.md` → `项目治理/01-产品与前端/`
- Move: `项目计划/PdfToolbox-前端组件拆分计划.md` → `项目治理/01-产品与前端/`
- Move: `项目计划/PdfToolbox-前端需求文档.md` → `项目治理/01-产品与前端/`
- Move: `项目计划/PdfToolbox-前端状态模型计划.md` → `项目治理/01-产品与前端/`

- [ ] **Step 1: 使用显式 `git mv` 迁移八份前端资料**

Run:

```powershell
git mv -- '项目计划/PdfToolbox-产品信息架构计划.md' '项目计划/PdfToolbox-首页改版计划.md' '项目计划/PdfToolbox-详情页改版计划.md' '项目计划/PdfToolbox-交互与可访问性计划.md' '项目计划/PdfToolbox-前端UI风格规范.md' '项目计划/PdfToolbox-前端组件拆分计划.md' '项目计划/PdfToolbox-前端需求文档.md' '项目计划/PdfToolbox-前端状态模型计划.md' '项目治理/01-产品与前端/'
```

- [ ] **Step 2: 更新索引的前端分类表**

为八份文档分别标注用途：产品入口、首页、详情页、可访问性、视觉规范、组件边界、功能需求、状态模型；索引不得复制正文。

- [ ] **Step 3: 验证迁移结果**

Run:

```powershell
Get-ChildItem -LiteralPath '项目治理/01-产品与前端' -File | Measure-Object
Test-Path -LiteralPath '项目计划/PdfToolbox-首页改版计划.md'
```

Expected: 前端目录含 8 个文件；原首页计划路径返回 `False`。

### Task 3: 迁移后端与契约计划

**Files:**
- Move: `项目计划/ToolContract-工具契约标准.md` → `项目治理/02-后端与契约/`
- Move: `项目计划/CommandContract-Tauri命令契约标准.md` → `项目治理/02-后端与契约/`
- Move: `项目计划/ErrorContract-错误模型标准.md` → `项目治理/02-后端与契约/`
- Move: `项目计划/ContractMigration-契约迁移计划.md` → `项目治理/02-后端与契约/`
- Move: `项目计划/PdfToolbox-后端需求文档.md` → `项目治理/02-后端与契约/`
- Move: `项目计划/PdfToolbox-前后端接口统一需求文档.md` → `项目治理/02-后端与契约/`

- [ ] **Step 1: 使用显式 `git mv` 迁移六份后端/契约资料**

Run:

```powershell
git mv -- '项目计划/ToolContract-工具契约标准.md' '项目计划/CommandContract-Tauri命令契约标准.md' '项目计划/ErrorContract-错误模型标准.md' '项目计划/ContractMigration-契约迁移计划.md' '项目计划/PdfToolbox-后端需求文档.md' '项目计划/PdfToolbox-前后端接口统一需求文档.md' '项目治理/02-后端与契约/'
```

- [ ] **Step 2: 在索引中登记契约读取链**

索引规定：命令或前后端联调先读 ToolContract、CommandContract、ErrorContract、ContractMigration、接口统一文档；后端 PDF 处理额外读后端需求与状态风险。

- [ ] **Step 3: 验证迁移与分类数量**

Run:

```powershell
Get-ChildItem -LiteralPath '项目治理/02-后端与契约' -File | Measure-Object
```

Expected: 后端与契约目录含 6 个文件。

### Task 4: 迁移执行、审计、验收、状态和历史资料

**Files:**
- Move: `项目计划/PdfToolbox-企业级前后端并行开发总计划.md` → `项目治理/03-执行与协作/`
- Move: `项目计划/PdfToolbox-前后端并行协作计划.md` → `项目治理/03-执行与协作/`
- Move: `项目计划/PdfToolbox-分阶段验收计划.md` → `项目治理/03-执行与协作/`
- Move: `项目计划/PdfToolbox-现状审计计划.md` → `项目治理/04-审计与验收/`
- Move: `项目计划/PdfToolbox-计划完整性审查报告.md` → `项目治理/04-审计与验收/`
- Move: `项目计划/PdfToolbox-验证与验收计划.md` → `项目治理/04-审计与验收/`
- Move: `项目计划/审计输出/*` → `项目治理/04-审计与验收/审计输出/`
- Move: `State/current.md`、`State/pitfalls.md` → `项目治理/05-状态与风险/`
- Move: `tasks/plan.md`、`tasks/todo.md` → `项目治理/90-历史归档/历史任务/`
- Move: `docs/backend-development-plan.md`、`docs/development-progress.md` → `项目治理/90-历史归档/历史开发文档/`

- [ ] **Step 1: 迁移执行和验收资料**

Run:

```powershell
git mv -- '项目计划/PdfToolbox-企业级前后端并行开发总计划.md' '项目计划/PdfToolbox-前后端并行协作计划.md' '项目计划/PdfToolbox-分阶段验收计划.md' '项目治理/03-执行与协作/'
git mv -- '项目计划/PdfToolbox-现状审计计划.md' '项目计划/PdfToolbox-计划完整性审查报告.md' '项目计划/PdfToolbox-验证与验收计划.md' '项目治理/04-审计与验收/'
git mv -- '项目计划/审计输出/工具矩阵.md' '项目计划/审计输出/命令矩阵.md' '项目计划/审计输出/前端入口矩阵.md' '项目计划/审计输出/后端能力矩阵.md' '项目计划/审计输出/构建基线.md' '项目计划/审计输出/风险矩阵.md' '项目治理/04-审计与验收/审计输出/'
```

- [ ] **Step 2: 迁移状态与历史资料**

Run:

```powershell
git mv -- 'State/current.md' 'State/pitfalls.md' '项目治理/05-状态与风险/'
git mv -- 'tasks/plan.md' 'tasks/todo.md' '项目治理/90-历史归档/历史任务/'
git mv -- 'docs/backend-development-plan.md' 'docs/development-progress.md' '项目治理/90-历史归档/历史开发文档/'
```

- [ ] **Step 3: 标注归档资料和当前状态**

在两个归档文件夹各增加 README，说明资料为历史记录、不替代当前规则；在 `当前状态.md` 增加此次治理重组与恢复分支信息；在 `风险与注意事项.md` 保留原有风险正文。

- [ ] **Step 4: 验证类别计数**

Run:

```powershell
Get-ChildItem -LiteralPath '项目治理/03-执行与协作' -File | Measure-Object
Get-ChildItem -LiteralPath '项目治理/04-审计与验收/审计输出' -File | Measure-Object
Get-ChildItem -LiteralPath '项目治理/05-状态与风险' -File | Measure-Object
```

Expected: 分别为 3、6、2 个文件；历史资料位于 `90-历史归档/`。

### Task 5: 同步引用、开发规则与恢复入口

**Files:**
- Modify: `AGENTS.md`
- Modify: `README.md`
- Modify: 所有当前有效 `项目治理/**/*.md`
- Modify: `docs/superpowers/specs/2026-08-06-document-governance-reorganization-design.md`
- Modify: `docs/superpowers/plans/2026-08-06-enterprise-planning-package.md`

- [ ] **Step 1: 更新 AGENTS 的目录树与必读规则**

将所有 `项目计划/` 和 `State/` 路径替换为对应 `项目治理/` 分类路径；将“开发前必须读取”更新为：`05-状态与风险/当前状态.md`、`05-状态与风险/风险与注意事项.md`、`03-执行与协作/企业级前后端并行开发总计划.md`、`04-审计与验收/计划完整性审查报告.md`。

- [ ] **Step 2: 更新根 README 的文档入口**

增加“项目治理”章节，仅链接 `项目治理/README.md`、当前状态、总计划、审查报告和 Superpowers 来源目录；不在根 README 复制各计划正文。

- [ ] **Step 3: 用迁移映射逐项更新 Markdown 引用**

对所有非 `.git`、`node_modules`、`.codex`、`.claude`、`.vs` 的 Markdown 文件执行受控替换，将旧路径映射到新路径。对历史归档文件只更新路径，不改写历史结论；`docs/superpowers/` 保持其原目录，但内部链接迁移到新的治理路径。

- [ ] **Step 4: 验证旧路径引用已清零**

Run:

```powershell
$files = Get-ChildItem -LiteralPath . -Recurse -File -Filter '*.md' | Where-Object { $_.FullName -notmatch '\\node_modules\\|\\.git\\|\\.codex\\|\\.claude\\|\\.vs\\' -and $_.Name -notlike '2026-08-06-document-governance-reorganization*' }
$hits = $files | Select-String -Pattern '项目计划/|State/|tasks/'
if ($hits) { $hits | Select-Object Path,LineNumber,Line; exit 1 }
```

Expected: 命令无输出并以 0 退出。

### Task 6: 清理旧目录、验收与文档提交

**Files:**
- Remove when empty: `项目计划/`
- Remove when empty: `State/`
- Remove when empty: `tasks/`
- Modify: `项目治理/README.md`
- Modify: `项目治理/00-总览与决策/开发进度看板.md`

- [ ] **Step 1: 仅在目录为空时删除旧目录**

先分别列出 `项目计划/`、`State/`、`tasks/` 的所有剩余文件；只有确认无文件后，使用非递归 `Remove-Item -LiteralPath` 删除空目录。若仍有文件，停止并将其加入索引或归档，不执行删除。

- [ ] **Step 2: 写入最终盘点结果**

在治理 README 记录：原平铺计划 20 份、审计输出 6 份、状态 2 份、任务 2 份、历史开发文档 2 份均已归位；写明 `docs/superpowers/` 是保留来源目录。

- [ ] **Step 3: 运行完整文档验收**

Run:

```powershell
git diff --check
Get-ChildItem -LiteralPath '项目治理' -Recurse -File | Measure-Object
git status --short
```

Expected: 无空白错误；治理目录包含全部现行资料和归档资料；变更仅限 Markdown、目录移动与 `AGENTS.md`/`README.md`。

- [ ] **Step 4: 创建文档重组提交**

Run:

```powershell
git add -- AGENTS.md README.md '项目治理' docs
git add -u --
git commit -m "docs: reorganize project governance"
```

Expected: 提交只包含文档治理目录、路径更新与计划归档，不包含 `src/`、`src-tauri/`、`.codex/` 或 `.vs/`。

# PdfToolbox 前端状态模型计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 把工具详情页的输入、校验、处理中、成功、失败和重试状态收敛成统一状态模型，避免 `ToolDetailView.tsx` 继续堆散落的布尔值和局部分支。

**Architecture:** 采用“工具输入状态 + 处理运行状态 + 结果状态”三层模型。页面只渲染状态结果，业务转换由 `useToolRunState` 和 `command-adapters` 负责，后端返回只接受 `ToolRunResponse`。状态机以确定性转移为主，禁止 UI 组件自行猜测命令返回类型。

**Tech Stack:** React 19、TypeScript 5.8、Tauri invoke、ToolContract、CommandContract、ContractMigration、ErrorContract。

---

## 1. 计划目标

前端状态模型要解决四个问题：

- 文件选择后什么时候算“可处理”。
- 处理按钮何时可点、何时禁用。
- 成功和失败结果如何保持一致。
- 重试、重置和切换工具时状态如何恢复。

## 2. 设计前提

本计划必须和以下文档一致：

- `项目治理/03-执行与协作/PdfToolbox-企业级前后端并行开发总计划.md`
- `项目治理/02-后端与契约/ToolContract-工具契约标准.md`
- `项目治理/02-后端与契约/CommandContract-Tauri命令契约标准.md`
- `项目治理/02-后端与契约/ErrorContract-错误模型标准.md`
- `项目治理/02-后端与契约/ContractMigration-契约迁移计划.md`
- `项目治理/01-产品与前端/PdfToolbox-前端需求文档.md`
- `项目治理/01-产品与前端/PdfToolbox-前端组件拆分计划.md`
- `项目治理/01-产品与前端/PdfToolbox-前端UI风格规范.md`

当前现状：

- `src/ToolDetailView.tsx` 仍持有大量局部 state。
- `CMD_MAP`、文件选择、错误处理和结果展示仍分散在页面内。
- 详情页已经确认需要三栏工作台和统一结果消费。
- 第一阶段只要求处理中、失败提示和可重试，不要求取消、日志摘要或真实进度条。

## 3. 状态模型总原则

- 状态必须可预测。
- 状态必须可恢复。
- 状态必须能解释给用户。
- 状态必须能映射到统一结果结构。
- 组件不直接判断后端原始返回类型。

## 4. 状态分层

### 4.1 输入状态

描述用户当前的文件和设置。

必要字段：

- `files`
- `settings`
- `validationErrors`
- `isDirty`
- `inputMode`
- `acceptedTypes`

### 4.2 运行状态

描述后端命令是否正在执行以及当前结果。

必要字段：

- `status`
- `isProcessing`
- `runStartedAt`
- `runFinishedAt`
- `response`
- `error`

### 4.3 结果状态

描述成功输出后用户可做什么。

必要字段：

- `outputMode`
- `outputPath`
- `outputDir`
- `files`
- `text`
- `metadata`

## 5. ToolRunState 定义

统一状态枚举建议如下：

```ts
export type ToolRunState =
  | 'idle'
  | 'selecting'
  | 'validating'
  | 'ready'
  | 'processing'
  | 'success'
  | 'error';
```

含义：

- `idle`：刚进入工具页，尚未形成可处理输入。
- `selecting`：正在选文件、删文件或改设置。
- `validating`：本地正在校验输入与设置。
- `ready`：输入校验通过，可开始处理。
- `processing`：后端命令执行中。
- `success`：处理完成，结果可查看或导出。
- `error`：处理失败，可重试或修正后重新提交。

## 6. 状态事件

### 6.1 文件事件

- `filesSelected`
- `fileRemoved`
- `filesCleared`
- `fileReordered`

### 6.2 设置事件

- `settingChanged`
- `settingsReset`
- `settingValidated`

### 6.3 处理事件

- `runRequested`
- `runStarted`
- `runSucceeded`
- `runFailed`
- `runRetried`
- `runReset`

### 6.4 页面事件

- `toolChanged`
- `backRequested`
- `previewPageChanged`
- `previewScaleChanged`

## 7. 状态转移规则

### 7.1 输入到可处理

```text
idle -> selecting -> validating -> ready
```

条件：

- 文件数量满足 ToolContract。
- 文件类型满足 ToolContract。
- 设置满足 ToolContract。

### 7.2 进入处理中

```text
ready -> processing
```

条件：

- 通过本地校验。
- 当前没有正在进行的命令。
- 处理按钮可用。

### 7.3 成功完成

```text
processing -> success
```

条件：

- adapter 返回 `ToolRunResponse.ok === true`。
- 输出路径、输出目录或文本至少有一种有效结果。

### 7.4 失败完成

```text
processing -> error
```

条件：

- adapter 返回 `ToolRunResponse.ok === false`。
- 错误码和中文提示已映射完成。

### 7.5 重试

```text
error -> ready
success -> ready
```

条件：

- 用户修改了文件或设置。
- 或用户点击“再来一次”后保留输入、清空结果。

### 7.6 切换工具

```text
any -> idle
```

条件：

- 当前工具 ID 改变。
- 旧工具的结果不能污染新工具。

## 8. 核心状态片段

### 8.1 文件片段

```ts
export interface SelectedFile {
  id: string;
  path: string;
  name: string;
  sizeBytes?: number;
  pages?: number;
}
```

### 8.2 运行片段

```ts
export interface ToolRunLifecycle {
  status: ToolRunState;
  isProcessing: boolean;
  canRun: boolean;
  canRetry: boolean;
  startedAt?: number;
  finishedAt?: number;
}
```

### 8.3 结果片段

```ts
export interface ToolRunDisplayResult {
  outputMode: 'single-file' | 'multi-file' | 'folder' | 'text' | 'image' | 'generated-secret' | 'comparison';
  outputPath?: string;
  outputDir?: string;
  files?: Array<{ path: string; name: string; pages?: number; sizeBytes?: number }>;
  text?: string;
  message: string;
}
```

## 9. 组件职责边界

### 9.1 `useToolRunState`

职责：

- 维护工具详情页状态。
- 提供事件分发方法。
- 生成 `canRun`、`canRetry`、`showError` 等派生值。
- 把 adapter 结果写入统一状态。

禁止：

- 不直接渲染 UI。
- 不直接调用页面级 DOM 操作。
- 不把工具配置写死在 hook 里。

### 9.2 `ProcessPanel`

职责：

- 呈现处理按钮。
- 呈现处理中状态。
- 呈现失败和重试。

禁止：

- 不自己决定何时可运行。
- 不直接访问 Tauri。

### 9.3 `ResultPanel`

职责：

- 渲染成功后的文本、文件、目录或图片结果。
- 统一结果操作入口。

禁止：

- 不判断旧后端结构。
- 不自己构造输出目录逻辑。

### 9.4 `StatusMessage`

职责：

- 渲染校验错误、处理错误、空状态和提示。

禁止：

- 不混合承担结果卡片职责。

## 10. 模式差异

### 10.1 单文件工具

适用：

- merge
- compress
- delete
- extract-pages
- watermark
- page-num
- rotate
- reorder
- crop
- resize
- flatten
- fill
- unlock

规则：

- 一个主文件为主。
- 成功后通常返回单文件路径。

### 10.2 多文件工具

适用：

- split
- img-to-pdf
- merge
- overlay

规则：

- 文件列表顺序必须保持。
- 删除文件后需要重新校验 `canRun`。

### 10.3 文本/表单工具

适用：

- pdf-to-text
- qr-generator
- pwd-generator
- invoice-creator
- app-creator

规则：

- 文本结果应保留复制入口。
- 密码类结果不落盘。

### 10.4 特殊分割工具

适用：

- split
- rotate

规则：

- 结果状态必须支持多输出文件与主预览切换。
- 右侧状态不能挤掉主结果卡片。

## 11. 与命令契约的联动

状态模型必须配合以下行为：

- `command-adapters.ts` 负责把输入态转成 invoke 参数。
- `ToolRunResponse` 负责把成功/失败结果带回页面。
- `ErrorContract` 负责把失败结果转成可恢复提示。
- `ContractMigration` 负责兼容旧返回直到后端统一。

页面不得：

- 直接根据字符串猜测命令成功或失败。
- 直接判断某个命令返回的是字符串还是对象。
- 直接用多个局部布尔值推导“是否处理中”。

## 12. 实施任务

### Task 1: 定义状态类型与事件类型

**Files:**

- Create: `src/features/tool-workspace/useToolRunState.ts`
- Modify: `src/types.ts`

- [ ] **Step 1: 定义 `ToolRunState`、`SelectedFile`、`ToolRunLifecycle`、`ToolRunDisplayResult`。**
- [ ] **Step 2: 定义文件事件和运行事件类型。**
- [ ] **Step 3: 让页面状态不再依赖散落布尔值。**

验收：

- 状态枚举可直接被 `ProcessPanel`、`ResultPanel` 和 `StatusMessage` 使用。

### Task 2: 收敛 `ToolDetailView.tsx` 的局部状态

**Files:**

- Modify: `src/ToolDetailView.tsx`
- Modify: `src/features/tool-workspace/useToolRunState.ts`

- [ ] **Step 1: 把文件列表、运行状态、结果状态拆成独立片段。**
- [ ] **Step 2: 把处理成功和失败后的 UI 切换改为派生状态。**
- [ ] **Step 3: 取消页面内直接判断旧返回类型的逻辑。**

验收：

- 详情页只保留编排职责，不再维护所有业务布尔值。

### Task 3: 接入 adapter 结果

**Files:**

- Create: `src/lib/command-adapters.ts`
- Modify: `src/features/tool-workspace/useToolRunState.ts`
- Modify: `src/features/tool-workspace/ResultPanel.tsx`

- [ ] **Step 1: 把 `ToolRunResponse` 写入统一状态。**
- [ ] **Step 2: 把错误映射到 `ToolRunFailure`。**
- [ ] **Step 3: 让结果面板只依赖统一结果结构。**

验收：

- 结果面板能处理单文件、多文件、文本和失败状态。

### Task 4: 处理重试和重置

**Files:**

- Modify: `src/features/tool-workspace/useToolRunState.ts`
- Modify: `src/features/tool-workspace/ProcessPanel.tsx`

- [ ] **Step 1: 定义 retry 只重跑处理，不清空用户输入。**
- [ ] **Step 2: 定义 reset 清空结果但保留当前工具设置。**
- [ ] **Step 3: 定义 switchTool 自动回到 `idle`。**

验收：

- 错误后可立即重试。
- 再来一次不会污染旧结果。

### Task 5: 统一页面验证门禁

**Files:**

- Modify: `src/ToolDetailView.tsx`
- Modify: `项目治理/01-产品与前端/PdfToolbox-前端需求文档.md`
- Modify: `项目治理/05-状态与风险/当前状态.md`

- [ ] **Step 1: 把状态机规则写回前端需求文档。**
- [ ] **Step 2: 更新当前状态文件记录。**
- [ ] **Step 3: 为后续前后端联调保留统一检查点。**

验收：

- 页面状态模型、前端需求文档和状态记录三者一致。

## 13. 验收标准

一个工具详情页的状态模型完成后，必须满足：

- 文件选择后状态可解释。
- 设置变更后状态可重新校验。
- `processing` 时不可重复提交。
- `success` 时只显示统一结果。
- `error` 时有中文提示和重试入口。
- 切换工具不会残留旧结果。
- 结果不依赖旧返回类型猜测。

## 14. 当前不做事项

第一阶段不做：

- 取消处理。
- 真正的上传/下载进度条。
- 处理日志摘要。
- 多任务队列。
- 后台任务恢复。
- 状态持久化到本地数据库。

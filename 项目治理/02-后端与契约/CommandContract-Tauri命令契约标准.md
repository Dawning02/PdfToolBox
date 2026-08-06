# CommandContract Tauri 命令契约标准

> 状态：草案
> 日期：2026-07-19
> 对应阶段：Sprint 1 契约冻结
> 范围：前端 invoke、Tauri command、Rust 参数、返回结构、兼容迁移
> 约束：本标准只定义命令契约，不修改源码

## 1. 契约目标

CommandContract 用于约束前端和 Tauri 后端之间的命令调用。

它必须回答：

- 前端调用哪个命令。
- 前端传什么参数。
- 参数是否符合 camelCase 规则。
- Rust 端接收什么参数。
- 命令返回什么结构。
- 旧返回结构如何兼容。
- 错误如何映射到 ErrorContract。

## 2. 基本原则

- 前端 `invoke` 参数必须使用 camelCase。
- Rust 参数可以使用 snake_case，由 Tauri v2 自动映射。
- 不允许一个命令用多个 `Option` 参数混合表达不同模式。
- 不允许 UI 组件直接拼复杂 invoke 参数，必须通过 command adapter。
- 新命令必须有中文错误消息。
- 新命令必须有明确输出模式。
- 新命令必须写入命令矩阵。

## 3. 命令命名规范

Tauri command 使用 snake_case 动词短语。

推荐：

- `merge_pdfs`
- `compress_pdf`
- `rotate_pages`
- `split_pdf_by_pages`
- `split_pdf_by_ranges`
- `add_watermark`
- `add_page_numbers`

避免：

- `process_pdf`
- `handle_tool`
- `split_pdf` 同时承载多种模式
- `do_action`

规则：

- 命令名必须表达工具动作。
- 多模式工具优先拆分命令。
- 命令名一旦进入 active 工具，不随意改名。

## 4. 参数命名规范

前端 invoke：

```ts
await invoke('split_pdf_by_pages', {
  file: 'input.pdf',
  pagesPerGroup: 2,
});
```

Rust command：

```rust
pub fn split_pdf_by_pages(file: String, pages_per_group: u32) -> Result<CommandResponse, String>
```

规则：

- 前端使用 `pagesPerGroup`。
- Rust 使用 `pages_per_group`。
- 不允许前端传 `pages_per_group`。
- 布尔参数使用 `is`、`should` 或清晰业务名。
- 列表参数统一使用复数，例如 `files`、`rotations`、`bookmarks`。

## 5. 参数模式

```ts
export type CommandArgsMode =
  | 'none'
  | 'single-file'
  | 'multi-file'
  | 'settings-only'
  | 'files-and-settings'
  | 'generated-input';
```

含义：

- `none`：无需输入，例如生成密码。
- `single-file`：只需要一个文件路径。
- `multi-file`：需要多个文件路径。
- `settings-only`：只需要表单设置。
- `files-and-settings`：文件和设置都需要。
- `generated-input`：摄像头、账单、简历等生成型输入。

## 6. CommandContract 类型

```ts
export interface CommandContract {
  toolId: string;
  command: string;
  argsMode: CommandArgsMode;
  frontendArgs: CommandArg[];
  rustArgs: CommandArg[];
  returnMode: CommandReturnMode;
  legacyReturn?: LegacyReturnMode;
  errorCodes: ToolErrorCode[];
  outputPolicy: OutputPolicy;
  riskLevel: 'low' | 'medium' | 'high';
}

export interface CommandArg {
  name: string;
  type: 'string' | 'number' | 'boolean' | 'string[]' | 'object' | 'object[]';
  required: boolean;
  description: string;
  frontendName?: string;
  rustName?: string;
  defaultValue?: unknown;
}
```

## 7. 返回模式

```ts
export type CommandReturnMode =
  | 'tool-run-response'
  | 'single-path'
  | 'split-result'
  | 'text'
  | 'generated-value'
  | 'folder';

export type LegacyReturnMode =
  | 'string-path'
  | 'split-result'
  | 'plain-string'
  | 'custom-object';
```

目标返回：

```ts
export interface CommandResponse {
  ok: boolean;
  toolId: string;
  message: string;
  outputPath?: string;
  outputDir?: string;
  files?: Array<{
    path: string;
    name: string;
    pages?: number;
    sizeBytes?: number;
  }>;
  text?: string;
  metadata?: Record<string, unknown>;
}
```

迁移规则：

- 第一阶段允许后端保留旧返回。
- 前端 adapter 必须把旧返回包装成 `ToolRunResponse`。
- 后续逐步让后端直接返回统一结构。
- 任何旧返回都必须在命令矩阵中标记。
- 用户已确认该兼容策略为正式迁移路线；详细阶段、旧返回映射和联调门禁见 `项目治理/02-后端与契约/ContractMigration-契约迁移计划.md`。

## 8. 输出策略

```ts
export interface OutputPolicy {
  outputMode: 'single-file' | 'multi-file' | 'folder' | 'text' | 'generated-secret';
  tempDirPattern: string;
  fileNamePattern?: string;
  openable: boolean;
  saveAsSupported: boolean;
}
```

默认目录：

```text
%TEMP%/pdftoolbox/{toolId}_{timestamp}/
```

单文件：

```text
{sourceStem}_{toolId}_{timestamp}.pdf
```

多文件：

```text
{sourceStem}_{toolId}_{index}.pdf
```

## 9. 命令准入清单

命令进入 active 工具前必须满足：

- 已在 Tauri builder 注册。
- 前端 command adapter 存在。
- 参数命名通过 camelCase 检查。
- 返回模式已记录。
- 错误码已映射。
- 输出策略已定义。
- 中文错误消息可理解。
- 至少有一个样本验证计划。
- 已写入工具矩阵和命令矩阵。

## 10. 多模式命令规则

多模式工具必须优先拆命令。

推荐：

```text
split_pdf_by_pages(file, pagesPerGroup)
split_pdf_by_ranges(file, ranges)
```

不推荐：

```text
split_pdf(file, pagesPerGroup?, ranges?)
```

例外：

- 如果某模式参数真正可选，并且缺省含义明确，可以保留可选参数。
- 例外必须写入命令矩阵，并说明前端默认值。

## 11. 前端 adapter 规则

adapter 负责：

- 校验文件数量。
- 校验设置值。
- 转换 UI 状态为 invoke 参数。
- 包装旧返回。
- 对已迁移为统一结构的后端返回做轻校验和透传。
- 映射错误到 ErrorContract。

adapter 不负责：

- 渲染 UI。
- 修改组件状态。
- 直接写文件。
- 处理 Rust 内部错误细节。

## 12. Core 命令候选表

| toolId | 目标命令 | 参数模式 | 返回模式 | 风险 |
|--------|----------|----------|----------|------|
| merge | `merge_pdfs` | multi-file | single-path 迁移到 tool-run-response | low |
| split | `split_pdf_by_pages` / `split_pdf_by_ranges` | files-and-settings | split-result 迁移到 tool-run-response | medium |
| compress | `compress_pdf` | files-and-settings | single-path 迁移到 tool-run-response | low |
| rotate | `rotate_pages` / `rotate_pages_per_page` | files-and-settings | single-path 迁移到 tool-run-response | medium |
| delete | `delete_pages` | files-and-settings | single-path 迁移到 tool-run-response | medium |
| extract-pages | `extract_pages` | files-and-settings | single-path 迁移到 tool-run-response | medium |
| pdf-to-text | `pdf_to_text` | single-file | text 或 single-path | low |
| img-to-pdf | `images_to_pdf` | multi-file | single-path 迁移到 tool-run-response | low |
| watermark | `add_watermark` | files-and-settings | single-path 迁移到 tool-run-response | medium |
| page-num | `add_page_numbers` | files-and-settings | single-path 迁移到 tool-run-response | medium |

说明：

- `split` 真实命令必须在现状审计中核实。
- 如果当前后端仍使用 `split_pdf`，需要在 Sprint 1 明确是否拆为两个命令。
- 每个 Core 命令必须在命令矩阵中增加 `legacyReturn`、`adapterWrapper` 和 `migrationStatus` 字段，取值见 `ContractMigration-契约迁移计划.md`。

## 13. 契约冻结流程

1. 完成现状审计。
2. 确认 Core 工具范围。
3. 为 Core 工具填写 CommandContract。
4. 标记旧返回兼容方式。
5. 标记错误码。
6. 用户确认契约冻结。
7. 前后端并行开发以冻结契约为准。

## 14. 契约变更规则

- Core 工具契约冻结后，不能随意改命令名。
- 如必须改参数名，必须同步 ToolContract、CommandContract、adapter 和审计矩阵。
- 返回结构变更必须保留兼容层，直到所有调用迁移完成。
- 错误码新增必须同步 ErrorContract。
- 高风险命令变更必须写入 `项目治理/05-状态与风险/风险与注意事项.md`。

## 15. 暂不做

第一阶段 CommandContract 不处理：

- 在线 API 调用。
- 云处理。
- 账号鉴权。
- 插件市场。
- OCR 引擎接入。
- LibreOffice 打包策略。

# ContractMigration 契约迁移计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在不打断现有 Core 工具主流程的前提下，让前端 adapter 先兼容旧后端返回，并逐步迁移到统一后端返回结构。

**Architecture:** 第一阶段以前端 `command-adapters.ts` 作为兼容层，统一把旧 `String` 路径、旧 `SplitResult`、纯文本和错误字符串包装为 `ToolRunResponse`。第二阶段后端命令逐个改为直接返回统一结构，前端保持同一个消费接口，避免联调时大面积改 UI 组件。

**Tech Stack:** React 19、TypeScript 5.8、Tauri invoke、Rust、serde、lopdf。

---

## 1. 决策结论

用户已确认：

- 前端 adapter 先兼容旧后端返回。
- 后端逐步迁移到统一返回结构。
- 统一后端返回的接口规范必须提前写入计划，防止后续前后端联调出现大改。
- 第一批迁移范围只覆盖已冻结的 10 个 Core 工具。

## 2. 迁移边界

第一阶段允许：

- 后端继续返回 `String` 输出路径。
- 后端继续返回旧 `SplitResult`。
- 后端继续返回纯文本。
- 后端继续使用 `Result<T, String>`。
- 前端 adapter 把旧返回包装为统一 `ToolRunResponse`。

第一阶段不允许：

- UI 组件直接判断旧返回类型。
- UI 组件直接拼 Tauri invoke 参数。
- 为了适配某个工具在 `ToolDetailView.tsx` 里新增返回分支。
- 在未通过审计前一次性大改全部后端命令返回。

最终目标：

- 后端 Core 命令直接返回统一结构。
- 前端所有详情页和结果组件只消费 `ToolRunResponse`。
- 旧返回兼容层只留在 adapter 内，并在每个 Core 工具迁移完成后逐步删除。

## 3. 统一返回接口

### 3.1 TypeScript 目标接口

```ts
export type ToolOutputMode =
  | 'single-file'
  | 'multi-file'
  | 'folder'
  | 'text'
  | 'image'
  | 'generated-secret'
  | 'comparison';

export type ToolErrorCode =
  | 'VALIDATION_ERROR'
  | 'FILE_READ_ERROR'
  | 'FILE_WRITE_ERROR'
  | 'PDF_PARSE_ERROR'
  | 'PDF_PASSWORD_ERROR'
  | 'DEPENDENCY_MISSING'
  | 'PROCESSING_ERROR'
  | 'UNSUPPORTED_FEATURE'
  | 'PERMISSION_DENIED'
  | 'COMMAND_NOT_FOUND'
  | 'OUTPUT_NOT_FOUND'
  | 'CANCELLED';

export interface ToolOutputFile {
  path: string;
  name: string;
  pages?: number;
  sizeBytes?: number;
  mimeType?: string;
}

export interface ToolRunSuccess {
  ok: true;
  toolId: string;
  outputMode: ToolOutputMode;
  message: string;
  outputPath?: string;
  outputDir?: string;
  files?: ToolOutputFile[];
  text?: string;
  metadata?: Record<string, unknown>;
}

export interface ToolRunFailure {
  ok: false;
  toolId: string;
  code: ToolErrorCode;
  message: string;
  recoverable: boolean;
  actionLabel?: string;
  details?: Record<string, unknown>;
}

export type ToolRunResponse = ToolRunSuccess | ToolRunFailure;
```

### 3.2 Rust 目标结构

Rust 命令层最终应返回可序列化结构。字段使用 snake_case，Tauri/serde 输出为 camelCase。

```rust
#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ToolOutputFile {
    pub path: String,
    pub name: String,
    pub pages: Option<u32>,
    pub size_bytes: Option<u64>,
    pub mime_type: Option<String>,
}

#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ToolRunSuccess {
    pub ok: bool,
    pub tool_id: String,
    pub output_mode: String,
    pub message: String,
    pub output_path: Option<String>,
    pub output_dir: Option<String>,
    pub files: Option<Vec<ToolOutputFile>>,
    pub text: Option<String>,
}

#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ToolRunFailure {
    pub ok: bool,
    pub tool_id: String,
    pub code: String,
    pub message: String,
    pub recoverable: bool,
    pub action_label: Option<String>,
}
```

说明：

- Rust 第一阶段可以先不引入完整 enum，避免一次性重构命令层。
- 后续如果需要更强类型，可以再抽 `ToolRunResponse` enum，但必须保持前端 JSON 字段不变。
- `ok` 必须保持布尔值，前端以 `ok === true` / `ok === false` 判定结果。
- 后端不得返回密码、文件内容或完整敏感调试信息。

## 4. 旧返回兼容映射

| 旧返回类型 | 来源 | Adapter 包装方式 | 目标 outputMode |
|-----------|------|------------------|-----------------|
| `String` 输出路径 | 合并、压缩、旋转、删除、提取、水印、页码、图片转 PDF | `{ ok: true, outputPath, message }` | `single-file` |
| `SplitResult` | PDF 拆分 | `{ ok: true, outputDir, files, message }` | `multi-file` |
| `String` 文本内容 | PDF 转文本 | `{ ok: true, text, message }` | `text` |
| `String` 错误 | `Result<T, String>` 的错误分支 | 按 ErrorContract 映射 `ToolRunFailure` | 按错误码 |
| 输出文件不存在 | 后端返回成功但文件缺失 | `{ ok: false, code: 'OUTPUT_NOT_FOUND' }` | 错误 |

## 5. Core 工具迁移顺序

1. `merge`
2. `compress`
3. `delete`
4. `extract-pages`
5. `rotate`
6. `watermark`
7. `page-num`
8. `img-to-pdf`
9. `pdf-to-text`
10. `split`

顺序说明：

- 先迁移单文件输出工具，验证最小兼容路径。
- 再迁移文本输出和多文件输出。
- `split` 最后迁移，因为它涉及多输出目录、文件列表和预览轮播。

## 6. 实施任务

### Task 1: 前端 adapter 兼容层

**Files:**

- Create: `src/lib/command-adapters.ts`
- Create: `src/lib/result-utils.ts`
- Create: `src/lib/errors.ts`
- Modify: `src/ToolDetailView.tsx`

- [ ] Step 1: 定义 `ToolRunResponse`、`ToolRunSuccess`、`ToolRunFailure`、`ToolOutputFile` 类型。
- [ ] Step 2: 实现 `wrapSinglePathResult(toolId, outputPath)`，包装旧路径返回。
- [ ] Step 3: 实现 `wrapSplitResult(toolId, splitResult)`，包装旧拆分返回。
- [ ] Step 4: 实现 `wrapTextResult(toolId, text)`，包装文本返回。
- [ ] Step 5: 实现 `mapCommandError(toolId, error)`，按 ErrorContract 映射错误。
- [ ] Step 6: `ToolDetailView.tsx` 只消费 adapter 返回的 `ToolRunResponse`。
- [ ] Step 7: 运行 `npm run lint`。

验收：

- 旧 Core 工具不需要后端改造即可进入统一结果面板。
- UI 组件不直接判断 `String`、`SplitResult` 或原始错误字符串。

### Task 2: CommandContract 补充旧返回矩阵

**Files:**

- Modify: `项目治理/02-后端与契约/CommandContract-Tauri命令契约标准.md`
- Modify: `项目治理/04-审计与验收/PdfToolbox-现状审计计划.md`

- [ ] Step 1: 在命令矩阵中记录每个 Core 工具当前返回类型。
- [ ] Step 2: 标记每个命令的目标 `ToolRunResponse` 结构。
- [ ] Step 3: 标记前端 adapter 兼容函数名。
- [ ] Step 4: 标记后端迁移状态：`legacy`、`adapter-compatible`、`native-response`。

验收：

- 每个 Core 工具都能看出当前返回、兼容方式和最终目标。

### Task 3: 后端统一返回结构

**Files:**

- Create: `src-tauri/src/output.rs`
- Modify: `src-tauri/src/commands.rs`
- Modify: `src-tauri/src/lib.rs`

- [ ] Step 1: 新建后端输出结构体。
- [ ] Step 2: 增加单文件成功结果构造函数。
- [ ] Step 3: 增加多文件成功结果构造函数。
- [ ] Step 4: 增加文本成功结果构造函数。
- [ ] Step 5: 增加错误结果构造函数。
- [ ] Step 6: 按 Core 工具迁移顺序逐个命令替换返回。
- [ ] Step 7: 每迁移一个命令后运行对应 Rust 测试或最小样本验证。

验收：

- 迁移后的命令直接返回统一 JSON 字段。
- 前端 adapter 对已迁移命令只做透传和轻校验。

### Task 4: 兼容层收敛

**Files:**

- Modify: `src/lib/command-adapters.ts`
- Modify: `src/lib/result-utils.ts`
- Modify: `项目治理/02-后端与契约/ContractMigration-契约迁移计划.md`
- Modify: `项目治理/05-状态与风险/当前状态.md`

- [ ] Step 1: 每完成一个 Core 命令后，把状态从 `legacy` 更新为 `native-response`。
- [ ] Step 2: 删除该命令不再需要的旧返回包装分支。
- [ ] Step 3: 保留通用错误映射，不删除 ErrorContract 映射。
- [ ] Step 4: 更新 `项目治理/05-状态与风险/当前状态.md` 最近结果摘要。

验收：

- 兼容层不会永久膨胀。
- 已迁移命令不再依赖旧返回类型猜测。

## 7. 联调门禁

进入前后端联调前必须满足：

- Core 10 工具命令矩阵已完成。
- 每个 Core 工具都有 adapter 兼容函数。
- 每个 Core 工具都有目标 `ToolRunResponse` 记录。
- 详情页结果面板只消费统一结果结构。
- 失败状态必须有中文提示和重试入口。
- 处理中状态必须禁用重复提交。
- 后端迁移不能破坏旧 adapter 消费接口。

## 8. 当前不做

第一阶段不做：

- 不一次性重写全部 Rust 命令返回。
- 不为 Experimental 工具建立可执行兼容层。
- 不引入远程日志或云端错误上报。
- 不在 State 文档中记录用户真实文件路径或密码。

# ToolContract 工具契约标准

> 状态：草案
> 日期：2026-07-18
> 适用范围：PdfToolbox 前端工具配置、Tauri 命令适配、后端返回结构
> 目标：让前后端通过稳定契约并行开发，避免组件硬编码和命令参数漂移

## 1. 契约目标

ToolContract 用来描述一个工具从入口到结果的完整能力。

它必须回答：

- 这个工具是否稳定可用。
- 这个工具需要什么输入。
- 这个工具允许选择几个文件。
- 这个工具有哪些设置项。
- 这个工具调用哪个 Tauri 命令。
- 这个工具返回什么结果。
- 这个工具如何预览结果。
- 这个工具有哪些风险和限制。

## 2. 设计原则

- 前端组件只读取 ToolContract，不直接猜工具行为。
- Tauri invoke 参数必须由 command adapter 生成。
- 后端命令最终返回结构必须稳定；迁移期允许前端 adapter 兼容旧返回，详见 `ContractMigration-契约迁移计划.md`。
- 工具状态必须真实，不能把未实现功能标成 active。
- 特殊工具可以有专属模块，但仍必须遵守基础契约。
- 契约变更必须同步文档。

## 3. 工具状态

```ts
export type ToolStatus = 'active' | 'pending' | 'paused' | 'experimental';
```

含义：

- `active`：前端入口可用，后端命令可用，主流程通过验证。
- `pending`：计划开发，但不允许用户执行。
- `paused`：暂停开发，不在主列表展示。
- `experimental`：功能可尝试，但存在外部依赖、兼容性或稳定性限制。

规则：

- `active` 工具必须通过企业级验收门槛。
- 第一阶段不交付 `experimental` 可执行入口；实验工具统一按 `pending` 或 `paused` 处理。
- 第二阶段如恢复 `experimental` 状态，必须显示限制说明、依赖说明和失败恢复建议。
- `paused` 工具默认隐藏。
- `pending` 工具可以在计划视图显示，但不能进入处理流程。

## 4. 工具分级

```ts
export type ToolTier = 'core' | 'advanced' | 'experimental';
```

含义：

- `core`：核心高频工具，必须优先稳定。
- `advanced`：复杂工具，允许更高交互复杂度。
- `experimental`：高风险或依赖外部环境的工具。

## 5. 输入模式

```ts
export type ToolInputMode =
  | 'none'
  | 'single-file'
  | 'multi-file'
  | 'text'
  | 'camera'
  | 'generated-form';
```

含义：

- `none`：不需要文件，例如密码生成器。
- `single-file`：需要一个文件。
- `multi-file`：需要多个文件。
- `text`：通过文本或 URL 生成结果。
- `camera`：通过摄像头采集图片。
- `generated-form`：通过结构化表单生成 PDF。

## 6. 文件类型

```ts
export type AcceptedFileType =
  | 'pdf'
  | 'image'
  | 'word'
  | 'presentation'
  | 'spreadsheet'
  | 'ebook'
  | 'markdown'
  | 'text'
  | 'mixed-document';
```

规则：

- 文件类型只描述业务类型。
- 具体扩展名由统一 file filter 映射。
- 不能在组件内散落扩展名数组。

## 7. 输出模式

```ts
export type ToolOutputMode =
  | 'single-file'
  | 'multi-file'
  | 'folder'
  | 'text'
  | 'image'
  | 'generated-secret'
  | 'comparison';
```

含义：

- `single-file`：输出一个文件。
- `multi-file`：输出多个文件。
- `folder`：主要结果是目录。
- `text`：输出文本内容。
- `image`：输出图片文件或图片列表。
- `generated-secret`：输出密码等敏感即时结果。
- `comparison`：输出差异报告或对比结果。

## 8. 预览模式

```ts
export type ToolPreviewMode =
  | 'none'
  | 'pdf'
  | 'pdf-scroll'
  | 'pdf-single'
  | 'image'
  | 'text'
  | 'split-carousel'
  | 'result-summary';
```

规则：

- PDF 相关结果默认使用 `pdf`。
- 拆分结果使用 `split-carousel`。
- 密码生成器使用 `result-summary`。
- 不可预览的结果必须清楚显示输出位置。

## 9. 设置项 schema

```ts
export type SettingControlType =
  | 'text'
  | 'textarea'
  | 'password'
  | 'number'
  | 'slider'
  | 'select'
  | 'segmented'
  | 'switch'
  | 'checkbox'
  | 'page-range'
  | 'color'
  | 'list'
  | 'file';
```

基础设置项：

```ts
export interface ToolSettingBase {
  key: string;
  label: string;
  description?: string;
  control: SettingControlType;
  required?: boolean;
  defaultValue?: unknown;
  visibleWhen?: {
    key: string;
    equals: string | number | boolean;
  };
}
```

数字设置项：

```ts
export interface NumberSetting extends ToolSettingBase {
  control: 'number' | 'slider';
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
}
```

选项设置项：

```ts
export interface OptionSetting extends ToolSettingBase {
  control: 'select' | 'segmented';
  options: Array<{
    label: string;
    value: string | number | boolean;
    description?: string;
  }>;
}
```

列表设置项：

```ts
export interface ListSetting extends ToolSettingBase {
  control: 'list';
  itemLabel: string;
  minItems?: number;
  maxItems?: number;
  fields: ToolSetting[];
}
```

联合类型：

```ts
export type ToolSetting =
  | ToolSettingBase
  | NumberSetting
  | OptionSetting
  | ListSetting;
```

## 10. 命令契约

```ts
export interface CommandContract {
  command: string;
  adapter: string;
  argsMode: 'none' | 'single-file' | 'multi-file' | 'settings-only' | 'files-and-settings';
  requiresOutputPath?: boolean;
  supportsBatch?: boolean;
}
```

规则：

- `command` 必须是 Tauri 注册命令名。
- `adapter` 必须是前端命令适配器函数名。
- 前端 invoke 参数必须使用 camelCase。
- Rust 参数可以使用 snake_case，由 Tauri 自动映射。
- 不允许组件直接手写复杂 invoke 参数。

## 11. 结果契约

```ts
export interface ToolOutputFile {
  path: string;
  name: string;
  pages?: number;
  sizeBytes?: number;
  mimeType?: string;
}

export interface ToolRunResult {
  ok: true;
  toolId: string;
  outputMode: ToolOutputMode;
  outputPath?: string;
  outputDir?: string;
  files?: ToolOutputFile[];
  text?: string;
  message: string;
  metadata?: Record<string, unknown>;
}
```

错误结果：

```ts
export type ToolErrorCode =
  | 'VALIDATION_ERROR'
  | 'FILE_READ_ERROR'
  | 'FILE_WRITE_ERROR'
  | 'PDF_PARSE_ERROR'
  | 'PDF_PASSWORD_ERROR'
  | 'DEPENDENCY_MISSING'
  | 'PROCESSING_ERROR'
  | 'UNSUPPORTED_FEATURE'
  | 'PERMISSION_DENIED';

export interface ToolRunError {
  ok: false;
  toolId: string;
  code: ToolErrorCode;
  message: string;
  recoverable: boolean;
  details?: Record<string, unknown>;
}
```

统一返回：

```ts
export type ToolRunResponse = ToolRunResult | ToolRunError;
```

## 12. 完整 ToolContract

```ts
export interface ToolContract {
  id: string;
  name: string;
  description: string;
  category: string;
  icon: string;
  status: ToolStatus;
  tier: ToolTier;
  inputMode: ToolInputMode;
  acceptedTypes: AcceptedFileType[];
  minFiles?: number;
  maxFiles?: number;
  settings: ToolSetting[];
  command?: CommandContract;
  outputMode: ToolOutputMode;
  previewMode: ToolPreviewMode;
  riskLevel: 'low' | 'medium' | 'high';
  limitations?: string[];
  validationNotes?: string[];
}
```

## 13. Core 工具契约示例

### 13.1 PDF 合并

```ts
export const mergeContract: ToolContract = {
  id: 'merge',
  name: 'PDF合并',
  description: '将多个 PDF 文件合并为一个文档',
  category: 'BASICS',
  icon: 'Merge',
  status: 'active',
  tier: 'core',
  inputMode: 'multi-file',
  acceptedTypes: ['pdf'],
  minFiles: 2,
  settings: [],
  command: {
    command: 'merge_pdfs',
    adapter: 'buildMergeArgs',
    argsMode: 'multi-file',
  },
  outputMode: 'single-file',
  previewMode: 'pdf',
  riskLevel: 'low',
};
```

### 13.2 PDF 拆分

```ts
export const splitContract: ToolContract = {
  id: 'split',
  name: 'PDF拆分',
  description: '将一个 PDF 拆分为多个独立文件',
  category: 'BASICS',
  icon: 'Scissors',
  status: 'active',
  tier: 'core',
  inputMode: 'single-file',
  acceptedTypes: ['pdf'],
  minFiles: 1,
  maxFiles: 1,
  settings: [
    {
      key: 'splitMode',
      label: '拆分模式',
      control: 'segmented',
      required: true,
      defaultValue: 'pages',
      options: [
        { label: '按页数', value: 'pages' },
        { label: '指定范围', value: 'ranges' },
      ],
    },
    {
      key: 'pagesPerGroup',
      label: '每组页数',
      control: 'number',
      required: true,
      defaultValue: 1,
      min: 1,
      step: 1,
      visibleWhen: { key: 'splitMode', equals: 'pages' },
    },
    {
      key: 'ranges',
      label: '页码范围',
      control: 'page-range',
      required: true,
      defaultValue: '1',
      visibleWhen: { key: 'splitMode', equals: 'ranges' },
    },
  ],
  command: {
    command: 'split_pdf',
    adapter: 'buildSplitArgs',
    argsMode: 'files-and-settings',
  },
  outputMode: 'multi-file',
  previewMode: 'split-carousel',
  riskLevel: 'medium',
  validationNotes: ['页码范围必须在 PDF 总页数内'],
};
```

### 13.3 PDF 压缩

```ts
export const compressContract: ToolContract = {
  id: 'compress',
  name: 'PDF压缩',
  description: '减小 PDF 文件体积',
  category: 'BASICS',
  icon: 'Shrink',
  status: 'active',
  tier: 'core',
  inputMode: 'single-file',
  acceptedTypes: ['pdf'],
  minFiles: 1,
  maxFiles: 1,
  settings: [
    {
      key: 'level',
      label: '压缩等级',
      control: 'segmented',
      required: true,
      defaultValue: 2,
      options: [
        { label: '轻度', value: 1 },
        { label: '推荐', value: 2 },
        { label: '强力', value: 3 },
      ],
    },
  ],
  command: {
    command: 'compress_pdf',
    adapter: 'buildCompressArgs',
    argsMode: 'files-and-settings',
  },
  outputMode: 'single-file',
  previewMode: 'pdf',
  riskLevel: 'low',
};
```

## 14. 命令适配器标准

命令适配器只做三件事：

- 校验文件数量。
- 校验设置项。
- 生成 Tauri invoke 参数。

示例：

```ts
export function buildMergeArgs(files: string[]) {
  if (files.length < 2) {
    throw new Error('请至少选择 2 个 PDF 文件');
  }
  return { files };
}

export function buildCompressArgs(files: string[], settings: Record<string, unknown>) {
  if (files.length !== 1) {
    throw new Error('请选择 1 个 PDF 文件');
  }
  return {
    file: files[0],
    level: Number(settings.level ?? 2),
  };
}
```

## 15. 前端运行状态

```ts
export type ToolRunState =
  | 'idle'
  | 'selecting'
  | 'ready'
  | 'processing'
  | 'success'
  | 'error';
```

状态含义：

- `idle`：刚进入工具，没有输入。
- `selecting`：正在选择或管理输入。
- `ready`：输入和设置校验通过。
- `processing`：后端处理中。
- `success`：处理完成。
- `error`：处理失败，可恢复或不可恢复。

规则：

- `processing` 时禁用处理按钮。
- `success` 时显示结果操作。
- `error` 时保留用户输入，允许修改后重试。
- 切换工具时重置状态。

## 16. 后端返回映射

后端 Rust 可以先返回现有结构，但前端适配层必须最终转换成 `ToolRunResponse`。

用户已确认迁移策略：

- 前端 adapter 第一阶段必须兼容旧后端返回。
- 后端逐步迁移到统一 `ToolRunResponse`。
- UI 组件不得直接感知旧返回类型。
- 统一后端返回接口规范以 `ContractMigration-契约迁移计划.md` 为准。

迁移阶段允许：

- 后端返回 `String` 路径。
- 后端返回旧 `SplitResult`。
- 前端 adapter 负责包装。

最终目标：

- 后端直接返回统一结构。
- 前端无需针对每个命令猜返回类型。

## 17. 契约变更规则

契约变更必须遵守：

- 不破坏 Core 工具已有调用。
- 如果参数改名，必须同步前端 adapter 和文档。
- 如果 outputMode 改变，必须同步 ResultPanel。
- 如果工具从 active 降级，需要在工具矩阵记录原因。
- 如果工具从 experimental 升级 active，必须补验证记录。

## 18. 契约验收清单

一个工具契约完成，必须满足：

- `id` 与配置文件一致。
- `status` 真实。
- `tier` 明确。
- `inputMode` 明确。
- `acceptedTypes` 明确。
- 文件数量限制明确。
- 设置项 schema 完整。
- command 存在或明确为空。
- outputMode 明确。
- previewMode 明确。
- riskLevel 明确。
- limitations 不含含糊表述。
- 至少能写出一个正常调用示例。

## 19. 第一批契约落地范围

用户已确认第一批契约只覆盖并冻结以下 Core 工具：

- merge
- split
- compress
- rotate
- delete
- extract-pages
- pdf-to-text
- img-to-pdf
- watermark
- page-num

原因：

- 高频。
- 用户路径清晰。
- 可以覆盖单文件、多文件、多输出、设置项、PDF 预览等基础模式。

## 20. 暂缓事项

本契约草案暂不处理：

- OCR 引擎选择。
- HEIC 系统依赖。
- LibreOffice 打包策略。
- 自动清理历史输出。
- 多窗口任务队列。
- 插件化工具市场。
- Experimental 工具的可执行入口。

这些能力需要在企业级主干稳定后单独设计。

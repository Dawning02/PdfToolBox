# PdfToolbox 前端企业级架构拆分计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 将 16 万字符级工具详情页和首页代码拆成可维护、可复用、契约驱动的企业级前端模块。

**Architecture:** 前端按 `app`、`features`、`components`、`lib`、`styles` 五层拆分。组件只负责展示和交互，工具行为由 ToolContract、状态模型和 command adapter 驱动，避免在页面组件中继续堆业务分支。

**Tech Stack:** React 19、TypeScript 5.8、Vite 6、Tailwind CSS v4、motion、lucide-react、Tauri invoke。

---

## 1. 当前结论

目前总计划中已经有前端架构方向，但还没有达到企业执行级。

已具备：

- `app/features/components/lib/styles` 分层方向。
- 首页工具中心方向。
- 普通工具三栏工作台方向。
- 特殊工具专属布局方向。
- 相似 UI 必须抽象复用的规则。
- 用户已确认前端第一轮真实拆分优先从 `ToolDetailView.tsx` 详情页开始，首页 catalog 延后。

本计划补齐：

- 每层目录职责。
- 每个核心组件的文件路径。
- 每个组件的职责、props API、依赖和禁止事项。
- 从旧 `App.tsx`、`ToolDetailView.tsx` 迁移到新架构的顺序。
- 首页、详情页、特殊工具、PDF 预览、状态模型的拆分边界。
- 企业级验收门禁。

## 2. 拆分原则

- 先保留现有功能，再逐步抽离组件。
- 先抽基础 UI，再抽业务模块。
- 先建立 wrapper 兼容旧逻辑，再替换内部实现。
- 页面组件不得直接写 Tauri invoke 参数。
- 工具行为必须由 ToolContract 和 command adapter 驱动。
- 相同或高度相似 UI 不得复制，必须复用基础组件。
- 特殊工具只允许特殊在业务流程，不允许重复按钮、面板、文件条目和结果操作。
- 每次拆分只做一个清晰边界，避免一次性大搬迁。
- 每个迁移步骤后都必须能运行并回归旧功能入口。

## 3. 目标目录结构

```text
src/
├── app/
│   ├── AppShell.tsx
│   ├── AppHeader.tsx
│   ├── AppNavigation.tsx
│   └── routes.ts
├── features/
│   ├── catalog/
│   │   ├── ToolCatalog.tsx
│   │   ├── ToolSearchBar.tsx
│   │   ├── CoreToolSection.tsx
│   │   ├── ToolCategoryNav.tsx
│   │   ├── ToolCategorySection.tsx
│   │   ├── ToolCard.tsx
│   │   └── useToolSearch.ts
│   ├── tool-workspace/
│   │   ├── ToolWorkspace.tsx
│   │   ├── ToolWorkspaceLayout.tsx
│   │   ├── ToolHeader.tsx
│   │   ├── FilePickerPanel.tsx
│   │   ├── SelectedFileList.tsx
│   │   ├── SettingsRenderer.tsx
│   │   ├── ProcessPanel.tsx
│   │   ├── ResultPanel.tsx
│   │   ├── PrivacyNotePanel.tsx
│   │   ├── ToolFaqPanel.tsx
│   │   └── useToolRunState.ts
│   ├── tool-modules/
│   │   ├── SplitToolPanel.tsx
│   │   ├── RotateToolPanel.tsx
│   │   ├── CameraToPdfPanel.tsx
│   │   ├── InvoiceCreatorPanel.tsx
│   │   ├── ApplicationCreatorPanel.tsx
│   │   ├── QrGeneratorPanel.tsx
│   │   └── PasswordGeneratorPanel.tsx
│   └── pdf-preview/
│       ├── PdfPreviewPanel.tsx
│       ├── PdfPreviewToolbar.tsx
│       └── PdfPreviewCanvas.tsx
├── components/
│   ├── ui/
│   │   ├── Button.tsx
│   │   ├── IconButton.tsx
│   │   ├── TextInput.tsx
│   │   ├── NumberInput.tsx
│   │   ├── SelectField.tsx
│   │   ├── SegmentedControl.tsx
│   │   ├── SliderField.tsx
│   │   ├── CheckboxField.tsx
│   │   └── Badge.tsx
│   ├── layout/
│   │   ├── Panel.tsx
│   │   ├── Toolbar.tsx
│   │   ├── EmptyState.tsx
│   │   └── SectionHeader.tsx
│   └── feedback/
│       ├── StatusMessage.tsx
│       ├── ProgressBlock.tsx
│       ├── InlineAlert.tsx
│       └── ResultActions.tsx
├── lib/
│   ├── tool-contracts.ts
│   ├── command-adapters.ts
│   ├── tool-status.ts
│   ├── file-utils.ts
│   ├── result-utils.ts
│   └── errors.ts
└── styles/
    └── tokens.css
```

## 4. 分层职责

### 4.1 app 层

职责：

- 管理应用外壳。
- 管理当前页面或当前工具选择。
- 提供顶部导航、搜索入口、返回入口。
- 连接首页和详情页。

禁止：

- 不写具体工具处理逻辑。
- 不直接调用 Tauri command。
- 不写工具专属表单。

### 4.2 features 层

职责：

- 承载业务场景。
- `catalog` 管首页工具发现。
- `tool-workspace` 管普通工具处理流程。
- `tool-modules` 管特殊工具差异流程。
- `pdf-preview` 管 PDF 预览体验。

禁止：

- 不重复基础 UI。
- 不绕过 ToolContract 硬编码工具能力。
- 不把多个特殊工具塞进一个巨型组件。

### 4.3 components 层

职责：

- 提供可复用 UI 基础件。
- 封装按钮、输入、面板、状态、结果操作。
- 只接受 props，不知道具体工具 id。

禁止：

- 不读取 `toolbox-config.json`。
- 不调用 Tauri command。
- 不包含工具业务判断。

### 4.4 lib 层

职责：

- 定义工具契约类型。
- 定义命令适配器。
- 定义状态和结果工具函数。
- 定义错误映射。

禁止：

- 不渲染 UI。
- 不依赖 React 组件。
- 不写样式。

### 4.5 styles 层

职责：

- 管理设计 token。
- 对齐 `PdfToolbox-前端UI风格规范.md`。
- 提供颜色、字号、圆角、阴影、间距变量。

禁止：

- 不把业务状态写进 CSS。
- 不随意新增未登记颜色。

## 5. 基础 UI 组件计划

### 5.1 `components/ui/Button.tsx`

职责：

- 统一主按钮、次按钮、危险按钮、幽灵按钮。
- 支持图标、loading、disabled、fullWidth。
- 保证文字不换行。

建议 props：

```ts
type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost';
type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: React.ReactNode;
  trailingIcon?: React.ReactNode;
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  children: React.ReactNode;
  onClick?: () => void;
  type?: 'button' | 'submit' | 'reset';
}
```

复用场景：

- 文件选择。
- 开始处理。
- 打开文件。
- 再来一次。
- 删除确认。

禁止：

- 不在业务组件里重新写相同按钮样式。
- 不用文字按钮替代已有图标按钮场景。

### 5.2 `components/ui/IconButton.tsx`

职责：

- 统一删除、返回、打开目录、复制、预览控制等图标按钮。
- 必须支持 `ariaLabel` 和 tooltip 文案。

建议 props：

```ts
interface IconButtonProps {
  icon: React.ReactNode;
  ariaLabel: string;
  tooltip?: string;
  variant?: 'default' | 'primary' | 'danger' | 'ghost';
  size?: 'sm' | 'md';
  disabled?: boolean;
  onClick?: () => void;
}
```

复用场景：

- 文件条目删除。
- 返回首页。
- PDF 预览缩放。
- 复制生成结果。

禁止：

- 图标按钮不得没有可访问名称。
- 不手写重复的圆角方形按钮。

### 5.3 `components/layout/Panel.tsx`

职责：

- 统一卡片、设置面板、结果面板、隐私说明面板。
- 支持标题、说明、尾部操作、状态强调。

建议 props：

```ts
interface PanelProps {
  title?: string;
  description?: string;
  icon?: React.ReactNode;
  tone?: 'default' | 'brand' | 'success' | 'warning' | 'danger';
  glass?: boolean;
  footer?: React.ReactNode;
  children: React.ReactNode;
}
```

复用场景：

- 文件选择面板。
- 参数设置面板。
- 结果面板。
- 常见问题面板。

禁止：

- 不把页面区块全部包成浮动卡片。
- 不在卡片里再套装饰卡片。

### 5.4 `components/feedback/StatusMessage.tsx`

职责：

- 统一空状态、错误、成功、警告、处理中说明。
- 接收恢复操作。

建议 props：

```ts
interface StatusMessageProps {
  tone: 'empty' | 'info' | 'success' | 'warning' | 'error' | 'processing';
  title: string;
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
}
```

复用场景：

- 未选文件。
- pending/paused 工具提示。
- 处理失败。
- 处理完成。

禁止：

- 不在各工具里重复写错误提示布局。

### 5.5 `components/feedback/ResultActions.tsx`

职责：

- 统一打开文件、打开文件夹、另存为、复制、再来一次。
- 根据 `ToolRunResult` 渲染可用操作。

建议 props：

```ts
interface ResultActionsProps {
  result: ToolRunResult;
  onOpenFile?: (path: string) => void;
  onOpenFolder?: (path: string) => void;
  onSaveAs?: (path: string) => void;
  onCopyText?: (text: string) => void;
  onReset?: () => void;
}
```

复用场景：

- 普通工具结果。
- 拆分多文件结果。
- 文本提取结果。
- 二维码/密码生成结果。

禁止：

- 不在每个工具里复制“打开文件/打开文件夹”按钮组。

## 6. 表单组件计划

### 6.1 `components/ui/TextInput.tsx`

职责：

- 统一普通文本、密码、页码范围、水印文本输入。
- 支持 label、helpText、error、placeholder。

建议 props：

```ts
interface TextInputProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  helpText?: string;
  error?: string;
  type?: 'text' | 'password';
  disabled?: boolean;
}
```

### 6.2 `components/ui/NumberInput.tsx`

职责：

- 统一页数、起始页码、尺寸数字输入。
- 支持 min、max、step、单位。

建议 props：

```ts
interface NumberInputProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  helpText?: string;
  error?: string;
  disabled?: boolean;
}
```

### 6.3 `components/ui/SegmentedControl.tsx`

职责：

- 统一拆分模式、旋转模式、加密算法、输出类型选择。

建议 props：

```ts
interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  icon?: React.ReactNode;
  disabled?: boolean;
}

interface SegmentedControlProps<T extends string> {
  label?: string;
  value: T;
  options: SegmentedOption<T>[];
  onChange: (value: T) => void;
  disabled?: boolean;
}
```

禁止：

- 不为每个工具单独写一套 tab/按钮切换。

## 7. catalog 首页模块计划

### 7.1 `features/catalog/ToolCatalog.tsx`

职责：

- 首页主容器。
- 接收工具和分类数据。
- 组合搜索、Core 快捷区、分类导航和分类网格。

建议 props：

```ts
interface ToolCatalogProps {
  tools: ToolDefinition[];
  categories: ToolCategory[];
  coreToolIds: string[];
  onSelectTool: (toolId: string) => void;
}
```

禁止：

- 不直接写工具详情逻辑。
- 不直接处理 Tauri command。

### 7.2 `features/catalog/ToolCard.tsx`

职责：

- 统一工具卡片。
- 展示图标、名称、说明、状态、分类。
- 对 pending/paused 做禁用或规划中提示。

建议 props：

```ts
interface ToolCardProps {
  tool: ToolDefinition;
  compact?: boolean;
  featured?: boolean;
  onSelect: (toolId: string) => void;
}
```

复用场景：

- Core 快捷区。
- 分类工具网格。
- 搜索结果。

禁止：

- 不为 Core 工具另写一套重复卡片。

### 7.3 `features/catalog/useToolSearch.ts`

职责：

- 根据名称、描述、分类、别名过滤工具。
- 过滤 pending/paused 的展示策略由参数控制。

建议 API：

```ts
interface UseToolSearchOptions {
  tools: ToolDefinition[];
  query: string;
  includePlanned?: boolean;
}

function useToolSearch(options: UseToolSearchOptions): {
  results: ToolDefinition[];
  groupedResults: Record<string, ToolDefinition[]>;
  isEmpty: boolean;
}
```

## 8. tool-workspace 普通工具工作台计划

### 8.1 `features/tool-workspace/ToolWorkspace.tsx`

职责：

- 普通工具详情页主容器。
- 根据 ToolContract 组合文件选择、设置、预览、处理、结果。
- 对特殊工具分流到 `tool-modules`。

建议 props：

```ts
interface ToolWorkspaceProps {
  tool: ToolDefinition;
  onBack: () => void;
}
```

禁止：

- 不直接写每个工具的 invoke 参数。
- 不塞入拆分、旋转、摄像头等复杂专属 UI。

### 8.2 `features/tool-workspace/ToolWorkspaceLayout.tsx`

职责：

- 统一普通工具三栏布局。
- 处理桌面和窄屏响应式。

建议 props：

```ts
interface ToolWorkspaceLayoutProps {
  left: React.ReactNode;
  center: React.ReactNode;
  right: React.ReactNode;
}
```

布局标准：

- 桌面左栏 `360px` 到 `420px`。
- 中栏弹性占满。
- 右栏 `280px` 到 `320px`。
- 窄屏改为纵向流程。

右栏第一阶段规则：

- 必须保留 `PrivacyNotePanel` 并展示“隐私优先”。
- 必须预留 `ToolFaqPanel` 的组件位置和布局扩展位。
- 第一阶段不显示常见问题内容。
- 后续启用常见问题时，不应导致三栏工作台大幅重排。

### 8.2.1 `features/tool-workspace/PrivacyNotePanel.tsx`

职责：

- 展示本地离线处理、文件不上传、敏感信息不记录等“隐私优先”说明。
- 作为详情页右栏第一阶段常驻模块。

禁止：

- 不展示云处理、账号同步或在线上传能力暗示。
- 不读取用户文件内容、路径或密码。

### 8.2.2 `features/tool-workspace/ToolFaqPanel.tsx`

职责：

- 作为常见问题的预留组件和布局扩展点。
- 后续可按工具展示 FAQ、限制说明或恢复建议。

第一阶段规则：

- 不显示常见问题内容。
- 不占用会压缩核心处理状态的显著空间。
- 可保留空组件、懒加载入口或父级布局 slot，但不能出现空标题或空白卡片干扰用户。

### 8.3 `features/tool-workspace/FilePickerPanel.tsx`

职责：

- 统一文件选择、拖放、清空、删除。
- 根据 ToolContract 校验单文件、多文件、文件类型。

建议 props：

```ts
interface FilePickerPanelProps {
  inputMode: ToolInputMode;
  acceptedTypes: string[];
  multiple: boolean;
  files: SelectedFile[];
  disabled?: boolean;
  onAddFiles: (files: SelectedFile[]) => void;
  onRemoveFile: (fileId: string) => void;
  onClear: () => void;
}
```

禁止：

- 不把文件选择逻辑复制到特殊工具里；特殊工具需要文件选择时仍复用此组件或其子组件。

### 8.4 `features/tool-workspace/SettingsRenderer.tsx`

职责：

- 根据 `settingsSchema` 渲染表单。
- 把 schema 转成基础 UI 控件。

建议 props：

```ts
interface SettingsRendererProps {
  schema: ToolSettingsSchema;
  value: Record<string, unknown>;
  errors?: Record<string, string>;
  disabled?: boolean;
  onChange: (nextValue: Record<string, unknown>) => void;
}
```

支持控件：

- text。
- password。
- number。
- select。
- segmented。
- checkbox。
- slider。

禁止：

- 不在每个工具 JSX 中重复写相同设置项。
- 不在 schema renderer 中写特殊工具复杂业务流程。

### 8.5 `features/tool-workspace/ProcessPanel.tsx`

职责：

- 统一开始处理、处理中、失败重试、重置。
- 防止重复提交。
- 第一阶段只实现明确处理中、失败提示和可重试；暂不实现取消、处理日志摘要和真实进度条。

建议 props：

```ts
interface ProcessPanelProps {
  state: ToolRunState;
  canRun: boolean;
  primaryLabel: string;
  onRun: () => void;
  onRetry?: () => void;
  onReset?: () => void;
}
```

第一阶段规则：

- `processing` 时必须禁用主按钮。
- `error` 时必须显示失败提示和重试入口。
- 不展示取消按钮。
- 不展示处理日志摘要。
- 不展示百分比进度条。

### 8.6 `features/tool-workspace/ResultPanel.tsx`

职责：

- 统一展示单文件、多文件、文件夹、文本、图片列表、生成值结果。
- 复用 `ResultActions`。

建议 props：

```ts
interface ResultPanelProps {
  result?: ToolRunResult;
  state: ToolRunState;
  onReset: () => void;
}
```

## 9. tool-modules 特殊工具计划

### 9.1 特殊工具拆分原则

- 特殊模块只处理特殊交互。
- 文件选择、按钮、状态、结果操作仍复用基础组件。
- 每个特殊工具一个入口组件。
- 如果特殊工具内部超过 300 到 500 行，应继续拆子组件。

### 9.2 `SplitToolPanel.tsx`

职责：

- 处理按页分割和指定范围分割。
- 展示多输出结果和主预览切换。

复用：

- `FilePickerPanel`。
- `SegmentedControl`。
- `NumberInput`。
- `TextInput`。
- `ResultPanel`。
- `PdfPreviewPanel`。

禁止：

- 不在组件中直接写两套结果卡片。
- 不重复文件轮播基础样式。

### 9.3 `RotateToolPanel.tsx`

职责：

- 处理统一旋转和按页旋转。
- 管理页码选择和角度设置。

复用：

- `FilePickerPanel`。
- `SegmentedControl`。
- `IconButton`。
- `PdfPreviewPanel`。
- `ProcessPanel`。
- `ResultPanel`。

### 9.4 `CameraToPdfPanel.tsx`

职责：

- 处理摄像头预览、拍照列表、生成 PDF。
- 第一阶段如未确认摄像头权限和验证方式，应保持 pending/paused。

复用：

- `Button`。
- `IconButton`。
- `Panel`。
- `FileItem` 或图片条目基础件。
- `ResultPanel`。

### 9.5 `InvoiceCreatorPanel.tsx` 与 `ApplicationCreatorPanel.tsx`

职责：

- 处理结构化表单。
- 输出生成结果。

复用：

- `TextInput`。
- `NumberInput`。
- `SelectField`。
- `Panel`。
- `ResultPanel`。

规则：

- 表单字段配置应抽到模块内常量，不把几十个输入框硬写在页面根组件。

### 9.6 `QrGeneratorPanel.tsx` 与 `PasswordGeneratorPanel.tsx`

职责：

- 处理即时生成型结果。
- 结果可能是图片、文本或复制值。

复用：

- `TextInput`。
- `NumberInput`。
- `SliderField`。
- `CheckboxField`。
- `ResultActions`。
- `StatusMessage`。

安全规则：

- 密码结果不写日志。
- 不写入 State 文档。
- 不自动保存到磁盘。

## 10. pdf-preview 计划

### 10.1 `PdfPreviewPanel.tsx`

职责：

- 统一 PDF 预览容器。
- 支持空状态、加载、错误、页码、缩放。

建议 props：

```ts
interface PdfPreviewPanelProps {
  filePath?: string;
  title?: string;
  page?: number;
  scale?: number;
  disabled?: boolean;
  onPageChange?: (page: number) => void;
  onScaleChange?: (scale: number) => void;
}
```

### 10.2 `PdfPreviewToolbar.tsx`

职责：

- 统一页码、缩放、上一页、下一页。
- 使用图标按钮和数字展示。

禁止：

- 不在每个工具预览里重复写缩放按钮。

## 11. lib 契约与适配计划

### 11.1 `lib/tool-contracts.ts`

职责：

- 从 `ToolContract-工具契约标准.md` 固化 TypeScript 类型。
- 扩展旧 `types.ts` 中的工具定义。

核心类型：

```ts
type ToolStatus = 'active' | 'pending' | 'paused';
type ToolTier = 'core' | 'advanced' | 'experimental';
type ToolInputMode = 'none' | 'single-file' | 'multi-file' | 'folder' | 'text' | 'camera';
type ToolOutputMode = 'single-file' | 'multi-file' | 'folder' | 'text' | 'image-list' | 'generated-value';
type ToolPreviewMode = 'none' | 'pdf' | 'image' | 'text';

interface ToolDefinition {
  id: string;
  name: string;
  description: string;
  category: string;
  status: ToolStatus;
  tier: ToolTier;
  inputMode: ToolInputMode;
  acceptedTypes: string[];
  multiple: boolean;
  settingsSchema?: ToolSettingsSchema;
  command?: ToolCommandDefinition;
  outputMode: ToolOutputMode;
  previewMode: ToolPreviewMode;
}
```

### 11.2 `lib/command-adapters.ts`

职责：

- 把 UI 状态转换为 Tauri invoke 参数。
- 兼容旧后端返回。
- 未来逐步迁移到统一 `ToolRunResult`。
- 迁移规范以 `项目治理/02-后端与契约/ContractMigration-契约迁移计划.md` 为准。

禁止：

- 组件里不得散落 `invoke('command_name', params)`。
- 组件里不得写 camelCase/snake_case 转换。

### 11.3 `lib/tool-status.ts`

职责：

- 统一判断工具是否可点击、是否规划中、是否需要提示。

建议 API：

```ts
function isRunnableTool(tool: ToolDefinition): boolean;
function getToolStatusLabel(tool: ToolDefinition): string;
function getToolStatusTone(tool: ToolDefinition): 'default' | 'success' | 'warning' | 'muted';
```

## 12. 迁移顺序

执行入口决策：

- 第一轮真实拆分优先收敛 `ToolDetailView.tsx` 的详情页复杂度。
- 允许先建立详情页所需的基础 UI 和样式 token，但不优先拆首页。
- 首页 catalog 拆分保持在详情页主链路收敛之后执行。

### Task 1: 建立设计 token 文件

**Files:**

- Create: `src/styles/tokens.css`
- Modify: `src/index.css`

- [ ] Step 1: 从 `PdfToolbox-前端UI风格规范.md` 提取颜色、字号、圆角、阴影 token。
- [ ] Step 2: 在 `index.css` 引入 token。
- [ ] Step 3: 不替换业务组件，只确保 token 可用。
- [ ] Step 4: 运行 `npm run lint`。

验收：

- 旧页面视觉不应明显变化。
- 没有新增随手 hex 颜色。

### Task 2: 抽基础按钮和面板

**Files:**

- Create: `src/components/ui/Button.tsx`
- Create: `src/components/ui/IconButton.tsx`
- Create: `src/components/layout/Panel.tsx`
- Modify: `src/ToolDetailView.tsx`

- [ ] Step 1: 新建 Button、IconButton、Panel。
- [ ] Step 2: 只替换 `ToolDetailView.tsx` 中最明显重复的主按钮、图标按钮和面板。
- [ ] Step 3: 保持现有功能和状态不变。
- [ ] Step 4: 运行 `npm run lint`。

验收：

- 按钮状态与原逻辑一致。
- 删除、返回、处理按钮不丢失行为。

### Task 3: 抽文件选择组件

**Files:**

- Create: `src/features/tool-workspace/FilePickerPanel.tsx`
- Create: `src/features/tool-workspace/SelectedFileList.tsx`
- Modify: `src/ToolDetailView.tsx`

- [ ] Step 1: 把文件选择区域抽成 `FilePickerPanel`。
- [ ] Step 2: 把文件列表抽成 `SelectedFileList`。
- [ ] Step 3: 保留旧状态变量，由父组件传入 props。
- [ ] Step 4: 运行 `npm run lint`。

验收：

- 单文件、多文件选择都可用。
- 删除单个文件、清空文件可用。
- 长文件名截断正确。

### Task 4: 抽设置渲染器

**Files:**

- Create: `src/features/tool-workspace/SettingsRenderer.tsx`
- Create: `src/components/ui/TextInput.tsx`
- Create: `src/components/ui/NumberInput.tsx`
- Create: `src/components/ui/SegmentedControl.tsx`
- Create: `src/components/ui/SelectField.tsx`
- Modify: `src/ToolDetailView.tsx`

- [ ] Step 1: 抽第一批普通设置控件。
- [ ] Step 2: 先覆盖压缩、页码、水印、密码这类通用设置。
- [ ] Step 3: 特殊工具复杂表单暂时保留，但不得新增重复 UI。
- [ ] Step 4: 运行 `npm run lint`。

验收：

- 参数值不丢失。
- 旧命令调用参数不变化。

### Task 5: 抽处理与结果面板

**Files:**

- Create: `src/features/tool-workspace/ProcessPanel.tsx`
- Create: `src/features/tool-workspace/ResultPanel.tsx`
- Create: `src/components/feedback/StatusMessage.tsx`
- Create: `src/components/feedback/ResultActions.tsx`
- Modify: `src/ToolDetailView.tsx`

- [ ] Step 1: 抽处理按钮和处理中状态。
- [ ] Step 2: 抽成功结果操作。
- [ ] Step 3: 抽错误显示和重试/重置入口。
- [ ] Step 4: 运行 `npm run lint`。

验收：

- 处理中不可重复提交。
- 成功后可打开文件或目录。
- 错误后可重新处理。

### Task 6: 抽普通工具工作台

**Files:**

- Create: `src/features/tool-workspace/ToolWorkspace.tsx`
- Create: `src/features/tool-workspace/ToolWorkspaceLayout.tsx`
- Create: `src/features/tool-workspace/ToolHeader.tsx`
- Modify: `src/ToolDetailView.tsx`

- [ ] Step 1: 用 `ToolWorkspace` 包裹普通工具流程。
- [ ] Step 2: 三栏布局迁入 `ToolWorkspaceLayout`。
- [ ] Step 3: `ToolDetailView.tsx` 只保留路由/分流职责。
- [ ] Step 4: 运行 `npm run lint`。

验收：

- 普通工具仍能进入详情页。
- 左栏、中栏、右栏在 1280 和 1024 宽度下不重叠。

### Task 7: 抽 PDF 预览模块

**Files:**

- Create: `src/features/pdf-preview/PdfPreviewPanel.tsx`
- Create: `src/features/pdf-preview/PdfPreviewToolbar.tsx`
- Move or wrap: `src/PdfPreview.tsx`
- Modify: `src/ToolDetailView.tsx`

- [ ] Step 1: 保留现有 `PdfPreview` 核心能力。
- [ ] Step 2: 抽容器和工具栏。
- [ ] Step 3: 普通工具和特殊工具统一使用 `PdfPreviewPanel`。
- [ ] Step 4: 运行 `npm run lint`。

验收：

- PDF 预览仍可加载。
- 缩放、页码、空状态不丢失。

### Task 8: 拆首页 catalog

**Files:**

- Create: `src/app/AppShell.tsx`
- Create: `src/app/AppHeader.tsx`
- Create: `src/features/catalog/ToolCatalog.tsx`
- Create: `src/features/catalog/ToolSearchBar.tsx`
- Create: `src/features/catalog/CoreToolSection.tsx`
- Create: `src/features/catalog/ToolCategorySection.tsx`
- Create: `src/features/catalog/ToolCard.tsx`
- Create: `src/features/catalog/useToolSearch.ts`
- Modify: `src/App.tsx`

- [ ] Step 1: 抽应用外壳。
- [ ] Step 2: 抽搜索和分类。
- [ ] Step 3: 抽工具卡片，并让 Core 和普通网格复用同一个 `ToolCard`。
- [ ] Step 4: 保留在线/API 入口为禁用或规划中。
- [ ] Step 5: 运行 `npm run lint`。

验收：

- 搜索可用。
- 分类可用。
- pending/paused 不显示为可执行。
- 没有复制两套工具卡片。

### Task 9: 拆特殊工具模块

**Files:**

- Create: `src/features/tool-modules/SplitToolPanel.tsx`
- Create: `src/features/tool-modules/RotateToolPanel.tsx`
- Create: `src/features/tool-modules/CameraToPdfPanel.tsx`
- Create: `src/features/tool-modules/InvoiceCreatorPanel.tsx`
- Create: `src/features/tool-modules/ApplicationCreatorPanel.tsx`
- Create: `src/features/tool-modules/QrGeneratorPanel.tsx`
- Create: `src/features/tool-modules/PasswordGeneratorPanel.tsx`
- Modify: `src/ToolDetailView.tsx`

- [ ] Step 1: 先拆 Split 和 Rotate，因为它们已明确有特殊数据流。
- [ ] Step 2: 再拆生成型工具。
- [ ] Step 3: 摄像头类如依赖未确认，保留 pending/paused 展示，不实现真实能力。
- [ ] Step 4: 每个特殊模块复用基础 UI 和 ResultPanel。
- [ ] Step 5: 运行 `npm run lint`。

验收：

- 特殊工具不再污染普通工具工作台。
- Split 多输出可展示。
- Rotate 按页设置可进入。

### Task 10: 建立 command adapter 和状态 hook

**Files:**

- Create: `src/lib/command-adapters.ts`
- Create: `src/lib/tool-contracts.ts`
- Create: `src/lib/result-utils.ts`
- Create: `src/lib/errors.ts`
- Create: `src/features/tool-workspace/useToolRunState.ts`
- Modify: `src/ToolDetailView.tsx`

- [ ] Step 1: 把命令映射从页面组件迁入 adapter。
- [ ] Step 2: adapter 先兼容旧后端返回。
- [ ] Step 3: 把 `idle/ready/processing/success/error` 状态迁入 hook。
- [ ] Step 4: 页面只消费状态和动作。
- [ ] Step 5: 运行 `npm run lint`。

验收：

- 组件里不直接散落 Tauri invoke 参数。
- 旧 Core 工具主流程不倒退。
- 详情页组件只消费统一 `ToolRunResponse`，不直接判断旧返回类型。

## 13. 拆分后的文件责任上限

为避免再次形成巨型文件：

- `App.tsx`：只保留应用入口和全局状态，目标小于 250 行。
- `ToolDetailView.tsx`：只保留详情页路由/分流兼容层，目标小于 300 行。
- 普通业务组件：目标小于 300 行。
- 特殊工具组件：目标小于 500 行，超过后必须拆子组件。
- 基础 UI 组件：目标小于 180 行。
- hook：目标小于 220 行。
- lib 工具函数文件：目标小于 250 行。

这些数字是治理线，不是硬性代码竞赛；若超过，必须在评审中说明原因和后续拆分点。

## 14. 依赖方向规则

允许：

- `app` 引用 `features`、`components`、`lib`。
- `features` 引用 `components`、`lib`。
- `components` 引用 `lib` 中纯类型或工具。
- `lib` 引用纯 TypeScript 类型和 Tauri API 包装。

禁止：

- `components` 引用 `features`。
- `lib` 引用 React 组件。
- 特殊工具互相引用。
- 基础 UI 组件直接读取 `toolbox-config.json`。
- 任意组件直接依赖 Rust 文件结构。

## 15. 企业级验收门禁

每个前端拆分任务完成前必须满足：

- 没有开始实现用户未确认的新功能。
- `npm run lint` 通过。
- 旧工具入口仍可进入。
- pending/paused 工具不被展示为 active。
- 相似 UI 已复用，不存在明显复制两套组件。
- 按钮、卡片、输入、状态符合 `PdfToolbox-前端UI风格规范.md`。
- Tauri 参数命名不被组件硬编码扩散。
- 错误、成功、处理中状态可见。
- 小窗口不发生明显重叠。
- 文档和 `项目治理/05-状态与风险/当前状态.md` 已更新。

## 16. 当前不进入开发

本计划只补齐前端架构拆分方案。

当前阶段不做：

- 不修改 `src/` 业务源码。
- 不创建 React 组件文件。
- 不迁移 `ToolDetailView.tsx`。
- 不启动开发服务器。
- 不运行 Tauri dev。
- 不引入新依赖。

下一步应继续向用户确认：

- 是否第一阶段引入 Playwright 做 UI 截图验收。

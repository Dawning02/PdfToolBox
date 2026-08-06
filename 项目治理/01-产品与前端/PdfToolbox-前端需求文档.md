# PdfToolbox 前端需求文档

> 状态：草案
> 日期：2026-07-19
> 范围：工具首页、工具详情页、特殊工具模块、命令适配层、统一结果展示
> 约束：本文件只定义前端需求，不直接修改源码

## 1. 文档目标

把 PdfToolbox 的前端从“单页大组件”收敛成“契约驱动的工具中心 + 详情页工作台”。

本文件要回答：

- 每个工具详情页应该长什么样。
- 详情页的通用结构和特殊结构怎么分。
- 前端怎样统一接口，避免后续联调大改。
- 哪些工具第一阶段可执行，哪些只做规划展示。

## 2. 设计前提

前端需求必须同时遵守以下文档：

- `项目治理/03-执行与协作/PdfToolbox-企业级前后端并行开发总计划.md`
- `项目治理/02-后端与契约/ToolContract-工具契约标准.md`
- `项目治理/02-后端与契约/CommandContract-Tauri命令契约标准.md`
- `项目治理/02-后端与契约/ErrorContract-错误模型标准.md`
- `项目治理/02-后端与契约/ContractMigration-契约迁移计划.md`
- `项目治理/01-产品与前端/PdfToolbox-前端UI风格规范.md`
- `项目治理/01-产品与前端/PdfToolbox-前端组件拆分计划.md`

当前前端现状：

- 入口仍以 `src/App.tsx`、`src/ToolDetailView.tsx` 为主。
- 工具配置源为 `src/toolbox-config.json`。
- 详情页已经承担了过多业务分支，需要先拆再扩。

## 3. 前端总目标

- 首页改成工具中心，不做营销页。
- 详情页改成工作台，不继续堆大 JSX。
- 所有按钮、表单、结果、错误、处理中状态使用统一组件。
- 所有命令参数通过 adapter 生成，不在组件里散落 `invoke` 参数。
- 所有成功/失败结果都走统一 `ToolRunResponse`。

## 4. 页面范围

### 4.1 首页

首页只做三件事：

1. 搜索工具。
2. 进入工具详情页。
3. 识别工具状态。

必须保留：

- 顶部搜索。
- Core 快捷区。
- 分类工具网格。
- 规划中/暂停状态展示。

禁止：

- 大 hero。
- 云能力暗示。
- 账号体系入口伪装成可用功能。

### 4.2 工具详情页

详情页是主工作台，分为三类：

- 普通工具工作台。
- 特殊工具专属工作台。
- 仅展示规划状态的占位页。

## 5. 详情页模板矩阵

| 模板 | 适用工具 | 交互重点 | 备注 |
|---|---|---|---|
| `common-workbench` | merge, compress, delete, extract-pages, pdf-to-text, img-to-pdf, watermark, page-num, flatten, repair, optimize, annotate, redact, fill, unlock, meta-edit, meta-remove, bookmark | 文件选择、设置表单、预览、处理、结果 | 绝大多数文件型工具共用 |
| `split-workbench` | split | 多输出文件、轮播卡片、主预览切换 | 第一优先级特殊页 |
| `rotate-workbench` | rotate | 统一旋转、按页旋转、页码选择 | 需要页级控制 |
| `layout-workbench` | delete, reorder, n-up, resize, crop, split-half, overlay | 页面操作、范围输入、预览联动 | 偏页面处理 |
| `security-workbench` | protect, unlock, sign | 密码、权限、兼容提示 | 强提示隐私与风险 |
| `convert-to-workbench` | word-to-pdf, ppt-to-pdf, excel-to-pdf, txt-to-pdf, markdown-to-pdf, web-to-pdf, epub-to-pdf, rtf-to-pdf | 文件/文本/URL 输入、输出路径 | 外部依赖工具单独提示 |
| `convert-from-workbench` | pdf-to-word, pdf-to-ppt, pdf-to-excel, pdf-to-img, pdf-to-html, pdf-to-epub, pdf-to-pdfa | 文本或文件输出、结果预览 | PDF 导出与二次加工 |
| `creation-workbench` | invoice-creator, app-creator, qr-generator, pwd-generator, form-creator | 表单生成、即时结果 | 一部分可前端生成 |
| `camera-workbench` | cam-to-pdf | 摄像头预览、拍照列表、合成流程 | 依赖权限与设备 |
| `preview-only` | viewer | 仅预览和浏览 | 不作为后端命令页 |
| `planned-placeholder` | ocr, compare, web-to-pdf, pdf-to-pdfa, edit 等暂停/待定能力 | 只显示状态与说明 | 不允许伪装成 active |

## 6. Core 详情页要求

Core 10 工具优先级最高，页面必须稳定、简短、可重复操作。

### 6.1 merge

- 单页工作台。
- 文件列表支持多文件拖放。
- 结果只显示一个输出文件。

### 6.2 split

- 支持按页分割和按范围分割。
- 输出结果必须显示文件卡片。
- 主预览和子文件切换联动。

### 6.3 compress

- 只允许单文件输入。
- 压缩等级必须显式可选。
- 输出文件名必须清晰。

### 6.4 rotate

- 支持统一旋转和按页旋转。
- 页码和角度必须可见。
- 结果页要保留页级预览。

### 6.5 delete

- 需要页码范围输入。
- 处理前要提示不可逆。

### 6.6 extract-pages

- 需要页码范围输入。
- 输出为单文件，不做多余视图。

### 6.7 pdf-to-text

- 结果默认展示文本。
- 同时提供复制和打开文本文件能力。

### 6.8 img-to-pdf

- 多文件输入。
- 结果是单个 PDF 文件。

### 6.9 watermark

- 需要水印文本、透明度、角度。
- 需要预览提示水印不会破坏原文。

### 6.10 page-num

- 需要起始页码和位置。
- 设置项必须简洁。

## 7. 其他工具页面要求

### 7.1 页面与布局类

- `reorder`、`n-up`、`resize`、`crop`、`split-half`、`overlay` 统一放入页面操作工作台。
- 必须有页码或范围的可见输入。
- 结果说明要明确是否会生成单文件或多文件。

### 7.2 安全类

- `protect`、`unlock`、`sign`、`redact`、`flatten` 统一使用安全工作台。
- 密码输入框必须采用密码控件。
- 处理说明必须强调隐私和风险。

### 7.3 转换类

- `word-to-pdf`、`ppt-to-pdf`、`excel-to-pdf`、`txt-to-pdf`、`markdown-to-pdf`、`web-to-pdf`、`epub-to-pdf`、`rtf-to-pdf`、`pdf-to-word`、`pdf-to-ppt`、`pdf-to-excel`、`pdf-to-img`、`pdf-to-html`、`pdf-to-epub`、`pdf-to-pdfa` 使用统一转换模板。
- 外部依赖要显式说明。
- 返回多文件时必须显示文件列表。

### 7.4 生成类

- `invoice-creator`、`app-creator`、`qr-generator`、`pwd-generator`、`form-creator`、`cam-to-pdf` 使用生成工作台。
- 生成结果必须支持复制、打开、重新生成。
- 密码类结果不写日志。

### 7.5 预览类

- `viewer` 只做预览，不做处理提交。
- 预览容器必须和详情页其余组件保持同一套视觉规范。

## 8. 前端接口统一要求

前端接口统一只认四层：

1. `toolbox-config.json`
2. `ToolContract`
3. `command-adapters.ts`
4. `ToolRunResponse`

具体要求：

- 组件只读工具契约，不猜工具行为。
- 所有 `invoke` 参数只能由 adapter 生成。
- 组件不直接判断旧后端返回类型。
- 成功、失败、处理中状态必须有统一状态模型。
- 错误显示必须由 `ErrorContract` 统一映射。

必须抽出的前端基础件：

- `Button`
- `IconButton`
- `Panel`
- `StatusMessage`
- `ResultActions`
- `TextInput`
- `NumberInput`
- `SegmentedControl`
- `SelectField`
- `FileItem`

## 9. 详情页统一结构

每个详情页都要能回答这 5 件事：

1. 选什么文件或输入。
2. 改什么参数。
3. 怎么开始处理。
4. 处理中看什么状态。
5. 结果怎么打开、复制、另存。

统一布局建议：

- 左侧：文件和设置。
- 中间：预览。
- 右侧：状态、隐私说明、结果操作。

第一阶段状态要求：

- 必须有处理中状态。
- 必须有失败提示。
- 必须有可重试。
- 暂不做取消、日志摘要、真实进度条。

## 10. 交付顺序

前端实现优先级：

1. 详情页基础 UI。
2. FilePicker / SettingsRenderer / ProcessPanel / ResultPanel。
3. Core 10 工具页。
4. Split 和 Rotate 专属页。
5. 其他特殊工具页。
6. 首页工具中心。

## 11. 验收标准

一页详情页满足需求，至少要做到：

- 可选文件。
- 可配置设置。
- 可提交处理。
- 可见处理中状态。
- 可见成功或失败结果。
- 可重试。
- 不直接写复杂 `invoke`。
- 与 `ToolContract` 一致。

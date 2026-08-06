# PdfToolbox 后端需求文档

> 状态：草案
> 日期：2026-07-19
> 范围：Tauri 命令、Rust PDF 处理核心、输出结构、错误模型、临时文件策略
> 约束：本文件只定义后端需求，不直接修改源码

## 1. 文档目标

把后端从“命令散点 + 各自返回”收敛成“命令契约清晰 + 输出统一 + 错误统一”的处理层。

本文件要回答：

- 后端目录怎么分层。
- 每类命令怎么命名。
- 每类命令返回什么。
- 失败时怎么对前端说。
- 哪些功能第一阶段优先实现。

## 2. 设计前提

后端需求必须同时遵守以下文档：

- `项目治理/03-执行与协作/PdfToolbox-企业级前后端并行开发总计划.md`
- `项目治理/02-后端与契约/ToolContract-工具契约标准.md`
- `项目治理/02-后端与契约/CommandContract-Tauri命令契约标准.md`
- `项目治理/02-后端与契约/ErrorContract-错误模型标准.md`
- `项目治理/02-后端与契约/ContractMigration-契约迁移计划.md`

现状约束：

- 命令层不能把业务逻辑继续堆在一处。
- 后端返回不能继续让前端逐命令猜类型。
- 错误必须是中文，且不能泄露密码和敏感路径。

## 3. 后端总目标

- 命令名统一。
- 参数命名统一。
- 输出目录统一。
- 成功返回统一。
- 错误返回统一。
- 兼容旧返回，但只允许在迁移期存在。

## 4. 目标目录职责

后端目标职责建议保持如下分层：

- `commands.rs`：Tauri 命令层，只做参数接收、校验、调用、返回。
- `pdf_ops.rs`：PDF 核心处理层，只做文档处理。
- `output.rs`：统一构建结果结构、输出路径、文件列表。
- `errors.rs`：统一错误码和中文映射。
- `tests/`：样本验证和回归测试。

## 5. 命令分类矩阵

### 5.1 Core 命令

| 工具ID | 目标命令 | 输出模式 | 后端优先级 | 说明 |
|---|---|---|---|---|
| merge | `merge_pdfs` | single-file | P0 | 多文件合并 |
| split | `split_pdf_by_pages` / `split_pdf_by_ranges` | multi-file | P0 | 拆分需拆成两个命令 |
| compress | `compress_pdf` | single-file | P0 | 压缩等级可选 |
| rotate | `rotate_pages` / `rotate_pages_per_page` | single-file | P0 | 统一旋转和按页旋转分离 |
| delete | `delete_pages` | single-file | P0 | 删除页码范围 |
| extract-pages | `extract_pages` | single-file | P0 | 提取指定页面 |
| pdf-to-text | `pdf_to_text` | text | P0 | 文本提取 |
| img-to-pdf | `images_to_pdf` | single-file | P0 | 图片批量转 PDF |
| watermark | `add_watermark` | single-file | P0 | 内容流追加 |
| page-num | `add_page_numbers` | single-file | P0 | 页码写入 |

### 5.2 已有基础命令

| 工具ID | 目标命令 | 输出模式 | 后端优先级 | 说明 |
|---|---|---|---|---|
| fill | `fill_pdf_form` | single-file | P1 | 表单填写 |
| flatten | `flatten_pdf` | single-file | P1 | 扁平化 |
| unlock | `unlock_pdf` | single-file | P1 | 解密 |
| meta-edit | `set_pdf_info` | single-file | P1 | 修改元数据 |
| meta-remove | `set_pdf_info` | single-file | P1 | 移除元数据 |
| heic-to-jpg | `heic_to_jpg` | single-file | P1 | 需要系统库 |
| webp-to-jpg | `webp_to_jpg` | single-file | P1 | 图像转换 |
| img-extract | `extract_images` | folder / multi-file | P1 | 提取内部图片 |

### 5.3 规划命令

| 工具ID | 目标命令 | 输出模式 | 后端优先级 | 说明 |
|---|---|---|---|---|
| edit | `edit_pdf_add_text` | single-file | P2 | 文本写入 |
| sign | `sign_pdf` | single-file | P3 | 依赖签名方案 |
| ocr | `ocr_pdf` | text / single-file | paused | 依赖 OCR 方案 |
| replace-text | `replace_pdf_text` | single-file | P2 | 文本替换 |
| overlay | `overlay_pdf` | single-file | P2 | PDF 叠加 |
| compare | `compare_pdfs` | comparison | P2 | 差异比较 |
| optimize | `optimize_pdf` | single-file | P2 | 优化结构 |
| redact | `redact_pdf` | single-file | P2 | 遮盖敏感内容 |
| annotate | `annotate_pdf` | single-file | P2 | 批注 |
| repair | `repair_pdf` | single-file | P2 | 修复损坏文档 |
| form-creator | `create_pdf_form` | single-file | P2 | 创建表单 |
| protect | `protect_pdf` / `protect_pdf_aes` | single-file | P2 | RC4/AES 双路径 |
| reorder | `reorder_pages` | single-file | P2 | 页面重排 |
| n-up | `n_up_pdf` | single-file | P2 | N 合 1 |
| resize | `resize_pdf` | single-file | P2 | 页面尺寸调整 |
| split-half | `split_page_half` | single-file | P2 | 书本扫描件裁切 |
| crop | `crop_pdf` | single-file | P2 | 页面裁剪 |
| word-to-pdf | `word_to_pdf` | single-file | P2 | LibreOffice |
| ppt-to-pdf | `ppt_to_pdf` | single-file | P2 | LibreOffice |
| excel-to-pdf | `excel_to_pdf` | single-file | P2 | LibreOffice |
| pdf-to-word | `pdf_to_word` | single-file | P2 | 反向转换 |
| pdf-to-ppt | `pdf_to_ppt` | single-file | P2 | 反向转换 |
| pdf-to-excel | `pdf_to_excel` | single-file | P2 | 反向转换 |
| pdf-to-img | `pdf_to_images` | multi-file | P2 | 导出图片 |
| web-to-pdf | `web_to_pdf` | single-file | paused | 外部浏览器依赖 |
| markdown-to-pdf | `markdown_to_pdf` | single-file | P2 | 文本渲染 |
| txt-to-pdf | `text_to_pdf` | single-file | P2 | 纯文本排版 |
| epub-to-pdf | `epub_to_pdf` | single-file | P2 | 电子书导出 |
| rtf-to-pdf | `rtf_to_pdf` | single-file | P2 | 兼容转换 |
| pdf-to-html | `pdf_to_html` | folder / text | P2 | HTML 生成 |
| pdf-to-epub | `pdf_to_epub` | single-file | P2 | EPUB 导出 |
| pdf-to-pdfa | `pdf_to_pdfa` | single-file | paused | 标准化输出 |
| invoice-creator | `create_invoice_pdf` | single-file | P2 | 表单生成 PDF |
| cam-to-pdf | `create_camera_pdf` / `images_to_pdf` | single-file | P2 | 前端采集 + 后端合成 |
| app-creator | `create_application_pdf` | single-file | P2 | 申请书生成 |
| qr-generator | `generate_qr` | image | P1 | 图像生成 |
| pwd-generator | 前端生成 | none | frontend-only | 不需要 Rust 命令 |
| viewer | 前端预览 | none | frontend-only | 不需要 Rust 命令 |
| bookmark | `add_bookmarks` | single-file | P2 | 书签树 |

## 6. 命令设计要求

### 6.1 命名

- 命令使用 `snake_case`。
- 命令名必须表达动作。
- 多模式命令必须拆分。

### 6.2 参数

- 前端传参使用 camelCase。
- Rust 接收使用 snake_case。
- 不允许一个命令靠多个 `Option` 混合表达模式。
- 文件列表、旋转列表、书签列表必须使用复数名。

### 6.3 返回

第一阶段允许：

- `String` 路径。
- 多文件路径数组。
- 文本字符串。
- 旧 `SplitResult`。

最终目标：

- 全部命令返回统一 `ToolRunResponse`。
- 旧返回仅允许留在 adapter 迁移层。

## 7. 错误要求

必须遵守：

- 错误消息使用中文。
- 不暴露密码。
- 不暴露完整敏感路径。
- 可恢复错误必须给出恢复建议。

推荐后端错误类别：

- `VALIDATION_ERROR`
- `FILE_READ_ERROR`
- `FILE_WRITE_ERROR`
- `PDF_PARSE_ERROR`
- `PDF_PASSWORD_ERROR`
- `DEPENDENCY_MISSING`
- `PROCESSING_ERROR`
- `UNSUPPORTED_FEATURE`
- `PERMISSION_DENIED`
- `COMMAND_NOT_FOUND`
- `OUTPUT_NOT_FOUND`

## 8. 输出要求

统一输出规则：

- 输出目录：`%TEMP%/pdftoolbox/{toolId}_{timestamp}/`
- 单文件结果：返回文件路径。
- 多文件结果：返回文件列表和输出目录。
- 文本结果：返回文本。
- 图像结果：返回文件列表或路径。

输出规范必须保证：

- 用户知道怎么打开结果。
- 用户知道结果是不是在文件夹里。
- 用户知道失败能否重试。

## 9. 迁移要求

后端迁移顺序必须优先 Core 10：

1. `merge_pdfs`
2. `compress_pdf`
3. `delete_pages`
4. `extract_pages`
5. `rotate_pages`
6. `add_watermark`
7. `add_page_numbers`
8. `images_to_pdf`
9. `pdf_to_text`
10. `split_pdf_*`

迁移时必须同步：

- `ContractMigration-契约迁移计划.md`
- `CommandContract-Tauri命令契约标准.md`
- `ErrorContract-错误模型标准.md`

## 10. Rust 编码要求

所有 `pdf_ops.rs` 和 `commands.rs` 中的函数都必须带中文 `///` 注释。

命令层注释要说明：

- 参数含义。
- 默认值。
- 输出模式。
- 注意事项。

核心逻辑层注释要说明：

- 算法思路。
- 边界情况。
- 依赖要求。

## 11. 测试要求

每类后端命令至少要有以下验证：

- 参数校验。
- 正常样本。
- 错误样本。
- 输出文件存在性。
- 中文错误提示。

第一阶段优先样本：

- 单页 PDF。
- 多页 PDF。
- 中文 PDF。
- 扫描件 PDF。
- 表单 PDF。
- 加密 PDF。

## 12. 交付顺序

建议顺序：

1. Core 10 命令统一返回。
2. 统一错误结构。
3. 输出目录和文件命名统一。
4. 旧返回兼容收敛。
5. 其他工具命令逐步补齐。

## 13. 验收标准

后端满足需求，至少要做到：

- 命令有明确归属。
- 返回类型可预测。
- 错误可映射。
- 输出目录稳定。
- Core 10 命令可联调。
- 不在命令层堆业务判断。

## 14. 按 toolbox-config 模块的详细开发功能描述

本节严格按照 `src/toolbox-config.json` 的 6 个分类模块、57 个工具展开。由于 Sprint 0 已确认当前工作区缺少 `src-tauri/`，以下内容是后端目标需求和契约描述；真实注册、Rust 签名、实现完整性和 Cargo 依赖必须在后端目录恢复后再核验。

统一字段说明：

- 后端目标：该工具在 Rust/Tauri 层需要完成的真实能力。
- 输入：前端 adapter 应传给 Tauri 命令的数据。
- 输出：目标 `ToolRunResponse` 的输出形态。
- 目标命令：建议进入 CommandContract 的命令名。
- 实现要点：核心算法、依赖和边界。
- 错误与限制：需要映射到 ErrorContract 的主要失败类型。
- 验收点：进入 active 前必须满足的最小检查。

### 14.1 BASICS - PDF 基础处理

该模块承载 PDF 文件级处理、安全、注释和结构修复能力。第一阶段只保证 Core 工具稳定：`merge`、`split`、`compress`、`watermark`、`page-num`。其他能力必须按 `pending/paused` 或 Advanced 管理，不能默认等同 active。

#### 14.1.1 merge - PDF合并

- 后端目标：按用户选择顺序把多个 PDF 合并成一个新 PDF。
- 输入：`files: string[]`，至少 2 个 PDF 路径。
- 输出：`single-file`，返回合并后的 PDF 路径。
- 目标命令：`merge_pdfs`。
- 实现要点：加载每个源 PDF，重映射对象 ID，按顺序合并页面树，保留必要资源对象，输出到统一临时目录。
- 错误与限制：文件不存在映射 `FILE_READ_ERROR`；任一 PDF 损坏映射 `PDF_PARSE_ERROR`；写入失败映射 `FILE_WRITE_ERROR`。
- 验收点：2 个普通 PDF 合并成功；多页 PDF 顺序正确；输出文件存在且可预览；少于 2 个文件时返回中文校验错误。

#### 14.1.2 split - PDF拆分

- 后端目标：把一个 PDF 按固定页数或指定页码范围拆成多个 PDF。
- 输入：`file: string`；按页模式传 `pagesPerGroup: number`；范围模式传 `ranges: string`。
- 输出：`multi-file`，返回 `files` 和 `outputDir`。
- 目标命令：优先冻结为 `split_pdf_by_pages` / `split_pdf_by_ranges`；如果采用现状命名，则为 `split_pdf_pages` / `split_pdf_ranges`，必须在 Sprint 1 前统一。
- 实现要点：解析页数或范围，按分组删除无关页面并保存独立文件；输出目录使用 `{sourceStem}_split_{timestamp}` 类规则；返回每个文件的 `path/name/pages`。
- 错误与限制：页码为空、越界或格式错误映射 `VALIDATION_ERROR`；解析失败映射 `PDF_PARSE_ERROR`。
- 验收点：按每 N 页拆分成功；按 `1-2,4` 范围拆分成功；输出文件卡片数量正确；非法页码可恢复重试。

#### 14.1.3 compress - PDF压缩

- 后端目标：压缩 PDF 流对象，尽量降低文件大小且不破坏可打开性。
- 输入：`file: string`，`level: number`。
- 输出：`single-file`。
- 目标命令：`compress_pdf`。
- 实现要点：根据压缩等级执行流压缩、冗余对象处理或保存参数调整；第一阶段不得引入破坏性图片重采样，避免损坏文档清晰度。
- 错误与限制：压缩后可能不一定显著变小，返回消息需允许说明“已完成优化”；写入失败映射 `FILE_WRITE_ERROR`。
- 验收点：普通 PDF 压缩后仍可打开；大文件样本不崩溃；非法压缩等级返回 `VALIDATION_ERROR`。

#### 14.1.4 edit - PDF编辑

- 后端目标：在 PDF 指定页面坐标添加文本内容。
- 输入：`file`、`page`、`x`、`y`、`text`、`fontSize`、`r/g/b`。
- 输出：`single-file`。
- 目标命令：`edit_pdf_add_text`。
- 实现要点：向页面内容流追加文字绘制指令；中文文本需使用现有 Type0 / Identity-H 方案或明确字体回退限制。
- 错误与限制：复杂原文编辑、删除已有文字和完整排版重排不属于第一阶段；中文字体不嵌入时需记录显示限制。
- 验收点：英文和中文文本写入可见；页码越界返回 `VALIDATION_ERROR`；输出 PDF 可预览。

#### 14.1.5 sign - PDF签署

- 后端目标：给 PDF 添加签名图片或未来数字签名。
- 输入：`file`、`signatureImage`、`page`、`x/y/width/height`。
- 输出：`single-file`。
- 目标命令：`sign_pdf`。
- 实现要点：第一阶段如实现，应只做可视签名图片叠加；真正数字签名、证书链、PAdES 需要单独安全方案。
- 错误与限制：无证书数字签名不得宣称具备法律级数字签名；缺少签名图片映射 `VALIDATION_ERROR`。
- 验收点：图片签名位置正确；页码越界可恢复；功能文案不误导。

#### 14.1.6 ocr - PDF 文本识别

- 后端目标：识别扫描件中的文字并生成文本或带隐藏文本层的 PDF。
- 输入：`file`，可选语言、页码范围。
- 输出：`text` 或 `single-file`。
- 目标命令：`ocr_pdf`。
- 实现要点：需要 PDF 渲染为图片，再调用 OCR 引擎；依赖 Tesseract 或其他 OCR 方案。
- 错误与限制：当前已标记 `paused`，第一阶段不得提供可执行入口；缺依赖映射 `DEPENDENCY_MISSING`。
- 验收点：恢复前必须有依赖安装检查、语言包说明和扫描件样本。

#### 14.1.7 replace-text - PDF文字替换

- 后端目标：查找并替换 PDF 内容流中的指定文本。
- 输入：`file`、`searchText`、`replaceText`，可选页码范围。
- 输出：`single-file`。
- 目标命令：`replace_pdf_text`。
- 实现要点：解析 `Tj/TJ` 等文本操作符；需要处理转义、编码、分段文本和字体映射。
- 错误与限制：PDF 文本可能被拆分或编码，无法保证所有文档可替换；第一阶段应标为高风险 Advanced。
- 验收点：简单英文文本替换成功；替换不到时返回明确消息；不破坏原 PDF。

#### 14.1.8 watermark - 添加水印

- 后端目标：在 PDF 页面追加文本水印。
- 输入：`file`、`text`、`opacity`、`angle`，可选页码范围。
- 输出：`single-file`。
- 目标命令：`add_watermark`。
- 实现要点：向每页内容流追加文本绘制和透明度状态；必须限制 opacity 范围。
- 错误与限制：复杂透明组、嵌入字体和图片水印可后续扩展。
- 验收点：中文/英文水印可见；透明度和角度生效；空水印文本返回 `VALIDATION_ERROR`。

#### 14.1.9 page-num - 添加页码

- 后端目标：在页面指定位置写入递增页码。
- 输入：`file`、`position`、`startNumber`。
- 输出：`single-file`。
- 目标命令：`add_page_numbers`。
- 实现要点：支持 top-left/top-center/top-right/bottom-left/bottom-center/bottom-right；起始页码必须为正整数。
- 错误与限制：第一阶段只处理统一样式，不做复杂格式模板。
- 验收点：多页 PDF 页码递增正确；位置正确；起始数字生效。

#### 14.1.10 overlay - PDF叠加

- 后端目标：把一个 PDF 页面内容叠加到另一个 PDF 上。
- 输入：`baseFile`、`overlayFile`，可选页码映射、透明度、位置。
- 输出：`single-file`。
- 目标命令：`overlay_pdf`。
- 实现要点：复制 overlay 页面内容和资源，按目标页面尺寸做矩阵变换，再追加到 base 页面。
- 错误与限制：不同页面尺寸、资源冲突和透明度兼容是主要风险。
- 验收点：单页叠加成功；多页映射可控；两个文件不足时返回校验错误。

#### 14.1.11 compare - 比较PDF文件

- 后端目标：比较两个 PDF 的文本或页面差异。
- 输入：`baseFile`、`compareFile`。
- 输出：`comparison`，返回差异摘要；未来可生成报告文件。
- 目标命令：`compare_pdfs`。
- 实现要点：第一阶段建议文本级比较，按页提取文本并生成新增/删除/变更摘要；图像级比较需依赖渲染引擎。
- 错误与限制：扫描件无文本时需要提示无法进行文本级比较。
- 验收点：两份文本 PDF 能输出页级差异；相同文件返回无差异。

#### 14.1.12 optimize - 优化PDF

- 后端目标：优化 PDF 结构，提高加载速度并减少冗余。
- 输入：`file`，可选 `level`。
- 输出：`single-file`。
- 目标命令：`optimize_pdf`。
- 实现要点：压缩流、清理无引用对象、重写 xref；激进优化必须可关闭。
- 错误与限制：优化不等同压缩图片；可能无法显著变小。
- 验收点：输出 PDF 可打开；标准优化不破坏元数据和页面数。

#### 14.1.13 redact - 标记密文

- 后端目标：对指定区域添加不可见原文的永久遮盖效果。
- 输入：`file`、`regions`，每个区域包含页码和矩形坐标。
- 输出：`single-file`。
- 目标命令：`redact_pdf`。
- 实现要点：简单遮盖只能画黑框，不等同永久删除底层文本；真正密文需要移除或重写底层内容。
- 错误与限制：若仅覆盖视觉层，必须命名为“视觉遮盖”或明确限制，不能宣称安全删除。
- 验收点：区域遮盖可见；页码越界报错；安全文案准确。

#### 14.1.14 flatten - 扁平化PDF

- 后端目标：把表单或注释外观固化到页面内容，并移除可编辑表单结构。
- 输入：`file`。
- 输出：`single-file`。
- 目标命令：`flatten_pdf`。
- 实现要点：处理 AcroForm、注释外观流和页面内容合并；最小版本可移除 AcroForm 并保留页面可见内容。
- 错误与限制：没有外观流的表单可能丢失显示效果，需要风险提示。
- 验收点：表单填写后扁平化输出不可再编辑；普通 PDF 不报错。

#### 14.1.15 annotate - 注释PDF

- 后端目标：向 PDF 添加文本批注、高亮或划线注释。
- 输入：`file`、`annotations`。
- 输出：`single-file`。
- 目标命令：`annotate_pdf`。
- 实现要点：写入 `/Annot` 字典并挂到页面 `Annots`；高亮需要 QuadPoints。
- 错误与限制：阅读器对注释外观支持不完全一致。
- 验收点：文本注释可见；高亮区域位置正确；不支持类型返回 `UNSUPPORTED_FEATURE`。

#### 14.1.16 repair - 修复 PDF

- 后端目标：尽可能修复损坏 PDF 的结构，使其可打开或可提取页面。
- 输入：`file`，可选 `aggressive`。
- 输出：`single-file`。
- 目标命令：`repair_pdf`。
- 实现要点：尝试重新加载、重建交叉引用、清理损坏对象、重写文件。
- 错误与限制：无法保证修复所有损坏文件，失败应给出“无法修复”的中文提示。
- 验收点：轻微 xref 异常样本可恢复；无法修复样本返回可理解错误。

#### 14.1.17 fill - 填写PDF

- 后端目标：填写已有 AcroForm 表单字段。
- 输入：`file`、`fields: Record<string,string | boolean>`。
- 输出：`single-file`。
- 目标命令：`fill_pdf_form`。
- 实现要点：遍历字段名设置 `/V`；复选框需匹配导出值；必要时更新外观或设置 NeedAppearances。
- 错误与限制：XFA 表单、复杂动态表单支持风险高。
- 验收点：文本字段和复选框填写成功；无表单文件返回 `VALIDATION_ERROR`。

#### 14.1.18 form-creator - 创建可填写表单

- 后端目标：基于结构化字段配置生成可填写 PDF 表单。
- 输入：页面尺寸、字段列表、字段坐标、字段类型和默认值。
- 输出：`single-file`。
- 目标命令：`create_pdf_form`。
- 实现要点：创建页面、AcroForm、字段字典和 Widget 注释；字段类型至少覆盖 text、checkbox、date、number。
- 错误与限制：复杂表单设计器、拖拽编辑和 XFA 不在第一阶段。
- 验收点：生成的 PDF 可在阅读器里填写；字段名唯一；坐标越界报错。

#### 14.1.19 protect - 用密码保护PDF

- 后端目标：给 PDF 添加打开密码和权限控制。
- 输入：`file`、`userPassword`，可选 `ownerPassword`、`algorithm`。
- 输出：`single-file`。
- 目标命令：`protect_pdf` / `protect_pdf_aes`。
- 实现要点：RC4 和 AES 路径分离；推荐默认 AES；密码不能出现在日志或错误详情。
- 错误与限制：RC4 安全性低；当前 `test_protect_roundtrip` 有已知失败风险。
- 验收点：AES 加密后需要密码打开；空密码返回校验错误；错误不回显密码。

#### 14.1.20 unlock - 移除PDF密码

- 后端目标：使用用户提供密码解密 PDF 并输出无密码副本。
- 输入：`file`、`password`。
- 输出：`single-file`。
- 目标命令：`unlock_pdf`。
- 实现要点：调用 lopdf 解密能力；兼容性以当前库支持为准。
- 错误与限制：现有说明为仅兼容 RC4，AES 解密不稳定或不支持时必须提示。
- 验收点：RC4 加密样本可解锁；密码错误返回 `PDF_PASSWORD_ERROR`。

### 14.2 PAGES - 页面与布局

该模块处理页级变换、重排、裁剪和尺寸布局。Core 范围包括 `rotate`、`delete`、`extract-pages`。

#### 14.2.1 rotate - 旋转PDF页面

- 后端目标：旋转整份文档或指定页面，支持统一角度和按页独立角度。
- 输入：统一模式为 `file`、`pages`、`angle`；按页模式为 `file`、`rotations`。
- 输出：`single-file`。
- 目标命令：`rotate_pages` / `rotate_pages_per_page`。
- 实现要点：读取并累加页面 `/Rotate` 值；角度限制为 0/90/180/270。
- 错误与限制：页码范围解析必须统一；非 90 倍数角度不支持。
- 验收点：统一旋转成功；按页旋转成功；非法角度返回 `VALIDATION_ERROR`。

#### 14.2.2 delete - 删除PDF页面

- 后端目标：从 PDF 永久删除指定页面。
- 输入：`file`、`pages`。
- 输出：`single-file`。
- 目标命令：`delete_pages`。
- 实现要点：解析页码范围，调用删除页逻辑，禁止删除全部页面。
- 错误与限制：删除全部页面会产生无效 PDF，必须校验拦截。
- 验收点：删除单页和范围页成功；删除全部页返回 `VALIDATION_ERROR`。

#### 14.2.3 extract-pages - PDF页面提取

- 后端目标：把指定页面提取为新 PDF。
- 输入：`file`、`pages`。
- 输出：`single-file`。
- 目标命令：`extract_pages`。
- 实现要点：保留指定页面并删除其余页面；页面顺序按用户输入或文档顺序需在契约中固定。
- 错误与限制：页码越界和空范围必须拦截。
- 验收点：提取 `1,3-4` 成功；输出页数正确。

#### 14.2.4 reorder - PDF页面重排

- 后端目标：按用户给定顺序重新排列页面。
- 输入：`file`、`newOrder: number[]`。
- 输出：`single-file`。
- 目标命令：`reorder_pages`。
- 实现要点：复制页面对象并按新顺序重建页面树；确保每页只引用合法对象。
- 错误与限制：重复页、漏页是否允许必须在契约中明确；第一阶段建议要求完整排列且不重复。
- 验收点：多页重排成功；重复或缺失页返回校验错误。

#### 14.2.5 n-up - 每页页面数

- 后端目标：把多个源页面缩放排布到一个目标页面中。
- 输入：`file`、`pagesPerSheet` 或 `rows/columns`、可选页面方向。
- 输出：`single-file`。
- 目标命令：`n_up_pdf`。
- 实现要点：创建新页面，计算缩放矩阵，合并源页面内容和资源。
- 错误与限制：复杂资源继承、旋转页面和不同尺寸页面需要额外验证。
- 验收点：2-up、4-up 样本输出正确；页面数量符合预期。

#### 14.2.6 resize - 更改页面大小

- 后端目标：修改 PDF 页面物理尺寸。
- 输入：`file`、`width`、`height`，可选适配策略。
- 输出：`single-file`。
- 目标命令：`resize_pdf`。
- 实现要点：更新 MediaBox/CropBox；是否缩放内容需要明确策略。
- 错误与限制：只改页面盒子可能裁掉内容，必须在功能说明中明确。
- 验收点：A4/Letter 尺寸切换成功；非法尺寸返回校验错误。

#### 14.2.7 split-half - 页面裁切为两半

- 后端目标：把书本扫描件的每页裁成左右两页。
- 输入：`file`，可选裁切方向。
- 输出：`single-file`。
- 目标命令：`split_page_half`。
- 实现要点：根据 MediaBox 创建左右半页，复制内容并调整可视区域。
- 错误与限制：横向、竖向和装订边方向需要设置；默认左右裁切。
- 验收点：单页变两页；多页页数翻倍；阅读顺序正确。

#### 14.2.8 crop - 裁剪 PDF

- 后端目标：按用户指定矩形裁剪页面。
- 输入：`file`、`x`、`y`、`width`、`height`，可选页码范围。
- 输出：`single-file`。
- 目标命令：`crop_pdf`。
- 实现要点：修改 MediaBox 或 CropBox；坐标必须落在页面范围内。
- 错误与限制：裁剪不会删除底层对象，只改变可视区域。
- 验收点：裁剪白边样本成功；越界坐标返回校验错误。

### 14.3 CONVERT_TO - 转换为 PDF

该模块把图片、Office、文本、网页和电子书转换为 PDF。第一阶段 Core 只包含 `img-to-pdf`；依赖 LibreOffice、浏览器或其他系统组件的工具应默认 pending/paused。

#### 14.3.1 word-to-pdf - Word转PDF

- 后端目标：把 Word 文档转换成 PDF。
- 输入：`file`。
- 输出：`single-file`。
- 目标命令：`word_to_pdf`.
- 实现要点：优先通过 LibreOffice headless 转换；需要检测 `soffice` 可用性。
- 错误与限制：缺少 LibreOffice 映射 `DEPENDENCY_MISSING`；排版质量受 LibreOffice 影响。
- 验收点：docx 样本转换成功；缺依赖时提示规划/依赖未启用。

#### 14.3.2 ppt-to-pdf - PowerPoint转PDF

- 后端目标：把 PPT/PPTX 转换成 PDF。
- 输入：`file`。
- 输出：`single-file`。
- 目标命令：`ppt_to_pdf`。
- 实现要点：复用 LibreOffice 转换器；每页幻灯片输出为 PDF 页面。
- 错误与限制：动画、视频和复杂字体可能丢失。
- 验收点：pptx 样本转换成功；输出页数等于幻灯片页数。

#### 14.3.3 excel-to-pdf - Excel转PDF

- 后端目标：把电子表格转换成 PDF。
- 输入：`file`，可选工作表范围、纸张方向。
- 输出：`single-file`。
- 目标命令：`excel_to_pdf`。
- 实现要点：复用 LibreOffice；后续可增加打印区域设置。
- 错误与限制：分页和列宽可能与 Excel 不完全一致。
- 验收点：xlsx 样本转换成功；多工作表输出可打开。

#### 14.3.4 img-to-pdf - 图片转PDF

- 后端目标：把多张图片按顺序合成为一个 PDF。
- 输入：`files: string[]`，支持 JPG/PNG/WebP/BMP/TIFF 等。
- 输出：`single-file`。
- 目标命令：`images_to_pdf`。
- 实现要点：读取图片尺寸，按页面大小生成 PDF 页面并嵌入图片；保持输入顺序。
- 错误与限制：HEIC 依赖单独处理，不默认混入 Core。
- 验收点：多张 JPG/PNG 合成成功；顺序正确；损坏图片返回 `FILE_READ_ERROR` 或 `PROCESSING_ERROR`。

#### 14.3.5 web-to-pdf - 网页转PDF

- 后端目标：把 URL 渲染为 PDF。
- 输入：`url`，可选页面尺寸、边距。
- 输出：`single-file`。
- 目标命令：`web_to_pdf`。
- 实现要点：需要明确是否允许联网；本项目第一阶段禁止真实在线处理，因此只能 paused 或本地 HTML 文件模式。
- 错误与限制：不能在第一阶段实现真实在线抓取 URL；如未来开放，必须补隐私和联网权限计划。
- 验收点：当前阶段只允许显示规划中；不得主动访问网络。

#### 14.3.6 markdown-to-pdf - Markdown转PDF

- 后端目标：把 Markdown 文件渲染为 PDF。
- 输入：`file` 或 `markdown` 文本。
- 输出：`single-file`。
- 目标命令：`markdown_to_pdf` 或 `markdown_text_to_pdf`。
- 实现要点：解析 Markdown，生成简单排版 PDF；也可转 HTML 后再渲染，但需控制依赖。
- 错误与限制：复杂 CSS、图表和远程图片不在第一阶段。
- 验收点：标题、列表、表格基础样式输出正确；空内容返回校验错误。

#### 14.3.7 txt-to-pdf - 文本转PDF

- 后端目标：把纯文本文件排版成 PDF。
- 输入：`file`，可选字体大小、页面尺寸。
- 输出：`single-file`。
- 目标命令：`text_to_pdf`。
- 实现要点：按行分页写入 PDF；中文字体需复用项目中文文本写入策略。
- 错误与限制：超长行需要换行策略；编码需支持 UTF-8。
- 验收点：中文文本样本可见；长文本自动分页。

#### 14.3.8 epub-to-pdf - EPUB转PDF

- 后端目标：把 EPUB 电子书转换为 PDF。
- 输入：`file`。
- 输出：`single-file`。
- 目标命令：`epub_to_pdf`。
- 实现要点：可通过 LibreOffice、Calibre 或 EPUB 解析再排版；需要先确定依赖策略。
- 错误与限制：DRM EPUB 不支持；复杂样式可能丢失。
- 验收点：无 DRM EPUB 样本转换成功；缺依赖提示清晰。

#### 14.3.9 rtf-to-pdf - RTF转PDF

- 后端目标：把 RTF 富文本转换为 PDF。
- 输入：`file`。
- 输出：`single-file`。
- 目标命令：`rtf_to_pdf`。
- 实现要点：优先复用 LibreOffice 转换器。
- 错误与限制：字体和复杂嵌入对象可能不完全一致。
- 验收点：RTF 样本转换成功；缺依赖提示 `DEPENDENCY_MISSING`。

### 14.4 CONVERT_FROM - 从 PDF 转换

该模块从 PDF 导出为文本、图片、Office、HTML、EPUB 或 PDF/A。Core 只包含 `pdf-to-text`。

#### 14.4.1 pdf-to-word - PDF转Word

- 后端目标：把 PDF 转换为可编辑 Word 文档。
- 输入：`file`。
- 输出：`single-file`。
- 目标命令：`pdf_to_word`。
- 实现要点：可通过 LibreOffice 或专用转换器；真实版式还原难度高。
- 错误与限制：不能承诺完美还原；扫描件需 OCR，当前 OCR paused。
- 验收点：文本 PDF 可导出 docx；扫描件提示需 OCR。

#### 14.4.2 pdf-to-ppt - PDF转PPT

- 后端目标：把 PDF 页面转换成 PPT 幻灯片。
- 输入：`file`。
- 输出：`single-file`。
- 目标命令：`pdf_to_ppt`。
- 实现要点：每页作为图片或可编辑元素生成幻灯片；建议第一阶段图片化。
- 错误与限制：图片化结果不可编辑文本。
- 验收点：多页 PDF 导出为多页 PPT；输出可打开。

#### 14.4.3 pdf-to-excel - PDF转Excel

- 后端目标：从 PDF 中提取表格并导出电子表格。
- 输入：`file`，可选页码范围。
- 输出：`single-file`。
- 目标命令：`pdf_to_excel`。
- 实现要点：文本表格提取可基于坐标和行列推断；扫描件需 OCR。
- 错误与限制：复杂表格识别准确率有限。
- 验收点：简单文本表格导出成功；无表格时给出可理解提示。

#### 14.4.4 pdf-to-img - PDF转图像

- 后端目标：把 PDF 页面导出为 PNG/JPG 图片。
- 输入：`file`、`format`、`dpi`、可选页码范围。
- 输出：`multi-file` 或 `folder`。
- 目标命令：`pdf_to_images`。
- 实现要点：需要 PDF 渲染引擎，如 pdfium/poppler；lopdf 不能直接渲染页面。
- 错误与限制：缺少渲染依赖映射 `DEPENDENCY_MISSING`。
- 验收点：多页 PDF 导出同页数图片；dpi 和格式生效。

#### 14.4.5 pdf-to-text - PDF转文本

- 后端目标：提取 PDF 文本内容。
- 输入：`file`。
- 输出：`text`，如同时生成 txt 文件则需在契约中明确 `outputPath`。
- 目标命令：`pdf_to_text`。
- 实现要点：使用 `pdf-extract` 或等价库提取文本；扫描件无文字层时返回空文本提示。
- 错误与限制：扫描件需要 OCR；复杂编码可能提取不完整。
- 验收点：中文文本 PDF 可提取；扫描 PDF 给出“未检测到文本层”类提示。

#### 14.4.6 pdf-to-html - PDF转HTML

- 后端目标：把 PDF 内容导出为 HTML 页面或目录。
- 输入：`file`。
- 输出：`folder` 或 `text`。
- 目标命令：`pdf_to_html`。
- 实现要点：第一阶段可提取文本并生成简单 HTML；复杂版式还原需要渲染和定位。
- 错误与限制：响应式网页布局还原属于高复杂度，不应默认 active。
- 验收点：文本 PDF 生成可打开 HTML；资源目录完整。

#### 14.4.7 pdf-to-epub - PDF转EPUB

- 后端目标：把 PDF 文本内容封装为 EPUB。
- 输入：`file`。
- 输出：`single-file`。
- 目标命令：`pdf_to_epub`。
- 实现要点：提取文本，按页或标题分章，生成 EPUB 包。
- 错误与限制：版式 PDF 到流式 EPUB 的结构还原有限。
- 验收点：文本 PDF 导出 EPUB 可被阅读器打开。

#### 14.4.8 pdf-to-pdfa - PDF转PDF/A

- 后端目标：把 PDF 转换为长期归档格式 PDF/A。
- 输入：`file`。
- 输出：`single-file`。
- 目标命令：`pdf_to_pdfa`。
- 实现要点：需要嵌入字体、XMP 元数据、颜色空间和标准验证。
- 错误与限制：当前应 paused；没有验证器前不能声称符合 PDF/A。
- 验收点：未来必须通过 PDF/A 验证工具；缺验证能力时不能 active。

### 14.5 CREATION - 文档创建与辅助

该模块包含生成型工具、元数据工具、书签和预览。部分能力可纯前端实现，但后端文档仍需明确是否需要 Rust 命令。

#### 14.5.1 invoice-creator - 创建账单

- 后端目标：根据结构化账单数据生成 PDF。
- 输入：发票编号、日期、开票方、客户、明细项、税率、备注、可选 logo。
- 输出：`single-file`。
- 目标命令：`create_invoice_pdf` 或复用 `markdown_text_to_pdf` 的生成通道。
- 实现要点：第一阶段可由前端生成 Markdown 后交给后端渲染；企业级版本应使用结构化数据直接排版。
- 错误与限制：金额计算必须在后端再次校验，不能只信任前端。
- 验收点：多明细账单生成成功；总金额正确；空明细返回校验错误。

#### 14.5.2 cam-to-pdf - 用摄像头创建PDF

- 后端目标：把前端采集的图片合成为 PDF。
- 输入：图片文件路径或临时图片列表。
- 输出：`single-file`。
- 目标命令：`create_camera_pdf` 或复用 `images_to_pdf`。
- 实现要点：摄像头权限在前端；后端只负责图片合成、排序和输出。
- 错误与限制：base64 大图直接传 Tauri 可能占内存，建议落临时文件后传路径。
- 验收点：多张拍照图片合成成功；空图片列表返回校验错误。

#### 14.5.3 app-creator - PDF求职申请书

- 后端目标：根据结构化简历/求职申请数据生成 PDF。
- 输入：个人信息、求职目标、教育、工作经历、技能、自我评价。
- 输出：`single-file`。
- 目标命令：`create_application_pdf` 或复用 `markdown_text_to_pdf`。
- 实现要点：第一阶段可用 Markdown 渲染；后续可升级为模板化 PDF 排版。
- 错误与限制：不得把用户个人信息写入日志或 State 文档。
- 验收点：中文简历 PDF 生成可读；缺姓名等关键字段返回校验错误。

#### 14.5.4 qr-generator - 生成二维码

- 后端目标：根据文本生成二维码图片。
- 输入：`text`、可选 `size`、纠错级别。
- 输出：`image`。
- 目标命令：`generate_qr`。
- 实现要点：可使用 qrcode + image 生成 PNG；也可纯前端生成，但若走后端必须统一输出路径。
- 错误与限制：空文本返回校验错误；超长文本需要限制长度。
- 验收点：二维码 PNG 可打开；扫码内容正确。

#### 14.5.5 pwd-generator - 生成密码

- 后端目标：无必需后端能力，默认纯前端生成。
- 输入：长度、字符集、是否包含符号等。
- 输出：`generated-secret`。
- 目标命令：无。
- 实现要点：如果未来后端生成，必须使用安全随机数，且不得记录生成结果。
- 错误与限制：密码不得写入日志、State 或文件。
- 验收点：当前后端无需实现；前端结果只存在内存。

#### 14.5.6 meta-remove - 移除PDF元数据

- 后端目标：清除 PDF Info 字典和可选 XMP 元数据。
- 输入：`file`。
- 输出：`single-file`。
- 目标命令：`remove_pdf_metadata` 或复用 `set_pdf_info` 传空字段。
- 实现要点：如果继续复用 `set_pdf_info`，CommandContract 必须记录 adapter 包装关系。
- 错误与限制：仅清 Info 不一定清除所有隐私数据，需要说明 XMP/附件等范围。
- 验收点：作者、标题、主题等字段被清空；输出可打开。

#### 14.5.7 meta-edit - 修改 PDF 文档信息

- 后端目标：编辑 PDF 标题、作者、主题、关键词等元数据。
- 输入：`file`、`metadata`。
- 输出：`single-file`。
- 目标命令：`set_pdf_info`。
- 实现要点：更新 trailer Info 字典；后续可同步 XMP。
- 错误与限制：字段长度和编码需要校验；敏感信息不写日志。
- 验收点：设置后 `get_pdf_info` 能读回；中文元数据正常。

#### 14.5.8 bookmark - 为PDF添加书签

- 后端目标：为 PDF 添加大纲书签。
- 输入：`file`、`bookmarks`，每个书签包含标题、页码和层级。
- 输出：`single-file`。
- 目标命令：`add_bookmarks`。
- 实现要点：构建 Outlines 树，设置 First/Last/Next/Prev/Parent 和 Dest。
- 错误与限制：空标题、页码越界、循环父级必须拦截。
- 验收点：阅读器侧边栏显示书签；点击跳转正确。

#### 14.5.9 viewer - 查看PDF和文件

- 后端目标：提供本地文件读取能力供预览使用。
- 输入：`file`。
- 输出：文件字节或预览资源。
- 目标命令：`read_pdf_bytes` 或前端现有预览命令。
- 实现要点：只读用户主动选择的本地文件；路径权限必须受 Tauri capability 控制。
- 错误与限制：不处理在线 URL；非 PDF 预览需单独文件类型策略。
- 验收点：本地 PDF 可预览；不存在文件返回 `FILE_READ_ERROR`。

### 14.6 IMAGE_CONV - 图像处理与转换

该模块处理图片格式转换和 PDF 内部图片提取。HEIC 涉及系统依赖，必须显式限制。

#### 14.6.1 heic-to-jpg - HEIC 转 JPG

- 后端目标：把 HEIC 图片转换为 JPG。
- 输入：`file`。
- 输出：`single-file`。
- 目标命令：`heic_to_jpg`。
- 实现要点：依赖 image/libheif 或系统库；需要启动时或执行时检查依赖。
- 错误与限制：缺少 libheif 映射 `DEPENDENCY_MISSING`；第一阶段建议 pending。
- 验收点：有依赖环境下转换成功；无依赖时中文提示明确。

#### 14.6.2 webp-to-jpg - WEBP 转 JPG

- 后端目标：把 WebP 图片转换为 JPG。
- 输入：`file`。
- 输出：`single-file`。
- 目标命令：`webp_to_jpg`。
- 实现要点：使用 image crate 解码 WebP 并保存 JPG；支持透明背景填充策略。
- 错误与限制：透明通道转 JPG 需要默认白底或用户可选背景。
- 验收点：WebP 样本转换成功；损坏文件返回 `FILE_READ_ERROR` 或 `PROCESSING_ERROR`。

#### 14.6.3 img-extract - 提取内部图像

- 后端目标：从 PDF XObject 中提取嵌入图片。
- 输入：`file`。
- 输出：`folder` 或 `multi-file`。
- 目标命令：`extract_images`。
- 实现要点：遍历页面资源和 XObject，识别 Image 子类型，按原格式或可解码格式输出。
- 错误与限制：部分图片使用复杂滤镜或颜色空间，可能无法直接导出。
- 验收点：含图片 PDF 可导出图片列表；无图片时返回空结果提示而非失败。

## 15. 模块级实施顺序建议

后端开发不应按 `toolbox-config.json` 的展示顺序全量铺开，应按稳定性和依赖风险排序：

1. Core 10：`merge`、`split`、`compress`、`rotate`、`delete`、`extract-pages`、`pdf-to-text`、`img-to-pdf`、`watermark`、`page-num`。
2. 低依赖 Advanced：`flatten`、`fill`、`meta-edit`、`meta-remove`、`webp-to-jpg`、`img-extract`。
3. 页面高级处理：`reorder`、`crop`、`resize`、`n-up`、`split-half`、`overlay`。
4. 安全与文档结构：`protect`、`unlock`、`bookmark`、`annotate`、`redact`、`repair`。
5. 生成型工具：`invoice-creator`、`app-creator`、`qr-generator`、`cam-to-pdf`。
6. 外部依赖或高风险转换：Office 转换、PDF 转 Office、`pdf-to-img`、`heic-to-jpg`、`ocr`、`web-to-pdf`、`pdf-to-pdfa`。

每完成一个工具，必须同步：

- `项目治理/04-审计与验收/审计输出/工具矩阵.md`
- `项目治理/04-审计与验收/审计输出/命令矩阵.md`
- `项目治理/04-审计与验收/审计输出/后端能力矩阵.md`
- `项目治理/05-状态与风险/当前状态.md`

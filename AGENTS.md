# PdfToolbox

一个基于 **Rust + Tauri 2.x** 的本地 PDF 处理桌面应用。所有操作在本地完成，无需联网。

## 项目计划与开发前置约束

项目根目录下的 `项目计划/` 是企业级开发约束入口。任何涉及前端、后端、契约、UI、验收或发布的开发任务，都必须先读取对应计划文件，再开始实现。

### 计划目录结构

```
项目计划/
├── PdfToolbox-企业级前后端并行开发总计划.md  # 总体目标、阶段、分工、治理和验收
├── ToolContract-工具契约标准.md              # 工具输入、设置、命令、输出、状态契约
├── CommandContract-Tauri命令契约标准.md      # 前端 invoke、Tauri 参数、返回模式、命令准入
├── ErrorContract-错误模型标准.md             # 错误码、中文提示、恢复策略、隐私规则
├── ContractMigration-契约迁移计划.md         # 旧返回兼容、统一后端返回、adapter 迁移和联调门禁
├── PdfToolbox-现状审计计划.md                # 工具矩阵、命令矩阵、风险矩阵、构建基线模板
├── PdfToolbox-前端UI风格规范.md              # UI 风格、RGB 配色、字号、圆角、按钮、卡片、导航
├── PdfToolbox-前端组件拆分计划.md            # 前端分层、组件职责、props API、迁移顺序、复用边界
├── PdfToolbox-前端需求文档.md                # 首页、详情页、特殊工具、adapter 和统一结果前端需求
├── PdfToolbox-前端状态模型计划.md            # ToolRunState、状态事件、状态转移、重试/重置和详情页状态 hook
├── PdfToolbox-后端需求文档.md                # Tauri 命令、输出、错误、迁移和测试后端需求
├── PdfToolbox-前后端接口统一需求文档.md      # ToolContract、CommandContract、ErrorContract、迁移兼容统一入口
├── PdfToolbox-产品信息架构计划.md            # 首页层级、导航、工具状态、搜索和离线边界
├── PdfToolbox-首页改版计划.md                # 首页组件、Core 快捷区、状态展示、响应式和验收
├── PdfToolbox-详情页改版计划.md              # 三栏工作台、特殊模块、结果和窄屏流程
├── PdfToolbox-交互与可访问性计划.md          # 键盘、焦点、ARIA、动效、小窗口和屏幕阅读器基线
├── PdfToolbox-验证与验收计划.md              # test-assets、Core 10 回归、人工检查和 Go/No-Go
├── PdfToolbox-前后端并行协作计划.md          # 契约冻结、adapter/mock、阻塞、合并和分支门禁
├── PdfToolbox-分阶段验收计划.md              # Sprint 0–5 入口、DoD、回滚和状态回写
├── PdfToolbox-计划完整性审查报告.md          # 当前计划缺口、待确认项、后续应补文档
└── 审计输出/                                # Sprint 0 工具矩阵、命令矩阵、风险矩阵等实际审计结果
```

后续如果新增计划文档（如 `PdfToolbox-前端状态模型计划.md`、`PdfToolbox-详情页改版计划.md` 等），也必须纳入本章节的读取规则。

### 开发前必须读取的文件

开始任何开发前，必须先读取：

1. `State/current.md` — 确认当前 Phase、已完成事项、待办和用户决策
2. `State/pitfalls.md` — 确认已知限制、编译问题、架构风险
3. `项目计划/PdfToolbox-企业级前后端并行开发总计划.md` — 确认当前任务是否符合企业级总计划
4. `项目计划/PdfToolbox-计划完整性审查报告.md` — 确认任务是否属于尚未细分或尚未确认范围

按任务类型额外读取：

| 任务类型 | 必读文件 |
|---------|----------|
| UI/页面/组件/样式 | `项目计划/PdfToolbox-前端UI风格规范.md`，`项目计划/PdfToolbox-前端组件拆分计划.md`，`项目计划/PdfToolbox-交互与可访问性计划.md` |
| 工具配置/工具状态/工具输入输出 | `项目计划/ToolContract-工具契约标准.md` |
| Tauri invoke/命令参数/前后端契约 | `项目计划/ToolContract-工具契约标准.md`，`项目计划/CommandContract-Tauri命令契约标准.md`，`项目计划/ContractMigration-契约迁移计划.md`，`项目计划/PdfToolbox-前后端接口统一需求文档.md`，并检查总计划中的契约先行要求 |
| 错误处理/错误提示/后端错误映射 | `项目计划/ErrorContract-错误模型标准.md` |
| 现状审计/工具矩阵/命令矩阵 | `项目计划/PdfToolbox-现状审计计划.md`，并优先检查 `项目计划/审计输出/` 的最新结果 |
| 首页改版 | `项目计划/PdfToolbox-产品信息架构计划.md`，`项目计划/PdfToolbox-首页改版计划.md`，`项目计划/PdfToolbox-前端UI风格规范.md` 中的首页规范，`项目计划/PdfToolbox-前端组件拆分计划.md` 中的 catalog 拆分计划，`项目计划/PdfToolbox-交互与可访问性计划.md`，以及总计划中的首页方向 |
| 详情页改版 | `项目计划/PdfToolbox-详情页改版计划.md`，`项目计划/PdfToolbox-前端UI风格规范.md` 中的详情页规范，`项目计划/PdfToolbox-前端组件拆分计划.md` 中的 tool-workspace/tool-modules 拆分计划，`项目计划/PdfToolbox-前端需求文档.md`，`项目计划/PdfToolbox-前端状态模型计划.md`，`项目计划/ContractMigration-契约迁移计划.md` 中的统一结果消费规则，`项目计划/PdfToolbox-交互与可访问性计划.md`，以及总计划中的详情页方向 |
| 后端命令/PDF 处理 | `State/pitfalls.md`，`项目计划/PdfToolbox-后端需求文档.md`，`项目计划/CommandContract-Tauri命令契约标准.md`，`项目计划/ContractMigration-契约迁移计划.md`，`项目计划/ErrorContract-错误模型标准.md`，总计划中的后端命令治理计划，Tauri v2 参数命名规则 |
| 测试/验收/发布 | `项目计划/PdfToolbox-验证与验收计划.md`，`项目计划/PdfToolbox-分阶段验收计划.md`，总计划中的测试与质量计划、发布治理计划 |
| 前后端并行/联调/合并 | `项目计划/PdfToolbox-前后端并行协作计划.md`，ToolContract、CommandContract、ErrorContract、ContractMigration 与验证与验收计划 |

### 禁止无计划开发

- 不允许在未读取相关计划文件的情况下直接开发。
- 不允许绕过 ToolContract 直接在组件里硬编码新的工具行为。
- 不允许绕过 UI 风格规范随意新增颜色、字号、圆角、阴影或重复组件。
- 不允许把 pending、paused 或 Experimental 功能伪装成 active 可用功能。
- 不允许实现真实在线工具、云处理、上传、账号、同步或 API 调用能力；第一阶段相关导航只能保留文字入口并标记“规划中”或禁用。
- 不允许为了快速交付复制两个高度相似的 UI 组件；必须先抽象复用组件。

### 计划缺失时的处理

如果任务命中 `PdfToolbox-计划完整性审查报告.md` 中列出的缺口（例如现状审计、CommandContract、ErrorContract、组件 API、状态机事件、分阶段 DoD 等），必须先补计划或向用户确认方案，再开发。

如果用户要求“先不要开发”，只能更新计划、规范、审查报告或状态文件，不得修改 `src/` 或 `src-tauri/` 业务源码。

## 架构说明

### 数据流

```
用户选择文件 (Tauri 原生对话框) → 文件路径传给前端
  → 用户点击处理 → invoke Tauri 命令 (含路径 + 设置参数)
    → Rust 后端处理 (lopdf) → 输出到临时目录 → 返回路径给前端
      → 前端显示完成状态 → 用户打开文件/所在文件夹
```

### 分割功能特殊数据流

```
用户选择分割模式（按页分割/指定页码分割）
  → 用户点击处理 → invoke split_pdf (含 pages_per_group 或 ranges)
    → Rust 后端在 %TEMP%/pdftoolbox/{文件名}_{时间戳}/ 目录下创建多个 PDF
    → 返回 SplitResult { files: [{path, name, pages}], output_dir }
      → 前端显示文件卡片横向轮播 → 点击切换主预览
```

### 配置驱动

工具定义在 `src/toolbox-config.json`，和原来的 web 原型共用同一配置格式。前端根据 `tool.id` 映射到对应的 Tauri 命令。

### 命令映射

`ToolDetailView.tsx` 中的 `CMD_MAP` 将每个工具 ID 映射到 Rust 命令和参数。

### 已实现的 Rust 后端命令

| 命令 | 功能 | PDF 处理库 |
|------|------|-----------|
| `merge_pdfs` | 合并 PDF | lopdf (对象拷贝 + ID 重映射) |
| `split_pdf` | 拆分 PDF（指定页码分组） | lopdf (删除无关页面) |
| `split_pdf_by_pages` | 按页分割 PDF（每 N 页一组） | lopdf (删除无关页面) |
| `compress_pdf` | 压缩 PDF | lopdf (流压缩/解压) |
| `rotate_pages` | 旋转页面（统一角度） | lopdf (修改 Rotate 字典) |
| `rotate_pages_per_page` | 旋转页面（按页独立角度） | lopdf (修改 Rotate 字典) |
| `delete_pages` | 删除页面 | lopdf (delete_pages) |
| `extract_pages` | 提取页面 | lopdf (反向删除) |
| `reorder_pages` | 重排页面 | lopdf (新文档 + 对象拷贝) |
| `add_watermark` | 添加水印 | lopdf (内容流追加) |
| `add_page_numbers` | 添加页码 | lopdf (内容流追加) |
| `pdf_to_text` | 提取文本 | pdf-extract |
| `images_to_pdf` | 图片转 PDF | lopdf + image |
| `crop_pdf` | 裁剪页面 | lopdf (修改 MediaBox) |
| `resize_pdf` | 调整页面大小 | lopdf (修改 MediaBox) |
| `flatten_pdf` | 扁平化 PDF | lopdf (移除 AcroForm) |
| `protect_pdf` | 加密 PDF（RC4 128-bit） | 手动实现 (Algorithm 3.2/3.3/3.4) |
| `protect_pdf_aes` | 加密 PDF（AES-128-CBC，V=4 R=4） | aes + cbc (RustCrypto) |
| `unlock_pdf` | 解密 PDF | lopdf (decrypt) |
| `get_pdf_info` | 读取元数据 | lopdf (trailer Info) |
| `set_pdf_info` | 设置元数据 | lopdf (Info 字典) |
| `heic_to_jpg` | HEIC 转 JPG | image (需 libheif) |
| `webp_to_jpg` | WebP 转 JPG | image |
| `extract_images` | 提取图片 | lopdf (XObject 解析) |

### 未实现/待定功能

- `ocr` 标记为 `status: "paused"`（需要 Tesseract 系统依赖决策）
- `heic_to_jpg` 需要 libheif 系统库
- 加密不支持 AES 模式解密（现有 `unlock_pdf` 使用 lopdf decrypt，仅兼容 RC4）
- Release build 在 Rust 1.92.0 下 `rustls-webpki`/`image-webp` 编译失败（STATUS_STACK_BUFFER_OVERRUN）

## Tauri v2 注意事项

### 命令参数命名

**前端 invoke 传参必须使用 camelCase**，Tauri v2 会自动映射到 Rust 的 snake_case 参数名。

```typescript
// Rust: fn split_pdf_pages(file: String, pages_per_group: u32)
// 前端调用：
await invoke('split_pdf_pages', {
  file: 'path.pdf',
  pagesPerGroup: 2,  // camelCase → Rust pages_per_group
});
```

如果传 snake_case 键名（如 `pages_per_group`），Tauri 会将该键视为额外参数忽略，Rust 端 `Option` 参数收到 `None`，非 `Option` 参数报错 `missing required key`。

所有现有命令的参数名恰好是 camelCase = snake_case 的短词（`file`、`level`、`pages`、`angle`），所以此问题此前未暴露。

### Rust 命令设计

避免一个命令包含多个 `Option` 参数来区分不同模式。应拆分为**独立的 Tauri 命令**，每个命令的参数尽量为必填（非 `Option`），减少反序列化歧义：

```rust
// ❌ 不推荐：多 Option 参数
fn split_pdf(file: String, ranges: Option<String>, pages_per_group: Option<u32>)

// ✅ 推荐：独立命令 + 必填参数
fn split_pdf_pages(file: String, pages_per_group: u32)
fn split_pdf_ranges(file: String, ranges: Option<String>)
```

## 编码规范

### Rust 函数注释

所有 Rust 函数（`pdf_ops.rs` 和 `commands.rs`）必须使用中文 `///` 文档注释说明功能。注释位于 `#[tauri::command]` 属性之前，简要描述函数用途、参数含义和注意事项。

```rust
/// 合并多个 PDF 文件为一个：加载所有 PDF，重映射对象 ID 避免冲突，合并页面树到同一文档
pub fn merge_pdfs(input_paths: &[String], output_path: &str) -> Result<(), String> {

/// 添加页码：支持六种位置（top-left/center/right，bottom-left/center/right），可指定起始数字
#[tauri::command]
pub fn add_page_numbers(
```

- `pdf_ops.rs`：核心处理函数，用 `///` 说明算法和边界情况
- `commands.rs`：Tauri 命令层，用 `///` 说明前端调用时需传入的参数和默认值
- `errors.rs`：错误码、中文提示、可恢复策略映射
- `output.rs`：统一输出路径、输出文件和结果结构
- 测试辅助函数也用 `///` 注释说明用途
- 错误消息使用中文

## 上下文管理

**必须在以下时机将任务状态持久化到 `State/` 目录：**

1. **每 10 轮对话后** — 检查轮次，若超过 10 轮则将当前状态写入 `State/current.md`
2. **用户要求清理上下文（`/compact` 或明确要求）时** — 必须先写状态再允许清理
3. **重要阶段完成后** — 如完成一个 Phase 或修复关键问题

### State/current.md

记录当前对话的工作进度：
- 当前正在进行的任务/Phase
- 已完成的任务列表（含验证结果）
- 待办的下一个任务
- 最近的命令执行结果摘要

### State/pitfalls.md

记录项目中已知的问题和注意事项：
- 编译/运行环境问题（如 Rust 工具链兼容性）
- 功能实现中的已知限制或 bug
- 需要注意的架构决策和技术债务
- 未来需要关注的风险点

写入时应简洁清晰，使用列表而非段落，确保后续对话能快速恢复上下文。

## 附录：技术栈、项目结构、常用命令

本附录是项目基线信息。开发前仍应优先读取 `项目计划/` 和 `State/` 中的当前约束；如果本附录与计划文件冲突，以计划文件和用户最新决策为准。

### 技术栈

- **前端**: React 19 + TypeScript 5.8 + Vite 6 + Tailwind CSS v4 + motion (Framer Motion)
- **后端**: Rust + Tauri 2.11 + `lopdf` (PDF 处理) + `image` (图像处理) + `pdf-extract` (文本提取)
- **桌面**: Tauri 2.x (WebView2), 支持 Windows/macOS/Linux
- **PDF 预览**: `pdfjs-dist`
- **图标**: `lucide-react`
- **规划与状态**: `项目计划/` 保存企业级计划，`State/` 保存当前进度和已知风险

### 项目结构

```
pdftoolbox/
├── src/                       # React 前端
│   ├── App.tsx                # 主页：搜索、分类导航、工具卡片网格
│   ├── ToolDetailView.tsx     # 工具详情页：文件选择 + 设置 + Tauri 命令调用
│   ├── PdfPreview.tsx         # PDF 预览组件
│   ├── types.ts               # Tool/Category 接口定义
│   ├── toolbox-config.json    # 配置驱动：工具定义清单
│   ├── main.tsx               # React 入口
│   └── index.css              # Tailwind 样式
├── src-tauri/                 # Rust 后端
│   ├── src/
│   │   ├── main.rs            # Windows 入口
│   │   ├── lib.rs             # Tauri Builder + 命令注册
│   │   ├── commands.rs        # Tauri 命令处理层
│   │   ├── pdf_ops.rs         # PDF 处理核心 (merge/split/compress/rotate 等)
│   │   ├── errors.rs          # 错误码、中文提示和恢复策略
│   │   └── output.rs          # 统一输出路径和结果结构
│   ├── Cargo.toml             # Rust 依赖
│   ├── tauri.conf.json        # Tauri 窗口/构建配置
│   ├── icons/                 # Tauri 构建图标资源
│   └── capabilities/          # 权限配置 (dialog)
├── 项目计划/                  # 企业级规划、契约、UI 规范、审查报告
│   ├── PdfToolbox-企业级前后端并行开发总计划.md
│   ├── ToolContract-工具契约标准.md
│   ├── CommandContract-Tauri命令契约标准.md
│   ├── ErrorContract-错误模型标准.md
│   ├── ContractMigration-契约迁移计划.md
│   ├── PdfToolbox-现状审计计划.md
│   ├── PdfToolbox-前端UI风格规范.md
│   ├── PdfToolbox-前端组件拆分计划.md
│   ├── PdfToolbox-前端需求文档.md
│   ├── PdfToolbox-前端状态模型计划.md
│   ├── PdfToolbox-后端需求文档.md
│   ├── PdfToolbox-前后端接口统一需求文档.md
│   ├── PdfToolbox-计划完整性审查报告.md
│   └── 审计输出/
├── State/                     # 当前状态和已知风险
│   ├── current.md
│   └── pitfalls.md
├── tasks/                     # 历史任务计划和待办
├── docs/                      # 历史开发文档和 superpowers 规格文档
├── scripts/                   # 辅助脚本
├── vite.config.ts
├── tsconfig.json
├── package.json
└── package-lock.json
```

### 常用命令

```bash
npm run dev          # 启动 Vite 前端开发服务器 (port 3000)
npm run tauri dev    # 启动 Tauri 开发模式 (含前端 + Rust 热重载)
npm run tauri build  # 生产构建，生成安装包 (exe/msi/dmg)
npm run build        # 仅构建前端
npm run lint         # TypeScript 类型检查
```

注意事项：

- 执行任何命令前，先确认当前任务是否允许开发或验证。
- 如果只是规划阶段，不运行构建、开发服务器或 Tauri 开发模式，除非用户明确要求。
- 后端测试优先使用项目当前 Rust 工具链；遇到已知兼容性问题时记录到 `State/pitfalls.md`。

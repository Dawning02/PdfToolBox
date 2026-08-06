# Pitfalls — 已知问题与注意事项

## 编译/运行时问题

### `src-tauri/` 已按干净基线重建
- 用户确认旧 `src-tauri/` 是复制项目时遗留的 debug 文件且已删除，可以重新创建
- 当前已创建新的 Tauri 2 后端基线，并恢复 Tauri 构建必需的 `src-tauri/icons/` 资源
- Core 10 命令和详情页支持命令已注册，`cargo test` 已通过基础单测
- 当前后端仍是基线恢复阶段：缺少样本 PDF 回归，Core 10 不能视为发布级验收完成
- Advanced / Experimental 命令当前多数只注册并返回“规划中/未启用”中文错误，不能在 UI 中伪装为 active 稳定能力

### Rust 1.92.0 与 Tauri 依赖兼容性
- **`open v5.3.5`** crate 在 Rust 1.92.0 下编译失败（STATUS_STACK_BUFFER_OVERRUN）
- 解决：已移除 `tauri-plugin-shell`（唯一依赖 `open` 的 crate），Shell 操作改由 `commands.rs` 中 `std::process::Command` 直接实现
- 如果未来需要恢复 shell 插件，需先确认 `open` crate 有兼容版本

### 样本 PDF 回归尚未建立
- 当前 Rust 单测只覆盖错误映射、输出路径和页码范围解析
- 尚未建立 `test-assets/` 样本 PDF 目录，未完成 Core 10 的真实 PDF 输入/输出回归
- 下一阶段若启用 Core 工具为发布级 active，必须补普通单页、多页、中文文本、扫描件、损坏 PDF 等样本

## 功能限制

### `protect_pdf` 加密安全性
- RC4 模式：使用 PDF 标准 V=2, R=3, RC4 128-bit 加密
- AES 模式：使用 PDF 标准 V=4, R=4, AES-128-CBC 加密（需在 UI 中选择）
- RC4 非安全加密算法，仅提供基础访问控制，推荐使用 AES 模式
- AES 模式需要 PDF 阅读器支持 PDF 2.0 标准（Chrome/Edge/Acrobat DC 均支持）

### `protect_pdf_aes` 注意事项
- AES 加密使用 `aes` + `cbc` crate（RustCrypto）
- 每个对象使用随机 IV（线性同余生成器），PKCS7 填充
- 可设置独立的用户密码和管理密码
- 与 `unlock_pdf`（lopdf decrypt）兼容

### `web_to_pdf` 排版质量有限
- 使用 `ureq` 获取 HTML + LibreOffice 渲染，无 headless 浏览器
- 复杂 JavaScript 页面可能无法正确渲染

### `edit` 工具中文支持说明
- 使用 Type0 / CIDFontType2 + Identity-H 编码写入文本（UTF-16BE hex 格式）
- **不嵌入字体文件**，依靠 PDF 阅读器的字体回退机制
- 现代阅读器（Chrome/Edge/Acrobat/Firefox）均有内置 CJK 回退字体
- 如果 PDF 在缺少 CJK 字体的阅读器中打开，中文可能显示为空白或方块
- 支持 RGB 颜色选择，通过 `r g b rg` 运算符设置文字着色

## 架构决策

### 配置驱动
- 所有工具在 `src/toolbox-config.json` 中定义
- 前端通过 `CMD_MAP`（`ToolDetailView.tsx`）映射到 Rust 命令
- 新增工具流程：config → CMD_MAP → commands.rs → pdf_ops.rs → lib.rs 注册

### Sprint 0 前端入口风险
- `src/toolbox-config.json` 当前共有 55 个工具，仅 `ocr` 显式 `paused`；空状态工具在 `App.tsx` 中会显示并可点击
- 第一阶段已确认只交付 Core 10，非 Core / Experimental 工具必须治理为 `pending/paused` 或计划占位
- `ToolDetailView.tsx` 当前仍显示“常见问题”，后续详情页拆分必须改为不渲染 FAQ 内容，仅保留扩展位
- `split` 当前前端调用 `split_pdf_pages/split_pdf_ranges`，计划文档目标名是 `split_pdf_by_pages/split_pdf_by_ranges`，进入 Sprint 1 前必须冻结命名

### Tauri v2 参数命名
- 前端 `invoke` 必须使用 camelCase 参数名
- Tauri 自动映射到 Rust snake_case
- 示例：`{ pagesPerGroup: 2 }` → Rust `pages_per_group: u32`

### 临时文件管理
- 输出文件存储在 `%TEMP%/pdftoolbox/` 下
- 分割工具额外创建 `{原文件名}_{时间戳}/` 子目录
- 系统自动清理临时目录

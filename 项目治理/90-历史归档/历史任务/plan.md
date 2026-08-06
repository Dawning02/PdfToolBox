# 现有工具增强计划

## 概述

基于之前完成的 56 个工具集成，对 `form-creator`、`edit` 等核心工具进行功能增强：
- **form-creator**：增加多行文本域、下拉选择框、单选按钮组等新字段类型 + 字段属性
- **edit**：增加中文字体嵌入支持、颜色选择
- **其他小增强**：rotate 按页选择、fill 复选框支持、protect AES 升级

## 架构决策

- **表单字段增强**：扩展 `FormFieldDef` 结构体（新增 `options`、`required`、`read_only`、`max_length`、`tooltip`、`radio_group` 字段），保持向后兼容
- **中文字体**：使用 `rust-embed` 打包开源 Noto Sans SC 字体（约 4MB），通过 CIDFont 嵌入 PDF
- **单选按钮**：PDF AcroForm 规范中的 Btn+Ff=32768 多 Kids 模式
- **兼容性**：所有新字段保持 `NeedAppearances=true`，依赖阅读器自动生成外观流
- **逐步发布**：每个字段类型作为独立垂直切片完成（后端 + 前端 + 测试）

## 依赖图

```
Phase 1: FormCreator 基础扩展（结构体 + 前端的字段类型下拉）
    │
    ├── Task 1.1: FormFieldDef 结构体扩展
    │       │
    │       ├── Task 1.2: 多行文本域 (TextArea) ─── 后端 Tx+Ff=4096 + 前端
    │       ├── Task 1.3: 下拉选择框 (Choice) ───── 后端 Ch + 选项列表 + 前端
    │       ├── Task 1.4: 单选按钮组 (Radio) ────── 后端 Btn+Ff=32768 + Kids + 前端
    │       ├── Task 1.5: 字段属性（必填/只读等）── 后端 Ff bits + 前端
    │       └── Task 1.6: 在已有 PDF 上叠加表单 ── 后端修改 + 前端
    │
    ├── Checkpoint: 所有 form-creator 增强完成
    │
Phase 2: Edit 工具增强
    │
    ├── Task 2.1: 中文字体嵌入 ──── 打包字体 + CIDFont 构建 + 前端字体选择
    └── Task 2.2: 颜色选择 + 多段文本 ── 前端 UI + 后端参数扩展
    │
    ├── Checkpoint: Edit 增强完成
    │
Phase 3: 其他小增强
    ├── Task 3.1: Rotate 按页选择角度 ── 前端 UI 增强
    ├── Task 3.2: Fill 支持复选框/单选填充
    └── Task 3.3: Protect AES 加密升级
```

---

## Phase 1: Form Creator 字段类型增强

### Task 1.1 — 扩展 FormFieldDef 结构体和前端的字段类型基础

**描述：** 扩展 `FormFieldDef` 结构体，新增 `options`、`required`、`read_only`、`max_length`、`tooltip`、`radio_group` 字段。更新前端 `FormCreatorSettings` 的类型定义和字段映射。**仅做数据层扩展，不改变生成逻辑。**

**验收标准：**
- [ ] `FormFieldDef` 新增字段均为 `Option` 类型，向后兼容
- [ ] 前端 `FormFieldItem` 接口同步新增对应字段
- [ ] `updateFields` 的 `snake_case` 映射包含新字段
- [ ] 现有测试全部通过，无需修改

**验证：**
- [ ] `cargo test test_create_form_pdf_text_fields test_create_form_pdf_checkbox test_create_form_pdf_multi_page test_create_form_pdf_empty_fields`
- [ ] `npx tsc --noEmit`
- [ ] 所有 4 个现有 form-creator 测试通过

**依赖：** 无

**文件修改：**
- `src-tauri/src/pdf_ops.rs` — 修改 `FormFieldDef` 结构体（~3378行）
- `src/ToolDetailView.tsx` — 修改 `FormFieldItem` 接口 + `updateFields` 映射（~2587行）

**预估范围：** 小（2 个文件）

---

### Task 1.2 — 多行文本域 (TextArea) 字段类型

**描述：** 实现多行文本输入框字段类型。后端在 `create_form_pdf` 中处理 `field_type == "textarea"` 时设置 `FT=Tx` + `Ff` 位 12（4096）标记多行。前端在字段类型下拉中增加「多行文本域」选项。

**验收标准：**
- [ ] 多行文本域生成 PDF 后，在阅读器中可输入多行文本
- [ ] Widget 字典中 `Ff` 包含 4096 位标记
- [ ] 前端可添加/编辑多行文本域字段
- [ ] 前端可为多行文本域设置默认值

**验证：**
- [ ] 新增测试 `test_create_form_pdf_textarea`：验证 `Ff & 4096 != 0`
- [ ] `cargo test test_create_form_pdf_textarea`
- [ ] 手动测试：生成 PDF 在 Acrobat/Chrome 中打开可输入多行

**依赖：** Task 1.1

**文件修改：**
- `src-tauri/src/pdf_ops.rs` — `create_form_pdf()` 的 match 分支
- `src/ToolDetailView.tsx` — 字段类型下拉加 `textarea` 选项

**预估范围：** 小（2 个文件）

---

### Task 1.3 — 下拉选择框 (Choice/Dropdown) 字段类型

**描述：** 实现下拉选择框字段类型。后端处理 `field_type == "choice"` 时设置 `FT=Ch`，将 `options` 列表写入 `/Opt` 数组。前端在字段类型下拉中增加「下拉选择框」选项，并为 choice 类型显示「选项列表」编辑器（可添加/删除/排序选项）。

**验收标准：**
- [ ] 下拉框生成 PDF 后，在阅读器中可展开选择预先定义的选项
- [ ] Widget 字典中包含 `/Opt` 数组
- [ ] 前端可管理选项列表（添加、删除、排序）
- [ ] 选项列表为空时返回错误

**验证：**
- [ ] 新增测试 `test_create_form_pdf_choice`：验证 `FT=Ch` + `Opt` 数组内容
- [ ] `cargo test test_create_form_pdf_choice`
- [ ] 手动测试：生成 PDF 打开后可下拉选择

**依赖：** Task 1.1

**文件修改：**
- `src-tauri/src/pdf_ops.rs` — `create_form_pdf()` 新增 choice 分支
- `src/ToolDetailView.tsx` — 字段类型下拉加 `choice` + 选项列表 UI

**预估范围：** 中（2 个文件）

---

### Task 1.4 — 单选按钮组 (Radio Button) 字段类型

**描述：** 实现单选按钮组。这是 PDF AcroForm 中最复杂的字段类型：一个父 Field（`FT=Btn, Ff=32768`）包含多个 Kids，每个 Kid 是一个 Widget 注释，对应不同的选择值。前端需要分组管理（相同的 `radio_group` 名称的字段归为一组）。

**验收标准：**
- [ ] 同一组的单选按钮在阅读器中互斥选择
- [ ] 父 Field 字典设 `FT=Btn`、`Ff=32768`
- [ ] 每个选项对应一个 Kid Widget，`Rect` 位置不同，`AS` 状态正确
- [ ] 前端可选择/管理同一组的多个选项按钮
- [ ] 无选项时返回错误

**验证：**
- [ ] 新增测试 `test_create_form_pdf_radio`：验证父字段 Ff=32768 + Kids 数量
- [ ] `cargo test test_create_form_pdf_radio`
- [ ] 手动测试：生成 PDF 打开后单选按钮互斥工作

**依赖：** Task 1.1

**文件修改：**
- `src-tauri/src/pdf_ops.rs` — `create_form_pdf()` 新增 radio 分支（组+Kids 逻辑）
- `src/ToolDetailView.tsx` — 字段类型下拉加 `radio` + 选项管理 UI + radio_group 设置

**预估范围：** 中-大（2 个文件，但逻辑较复杂）

---

### Task 1.5 — 字段属性（必填/只读/最大长度/提示文本）

**描述：** 为文本类字段增加必填（`Ff` bit 1 = 2）、只读（`Ff` bit 0 = 1）、最大长度（`MaxLen` 键）、提示文本（`TU` 键）属性。前端为文本/多行文本字段显示额外属性开关和输入框。

**验收标准：**
- [ ] 必填字段在 `Ff` 中设 bit 1 = 2
- [ ] 只读字段在 `Ff` 中设 bit 0 = 1
- [ ] 设置最大长度后，`MaxLen` 键存在且值正确
- [ ] 提示文本写入 `TU` 键
- [ ] 多个属性可组合设置
- [ ] 前端 UI 显示复选框/输入框控制这些属性

**验证：**
- [ ] 新增测试 `test_create_form_pdf_properties`：验证 Ff 位 + MaxLen + TU
- [ ] `cargo test test_create_form_pdf_properties`
- [ ] 手动测试：生成 PDF 打开后验证属性生效

**依赖：** Task 1.1

**文件修改：**
- `src-tauri/src/pdf_ops.rs` — `create_form_pdf()` 各分支中增加 Ff/MaxLen/TU 设置
- `src/ToolDetailView.tsx` — 字段编辑器中增加属性控制 UI

**预估范围：** 中（2 个文件）

---

### Task 1.6 — 在已有 PDF 上叠加表单字段

**描述：** 当前 `create_form_pdf` 只能创建空白 PDF。新增一个 `create_form_overlay` 函数（和对应的 Tauri 命令），在用户上传的 PDF 文件基础上叠加表单字段 Widget 注释，保留原有内容。

**验收标准：**
- [ ] 可选择已有 PDF 作为背景
- [ ] 表单字段叠加到指定页面，保留原 PDF 内容
- [ ] 字段 Widget 注释添加到页面的 `/Annots` 数组
- [ ] AcroForm 字典正确设置到 Catalog
- [ ] 空白 PDF 创建模式继续可用

**验证：**
- [ ] 新增测试 `test_create_form_overlay`：验证叠加后原内容保留
- [ ] `cargo test test_create_form_overlay`
- [ ] 手动测试：选择带内容的 PDF，添加字段后打开验证

**依赖：** Task 1.1 - 1.5

**文件修改：**
- `src-tauri/src/pdf_ops.rs` — 新增 `create_form_overlay()` 函数
- `src-tauri/src/commands.rs` — 新增 `create_form_overlay` 命令
- `src-tauri/src/lib.rs` — 注册新命令
- `src/ToolDetailView.tsx` — CMD_MAP 新增 `form-overlay` 条目 + 文件选择

**预估范围：** 中（4 个文件）

---

### Checkpoint: Form Creator 增强完成
- [ ] `cargo test` 全部通过（含新增测试）
- [ ] `npx tsc --noEmit` 类型检查通过
- [ ] `npm run build` 构建成功
- [ ] 所有 4 种字段类型（text/textarea/choice/radio）均可生成和使用
- [ ] 字段属性（必填/只读/最大长度/提示文本）正常工作
- [ ] 可在已有 PDF 上叠加字段

---

## Phase 2: Edit 工具增强

### Task 2.1 — 中文字体嵌入支持

**描述：** 当前 `edit_pdf_add_text` 只支持 Helvetica（拉丁字体）。新增字体嵌入能力：打包 Noto Sans SC Regular 字体（开源中文字体，约 4MB）作为 Tauri 资源，在编辑 PDF 时嵌入为 CIDFont Type0 字体，使中文文本正确渲染。

**字体嵌入方案（lopdf）：**
- 读取 TTF 文件 → 创建 FontDescriptor（Ascent/Descent/CapHeight/StemV/字体矩形）
- 创建 CIDFont 字典（Subtype=CIDFontType0, BaseFont=NotoSansSC, CIDSystemInfo）
- 创建 Type0 字体字典（Subtype=Type0, BaseFont=NotoSansSC, Encoding=Identity-H, DescendantFonts）
- 将字体流（含 TTF 数据）嵌入 PDF 对象
- 内容流中引用嵌入字体名称

**验收标准：**
- [ ] 打包的字体文件可被 Rust 后端读取
- [ ] 中文文本被正确添加到 PDF 页面
- [ ] 使用嵌入字体渲染，不依赖系统字体
- [ ] 前端编辑工具增加「字体」选项（Helvetica / Noto Sans SC）
- [ ] 向后兼容：不指定字体时默认 Helvetica

**验证：**
- [ ] 新增测试 `test_edit_add_text_chinese`：验证中文文本写入
- [ ] `cargo test test_edit_add_text_chinese`
- [ ] 手动测试：添加中文文本后打开 PDF 查看中文渲染正确

**依赖：** 无

**文件修改：**
- `src-tauri/Cargo.toml` — 添加 `rust-embed = "8"`
- `src-tauri/build.rs` — （如需要）嵌入字体资源
- `src-tauri/src/pdf_ops.rs` — 新增字体嵌入逻辑 + 修改 `edit_pdf_add_text` 支持 font_name 参数
- `src-tauri/src/commands.rs` — 更新 `edit_pdf_add_text` 命令参数
- `src/ToolDetailView.tsx` — 编辑 UI 增加字体选择下拉

**预估范围：** 中-大（5 个文件）

**注意：** 字体文件（NotoSansSC-Regular.otf）需要下载并放置到 `src-tauri/resources/fonts/` 目录。Noto Sans SC 是 SIL Open Font 许可证，可自由分发。

---

### Task 2.2 — 文字颜色选择 + 多段文本

**描述**：在 `edit_pdf_add_text` 中添加颜色参数（RGB），前端增加颜色选择器。同时支持在一次操作中添加多段文本（不同位置/内容）。

**验收标准：**
- [ ] 支持设置文字颜色（RGB 色值，前端用 color picker）
- [ ] 内容流中使用 `rg` 操作符设置颜色
- [ ] 多段文本：前端可添加多个文本项，每个有独立的内容/位置/字号/颜色
- [ ] 向后兼容：不指定颜色时默认黑色

**验证：**
- [ ] 新增测试 `test_edit_add_text_color` 验证颜色设置
- [ ] `cargo test test_edit_add_text_color`
- [ ] 手动测试：设置不同颜色文本，PDF 中渲染正确

**依赖：** Task 2.1（字体支持）

**文件修改：**
- `src-tauri/src/pdf_ops.rs` — `edit_pdf_add_text` 添加 color + 多段文本支持
- `src-tauri/src/commands.rs` — 更新命令参数
- `src/ToolDetailView.tsx` — 编辑 UI 增加颜色选择器 + 多段文本列表

**预估范围：** 中（3 个文件）

---

### Checkpoint: Edit 增强完成
- [ ] `cargo test` 全部通过
- [ ] `npx tsc --noEmit` 类型检查通过
- [ ] `npm run build` 构建成功
- [ ] 中文文本在 PDF 中正确渲染
- [ ] 文字颜色选择器可用
- [ ] 多段文本可一次添加

---

## Phase 3: 其他小增强

### Task 3.1 — Rotate 按页选择角度

**描述：** 当前 rotate 工具在 `handleProcess` 中使用全局 `docRotationAngle`（单角度选择器）。增强为：每页可选择不同旋转角度，支持批量设置。复用 CMD_MAP 的 `rotate_pages` 命令（已支持 `pages` 参数指定页码范围）。

**验收标准：**
- [ ] 前端显示页面列表，每页可选不同角度
- [ ] 可选择「全部页面」统一角度
- [ ] 调用 `rotate_pages` 命令时正确传递 `pages` 和 `angle` 参数
- [ ] 支持 0°/90°/180°/270°

**验证：**
- [ ] 手动测试：多页 PDF，不同页设置不同角度
- [ ] `cargo test test_rotate_cumulative` 通过

**依赖：** 无

**文件修改：**
- `src/ToolDetailView.tsx` — rotate 的 handleProcess 分支 + 新增页面角度选择 UI

**预估范围：** 小（1 个文件）

---

### Task 3.2 — Fill 支持复选框/单选按钮填充

**描述：** 当前 `fill_pdf_form` 只能填充文本字段的 `/V` 值。增强为：遇到 `Btn` 类型字段时，值为 `"true"`/`"yes"`/`"1"` 则设置 `/V=/Yes` 和 `/AS=/Yes`（选中），其他值设为 `/Off`（未选中）。

**验收标准：**
- [ ] 文本字段填充（现有逻辑）保持不变
- [ ] 复选框字段：值为 `"true"` 时设为选中状态
- [ ] 单选按钮字段：正确设置选中选项的 `/AS` 和 `/V`
- [ ] 前端 UI 提示支持复选框值

**验证：**
- [ ] 新增测试 `test_fill_pdf_form_checkbox`
- [ ] `cargo test test_fill_pdf_form_checkbox`
- [ ] 手动测试：生成含复选框的 PDF，填充后打开验证

**依赖：** 无

**文件修改：**
- `src-tauri/src/pdf_ops.rs` — `fill_pdf_form()` 中增加 Btn 处理分支
- `src/ToolDetailView.tsx` — FillFormSettings 中增加复选框值提示

**预估范围：** 小（2 个文件）

---

### Task 3.3 — Protect AES 加密升级

**描述：** 当前 `protect_pdf` 使用 RC4 128-bit 加密（V=2, R=3），安全性有限。升级到 AES-128（V=4, R=4）加密，使用 lopdf 的 `AES-128` 加密处理。

**注意：** 需要检查 lopdf 版本对 AES 加密的支持程度。如果 lopdf 0.35 的加密模块不支持 AES，则保持 RC4 并添加文档说明。

**验收标准：**
- [ ] 尝试启用 AES-128 加密（V=4, R=4）
- [ ] 如果 lopdf 不支持，保持现有 RC4 并记录限制
- [ ] 无论哪种情况，加密后的 PDF 可用 `unlock_pdf` 解密
- [ ] 测试覆盖两种加密路径

**验证：**
- [ ] `cargo test test_protect_roundtrip`（当前此测试失败，需修复或跳过）
- [ ] 手动测试：加密 PDF，用密码打开

**依赖：** 无

**文件修改：**
- `src-tauri/src/pdf_ops.rs` — `protect_pdf()` 加密参数修改

**预估范围：** 小（1 个文件）

---

### Checkpoint: 全部增强完成
- [ ] `cargo test` 全部通过（至少 58/58 测试）
- [ ] `npx tsc --noEmit` 类型检查通过
- [ ] `npm run build` 构建成功
- [ ] `npm run tauri build` 生产构建成功
- [ ] 更新 `项目治理/05-状态与风险/当前状态.md` 和 `项目治理/05-状态与风险/风险与注意事项.md`

---

## Risks and Mitigations

| 风险 | 影响 | 缓解 |
|------|------|------|
| 中文字体文件较大（~4MB） | 安装包体积增加 | Noto Sans SC 可压缩为 woff2；或仅打包为可选下载资源 |
| lopdf 对 AES 加密支持有限 | AES 升级可能不可行 | 提前验证；如不支持则保持 RC4 并记录限制 |
| 单选按钮 PDF 规范较复杂 | 实现可能有 edge case | 参考 PDF 规范 ISO 32000 的 12.7.4.2.5 节；先用 NeedAppearances |
| 已有 PDF 叠加字段时，字体资源可能冲突 | 新字体可能不渲染 | 使用 PDF 标准 14 字体确保兼容性 |

## 开放问题

1. **中文字体**：是打包 Noto Sans SC 完整字体（~4MB），还是使用更小的字体如文泉驿微米黑（~2MB），或者使用 woff2 压缩版？需要用户确认。
2. **AES 加密**：需要先验证 `lopdf 0.35` 是否支持 AES 加密。如果不支持，是否有替代方案（如 `pdf` crate）？
3. **已有 PDF 叠加模式**：是创建新的独立工具 `form-overlay`，还是合并到 `form-creator` 中通过「空白创建」/「叠加创建」模式切换？

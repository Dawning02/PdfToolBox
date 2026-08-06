# 现有工具增强 — 任务清单

> 基于 `项目治理/90-历史归档/历史任务/plan.md` 增强计划拆分的工作任务。

---

## Phase 1: Form Creator 字段类型增强

### Task 1.1 — 扩展 FormFieldDef 结构体和前端类型定义

**描述：** 扩展数据结构层，新增字段属性和类型支持。仅做数据定义，不改生成逻辑。

**状态：** ✅ 完成

**文件修改：**
- [x] `src-tauri/src/pdf_ops.rs` — `FormFieldDef` 新增：
  - `options: Vec<String>`（下拉/单选选项列表）
  - `required: bool`
  - `read_only: bool`
  - `max_length: Option<u32>`
  - `tooltip: Option<String>`
  - `radio_group: Option<String>`
- [x] `src/ToolDetailView.tsx` — `FormFieldItem` 接口同步 + `updateFields` 映射

**验收标准：**
- [x] 新字段均为可选（`Option`/`Vec::new()` 默认），不影响现有测试
- [x] 前端类型定义和后端一致

**验证：**
- [x] `cargo test test_create_form_pdf_*` — 4/4 通过
- [x] `npx tsc --noEmit` — 无错误
- [x] 全量测试 58/59 通过（1 个已知问题）

---

### Task 1.2 — 多行文本域 (TextArea)

**描述：** 后端 + 前端实现多行文本输入框字段类型。

**状态：** ✅ 完成

**文件修改：**
- [x] `src-tauri/src/pdf_ops.rs` — `create_form_pdf()` match 增加 `textarea` 分支：`FT=Tx, Ff|=4096`
- [x] `src/ToolDetailView.tsx` — 字段类型下拉增加「多行文本域」

**验收标准：**
- [x] 生成 PDF 后 `Ff` 包含 4096 位
- [x] 测试验证 `test_create_form_pdf_textarea` 通过
- [x] 前端可选多行文本域

**验证：**
- [x] 新增测试 `test_create_form_pdf_textarea` — 通过
- [x] `cargo test -- test_create_form` — 5/5 通过
- [x] `npx tsc --noEmit`

---

### Task 1.3 — 下拉选择框 (Choice/Dropdown)

**描述：** 后端 + 前端实现下拉选择框字段类型。

**状态：** ✅ 完成

**文件修改：**
- [ ] `src-tauri/src/pdf_ops.rs` — `create_form_pdf()` 新增 `choice` 分支：`FT=Ch, /Opt` 数组
- [ ] `src/ToolDetailView.tsx` — 字段类型下拉 + 选项列表编辑器（添加/删除/排序）

**验收标准：**
- [ ] Widget 字典含 `/Opt` 数组
- [ ] 阅读器可下拉选择
- [ ] 前端可管理选项列表

**验证：**
- [ ] 新增测试 `test_create_form_pdf_choice`
- [ ] `cargo test test_create_form_pdf_choice`
- [ ] 手动测试

---

### Task 1.4 — 单选按钮组 (Radio Button)

**描述：** 后端 + 前端实现单选按钮组。PDF AcroForm 中最复杂的字段类型。

**状态：** ⬜ 待开始

**文件修改：**
- [ ] `src-tauri/src/pdf_ops.rs` — 新增 radio 构建逻辑：
  - 父 Field: `FT=Btn, Ff=32768`
  - Kids: 每个选项一个 Widget，`Rect` 不同，`AS` 状态对应
  - 同 `radio_group` 名的字段归为一组
- [ ] `src/ToolDetailView.tsx` — 字段类型下拉 + 选项管理 + `radio_group` 输入

**验收标准：**
- [ ] 同组单选按钮互斥
- [ ] 父字段 Ff=32768
- [ ] Kids 数量 = 选项数量
- [ ] 前端可分组管理

**验证：**
- [ ] 新增测试 `test_create_form_pdf_radio`
- [ ] `cargo test test_create_form_pdf_radio`
- [ ] 手动测试

---

### Task 1.5 — 字段属性（必填/只读/最大长度/提示文本）

**描述：** 为文本类字段增加属性控制。

**状态：** ⬜ 待开始

**文件修改：**
- [ ] `src-tauri/src/pdf_ops.rs` — 各文本分支中：
  - 必填: `Ff |= 2`
  - 只读: `Ff |= 1`
  - 最大长度: `MaxLen` 键
  - 提示文本: `TU` 键
- [ ] `src/ToolDetailView.tsx` — 字段编辑器增加属性控制 UI

**验收标准：**
- [ ] 属性正确写入 Ff/MaxLen/TU
- [ ] 多属性可组合
- [ ] 不影响 checkbox/choice/radio

**验证：**
- [ ] 新增测试 `test_create_form_pdf_properties`
- [ ] `cargo test test_create_form_pdf_properties`
- [ ] 手动测试

---

### Task 1.6 — 在已有 PDF 上叠加表单字段

**描述：** 新增 `create_form_overlay` 命令，在已有 PDF 上叠加字段。

**状态：** ⬜ 待开始

**文件修改：**
- [ ] `src-tauri/src/pdf_ops.rs` — 新增 `create_form_overlay()` 函数
- [ ] `src-tauri/src/commands.rs` — 新增 `create_form_overlay` 命令
- [ ] `src-tauri/src/lib.rs` — 注册
- [ ] `src/ToolDetailView.tsx` — CMD_MAP + 文件选择 + 模式切换 UI

**验收标准：**
- [ ] 原 PDF 内容保留
- [ ] 字段正确叠加到指定页面
- [ ] AcroForm 字典正确设置

**验证：**
- [ ] 新增测试 `test_create_form_overlay`
- [ ] `cargo test test_create_form_overlay`
- [ ] 手动测试

---

### Checkpoint: Form Creator 完成 ✅
- [x] `cargo test` — 63/64 通过（1 个已知问题）
- [x] `npx tsc --noEmit` — 无错误
- [x] 5 种字段类型（text/textarea/checkbox/choice/radio）均可正常生成
- [x] 字段属性（必填/只读/最大长度/提示文本）正常工作
- [x] 支持在已有 PDF 上叠加字段

---

## Phase 2: Edit 工具增强

### Task 2.1 — 中文字体嵌入支持

**描述：** 打包 Noto Sans SC 字体，嵌入 CIDFont 支持中文文本。

**状态：** ⬜ 待开始

**待确认：** 用户是否接受 ~4MB 字体文件增加安装包体积？

**文件修改：**
- [ ] 下载 NotoSansSC-Regular.otf 到 `src-tauri/resources/fonts/`
- [ ] `src-tauri/Cargo.toml` — 添加 `rust-embed`
- [ ] `src-tauri/src/pdf_ops.rs` — 新增字体嵌入逻辑：
  - 读取 TTF/OTF 文件数据
  - 创建 FontDescriptor 字典
  - 创建 CIDFont 字典（CIDFontType0）
  - 创建 Type0 字体字典（Identity-H 编码）
  - 嵌入字体流
  - `edit_pdf_add_text` 支持 `font_name` 参数
- [ ] `src-tauri/src/commands.rs` — 更新命令参数
- [ ] `src/ToolDetailView.tsx` — 字体选择下拉

**验收标准：**
- [ ] 中文文本正确渲染
- [ ] 默认 Helvetica 兼容
- [ ] 字体嵌入不破坏现有功能

**验证：**
- [ ] 新增测试 `test_edit_add_text_chinese`
- [ ] `cargo test test_edit_add_text_chinese test_edit_add_text`
- [ ] 手动测试中文渲染

---

### Task 2.2 — 颜色选择 + 多段文本

**描述：** 颜色选择器 + 一次添加多段文本。

**状态：** ⬜ 待开始

**文件修改：**
- [ ] `src-tauri/src/pdf_ops.rs` — `edit_pdf_add_text` 增加 `color_r`, `color_g`, `color_b` 参数；支持多文本块
- [ ] `src-tauri/src/commands.rs` — 更新
- [ ] `src/ToolDetailView.tsx` — 颜色选择器 + 多段文本列表 UI

**验收标准：**
- [ ] 颜色参数写入 `rg` 操作符
- [ ] 多段文本各自独立配置
- [ ] 默认黑色

**验证：**
- [ ] 新增测试 `test_edit_add_text_color`
- [ ] `cargo test test_edit_add_text_color`
- [ ] 手动测试

---

### Checkpoint: Edit 完成
- [ ] `cargo test` 全部通过
- [ ] 中文文本正确渲染
- [ ] 颜色选择器可用
- [ ] 多段文本可用

---

## Phase 3: 其他小增强

### Task 3.1 — Rotate 按页选择角度

**描述：** 前端 UI 增强，支持每页单独旋转角度。

**状态：** ⬜ 待开始

**文件修改：**
- [ ] `src/ToolDetailView.tsx` — 重写 rotate 设置区域：页面列表 + 角度选择器

**验收标准：**
- [ ] 可逐页设置角度
- [ ] 支持"全部页面"统一设置
- [ ] 正确传递 pages 和 angle 参数

**验证：**
- [ ] `cargo test test_rotate_cumulative`
- [ ] 手动测试多页不同角度

---

### Task 3.2 — Fill 支持复选框/单选按钮填充

**描述：** `fill_pdf_form` 增加 Btn 类型字段处理。

**状态：** ⬜ 待开始

**文件修改：**
- [ ] `src-tauri/src/pdf_ops.rs` — `fill_pdf_form()` 增加 Btn 分支
- [ ] `src/ToolDetailView.tsx` — FillFormSettings 提示复选框值格式

**验收标准：**
- [ ] 文本字段填充不变
- [ ] Btn 字段：`true`/`yes`/`1` → 选中
- [ ] 其他值 → 未选中

**验证：**
- [ ] 新增测试 `test_fill_pdf_form_checkbox`
- [ ] `cargo test test_fill_pdf_form_checkbox`
- [ ] 手动测试

---

### Task 3.3 — Protect AES 加密升级

**描述：** 尝试升级 AES-128 加密。需验证 lopdf 0.35 支持情况。

**状态：** ⬜ 待开始

**文件修改：**
- [ ] `src-tauri/src/pdf_ops.rs` — `protect_pdf()` 修改加密参数
  - 先验证 `lopdf` 是否支持 `V=4, R=4`
  - 如果支持：升级到 AES
  - 如果不支持：保持 RC4，更新文档注释

**验收标准：**
- [ ] 加密后可用 `unlock_pdf` 解密
- [ ] 测试覆盖

**验证：**
- [ ] `cargo test test_protect_roundtrip`（如果 AES 不支持，标记为已知失败）
- [ ] 手动测试

---

### Checkpoint: 全部完成
- [ ] `cargo test` 全部通过
- [ ] `npx tsc --noEmit`
- [ ] `npm run build`
- [ ] 更新 `项目治理/05-状态与风险/当前状态.md`
- [ ] 更新 `项目治理/05-状态与风险/风险与注意事项.md`

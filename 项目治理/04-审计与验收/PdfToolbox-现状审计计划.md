# PdfToolbox 现状审计计划

> 状态：草案
> 日期：2026-07-19
> 对应阶段：Sprint 0 企业级基线审计
> 范围：工具清单、前端入口、Tauri 命令、Rust 后端、构建基线、风险矩阵
> 约束：本计划只定义审计方法和输出模板，不修改源码

## 1. 审计目标

现状审计用于回答：当前 PdfToolbox 到底哪些功能真实可用，哪些只是入口存在，哪些存在后端风险，哪些必须暂停。

审计完成后必须产出：

- 工具矩阵。
- 命令矩阵。
- 前端入口矩阵。
- 后端能力矩阵。
- 构建基线记录。
- 风险矩阵。
- 待用户决策清单。

## 2. 审计输入文件

审计前必须读取：

- `项目治理/05-状态与风险/当前状态.md`
- `项目治理/05-状态与风险/风险与注意事项.md`
- `项目治理/03-执行与协作/PdfToolbox-企业级前后端并行开发总计划.md`
- `项目治理/02-后端与契约/ToolContract-工具契约标准.md`
- `项目治理/02-后端与契约/CommandContract-Tauri命令契约标准.md`
- `项目治理/02-后端与契约/ErrorContract-错误模型标准.md`
- `src/toolbox-config.json`
- `src/types.ts`
- `src/App.tsx`
- `src/ToolDetailView.tsx`
- `src/PdfPreview.tsx`
- `src-tauri/src/lib.rs`
- `src-tauri/src/commands.rs`
- `src-tauri/src/pdf_ops.rs`
- `src-tauri/Cargo.toml`
- `package.json`

如果 `src-tauri/` 当前缺失或被删除，必须在审计报告中记录为阻塞风险，不得假设后端可用。

## 3. 审计输出位置

建议输出到：

```text
项目治理/04-审计与验收/审计输出/
├── 工具矩阵.md
├── 命令矩阵.md
├── 前端入口矩阵.md
├── 后端能力矩阵.md
├── 构建基线.md
└── 风险矩阵.md
```

如果暂时不创建子目录，也可以先把审计结果追加到本文件的“审计结果”章节。

## 4. 工具矩阵模板

工具矩阵用于核对 `toolbox-config.json`、ToolContract、前端入口和后端命令是否一致。

| 字段 | 含义 |
|------|------|
| `toolId` | 工具唯一 ID，必须与配置一致 |
| `name` | 中文工具名 |
| `category` | 工具分类 |
| `configStatus` | 配置中的状态：active/pending/paused/experimental/空 |
| `plannedTier` | 规划层级：core/advanced/experimental |
| `inputMode` | 输入模式 |
| `outputMode` | 输出模式 |
| `previewMode` | 预览模式 |
| `frontendEntry` | 前端是否有入口 |
| `settingsUI` | 是否有设置 UI |
| `cmdMapEntry` | `CMD_MAP` 是否有映射 |
| `tauriCommand` | 对应 Tauri 命令 |
| `backendRegistered` | 后端是否注册 |
| `backendImplemented` | 后端是否实现 |
| `sampleTest` | 是否有样本验证 |
| `riskLevel` | low/medium/high |
| `decision` | keep/fix/hide/pause/needs-user |

模板：

| toolId | name | category | configStatus | plannedTier | inputMode | outputMode | previewMode | frontendEntry | settingsUI | cmdMapEntry | tauriCommand | backendRegistered | backendImplemented | sampleTest | riskLevel | decision |
|--------|------|----------|--------------|-------------|-----------|------------|-------------|---------------|------------|-------------|--------------|-------------------|--------------------|------------|-----------|----------|
| merge | PDF合并 | BASICS | active | core | multi-file | single-file | pdf | 待审计 | 待审计 | 待审计 | merge_pdfs | 待审计 | 待审计 | 待审计 | low | 待定 |

## 5. 命令矩阵模板

命令矩阵用于核对 Tauri 命令注册、参数、返回、错误和前端调用是否一致。

| 字段 | 含义 |
|------|------|
| `commandName` | Tauri command 名称 |
| `frontendToolIds` | 调用该命令的工具 ID |
| `frontendArgs` | 前端传参字段 |
| `rustArgs` | Rust 参数字段 |
| `camelCaseRisk` | 是否存在 camelCase/snake_case 风险 |
| `returnType` | 当前返回类型 |
| `targetReturnType` | 目标返回类型 |
| `registeredInLib` | 是否在 Tauri builder 注册 |
| `commandFunction` | `commands.rs` 函数 |
| `coreFunction` | `pdf_ops.rs` 函数 |
| `errorStyle` | 当前错误风格 |
| `targetErrorCode` | 目标错误码 |
| `sampleRequired` | 是否需要样本 |
| `status` | ok/fix/missing/pause |

模板：

| commandName | frontendToolIds | frontendArgs | rustArgs | camelCaseRisk | returnType | targetReturnType | registeredInLib | commandFunction | coreFunction | errorStyle | targetErrorCode | sampleRequired | status |
|-------------|-----------------|--------------|----------|---------------|------------|------------------|-----------------|-----------------|--------------|------------|-----------------|----------------|--------|
| merge_pdfs | merge | files | files | low | String | ToolRunResponse | 待审计 | merge_pdfs | merge_pdfs | 待审计 | PROCESSING_ERROR | 是 | 待审计 |

## 6. 前端入口审计模板

前端入口审计用于定位 UI 与工具状态是否一致。

| 字段 | 含义 |
|------|------|
| `toolId` | 工具 ID |
| `visibleInCatalog` | 是否在首页显示 |
| `clickable` | 是否可点击 |
| `disabledReason` | 禁用原因 |
| `routeOrState` | 进入方式 |
| `settingsLocation` | 设置 UI 所在位置 |
| `specialModuleNeeded` | 是否需要专属模块 |
| `duplicatedUIRisk` | 是否有重复 UI 风险 |
| `accessibilityRisk` | 是否有可访问性风险 |

模板：

| toolId | visibleInCatalog | clickable | disabledReason | routeOrState | settingsLocation | specialModuleNeeded | duplicatedUIRisk | accessibilityRisk |
|--------|------------------|-----------|----------------|--------------|------------------|--------------------|------------------|-------------------|
| split | 待审计 | 待审计 | 待审计 | activeToolId | ToolDetailView | 是 | 高 | 待审计 |

## 7. 后端能力审计模板

后端能力审计用于确定 Rust 层是否稳定。

| 字段 | 含义 |
|------|------|
| `domain` | pages/security/convert/images/metadata/create |
| `commandName` | Tauri 命令 |
| `coreFunction` | PDF 核心函数 |
| `docComment` | 是否有中文 `///` 注释 |
| `inputValidation` | 是否校验输入 |
| `outputPathRule` | 是否符合输出目录规则 |
| `errorMapping` | 是否映射 ErrorContract |
| `samplePdfNeeded` | 需要什么样本 |
| `knownPitfall` | 是否命中已知风险 |
| `recommendation` | keep/fix/refactor/pause |

模板：

| domain | commandName | coreFunction | docComment | inputValidation | outputPathRule | errorMapping | samplePdfNeeded | knownPitfall | recommendation |
|--------|-------------|--------------|------------|-----------------|----------------|--------------|-----------------|--------------|----------------|
| security | protect_pdf | protect_pdf | 待审计 | 待审计 | 待审计 | 待审计 | 加密 PDF | RC4 测试不稳定 | 待定 |

## 8. 风险等级标准

### low

- 单文件或多文件普通处理。
- 无外部系统依赖。
- 错误可恢复。
- 不涉及密码、签名、网络或复杂格式转换。

### medium

- 多输出。
- 页面范围解析。
- PDF 对象结构修改。
- 需要复杂 UI 状态。
- 输出可能多文件或目录。

### high

- 密码、加密、解密、签署。
- OCR、HEIC、LibreOffice、网页转 PDF。
- 损坏 PDF 修复。
- 可能依赖系统组件或外部环境。
- 失败后用户难以理解原因。

## 9. 构建基线模板

构建基线只记录结果，不在规划阶段主动运行，除非用户明确要求。

| 命令 | 何时运行 | 预期 | 当前结果 | 失败原因 | 是否阻塞 |
|------|----------|------|----------|----------|----------|
| `npm run lint` | 前端变更后 | TypeScript 无错误 | 未运行 | 规划阶段不运行 | 否 |
| `npm run build` | 前端变更后 | Vite 构建通过 | 未运行 | 规划阶段不运行 | 否 |
| `cargo test` | 后端变更后 | Rust 测试通过 | 未运行 | 规划阶段不运行 | 否 |
| `npm run tauri build` | 发布前 | 安装包构建通过 | 未运行 | 已知 Rust 工具链风险 | 可能 |

## 10. 审计步骤

### Step 1：工具配置审计

- 读取 `src/toolbox-config.json`。
- 列出所有工具。
- 标记空状态工具为候选 active，但必须通过命令审计确认。
- 将 OCR、HEIC、LibreOffice、网页转 PDF 等标记为高风险或 paused。

### Step 2：前端映射审计

- 读取 `src/ToolDetailView.tsx`。
- 提取 `CMD_MAP`。
- 对照工具 ID 查找缺失映射。
- 标记特殊 UI 分支。
- 标记重复 UI 和组件抽象候选。

### Step 3：后端注册审计

- 读取 `src-tauri/src/lib.rs`。
- 核对 Tauri command 注册。
- 标记前端调用但未注册的命令。
- 标记后端注册但前端未使用的命令。

### Step 4：后端实现审计

- 读取 `src-tauri/src/commands.rs`。
- 读取 `src-tauri/src/pdf_ops.rs`。
- 核对命令层和核心函数。
- 标记缺少中文文档注释的函数。
- 标记错误消息非中文或不清晰的位置。

### Step 5：契约差异审计

- 对照 `ToolContract-工具契约标准.md`。
- 对照 `CommandContract-Tauri命令契约标准.md`。
- 对照 `ErrorContract-错误模型标准.md`。
- 标记旧返回结构、旧错误结构、命令参数风险。

### Step 6：输出审计结论

每个工具必须归入：

- `keep-active`：保持 active，进入第一阶段稳定范围。
- `fix-before-active`：修复后才能 active。
- `hide-first-stage`：第一阶段隐藏。
- `pause`：暂停，等待用户或依赖决策。
- `needs-user-decision`：需要用户确认。

## 11. 审计完成标准

审计完成必须满足：

- 每个工具都有一行工具矩阵。
- 每个 Tauri 命令都有一行命令矩阵。
- 每个 active 工具都有明确后端命令状态。
- 每个 high 风险功能都有风险说明。
- 每个 pending/paused/experimental 工具有展示策略。
- Core 工具候选列表可以被用户最终确认。
- 审计结果写入 `项目治理/05-状态与风险/当前状态.md` 摘要。
- 新风险写入 `项目治理/05-状态与风险/风险与注意事项.md`。

## 12. 暂不做

现状审计阶段不做：

- 不改源码。
- 不修 bug。
- 不新增依赖。
- 不运行构建命令，除非用户明确要求。
- 不把审计中发现的问题直接修掉。
- 不把 experimental 工具升级为 active。

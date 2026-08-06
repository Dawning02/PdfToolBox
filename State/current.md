# Current — 当前状态

## 当前 Phase
Sprint 1 契约冻结已开始落地。当前已完成前端 adapter / `ToolRunResponse` / 状态 reducer 的最小安全切片，并把 Core 10 工具的详情页处理入口接入 `runToolCommand`，后续继续拆 `ProcessPanel`、`ResultPanel` 和文件选择/设置组件。

### 2026-08-06 规划治理同步

- 已补齐七份正式计划：产品信息架构、首页、详情页、交互与可访问性、验证与验收、前后端并行协作、分阶段验收。
- 本轮只更新规划、治理入口和状态文件，未修改 `src/` 或 `src-tauri/` 业务源码。
- 用户已确认：建立无敏感合成 `test-assets/`、第一版直接覆盖 Core 10、采用 Rust 自动化结构回归加中文水印/页码/旋转人工视觉检查。
- 七份计划已建立但尚未创建 `test-assets/`、回归测试或开始新的业务源码实施；Core 10 仍不是发布级验收通过。
- 最近使用/常用工具、Core 快捷区最终确认、Playwright、分支策略、`split` 别名弃用、`pdf_to_text` 消费方式与第二阶段在线能力仍遵循各计划的决策门禁。

## 已完成任务

| 任务 | 状态 | 验证 |
|------|------|------|
| Phase 1: Form Creator 字段类型增强 | ✅ | 6 个子任务 + 全部测试通过 |
| Phase 2a: Edit 中文支持 + 颜色选择 | ✅ | Rust/TS/Vite 全部编译通过 |
| Phase 2b: 三项增强 | ✅ | Rust/TS/Vite 全部编译通过 |
| 前端/后端需求文档 + 接口统一文档初版 | ✅ | 已生成计划文档，作为后续联调用入口 |
| Sprint 0 Core 10 基线审计首轮 | ✅ | 已写入 `项目计划/审计输出/`，后端最初因 `src-tauri/` 缺失标记 blocked |
| 干净 `src-tauri/` 基线创建 | ✅ | 已创建 Tauri 2 后端目录、Core 10 命令入口、错误/输出模块、基础 Rust 单测；`cargo test`、`npm run lint`、`npm run build` 已运行 |
| 后端模块级功能描述细化 | ✅ | 已按 `toolbox-config.json` 6 个分类、57 个工具扩展后端需求文档 |
| 前端状态模型计划 | ✅ | 已新增 `PdfToolbox-前端状态模型计划.md`，用于收敛详情页运行状态、失败提示和重试逻辑 |
| Sprint 1 前端 adapter 最小切片 | ✅ | 已新增 `src/lib/command-adapters.ts`、`result-utils.ts`、`errors.ts`、`useToolRunState.ts` 和对应测试；`npm run lint`、Node TS 测试、`npm run build` 已通过 |

### Phase 2b 变更内容

**Task 1: Rotate 按页角度**

Rust 后端 (`pdf_ops.rs`)：
- 新增 `PageRotation` 结构体（page + angle）
- 新增 `rotate_pages_per_page()` — 按页独立设置旋转角度，累加到已有 Rotate 值

Tauri 命令 (`commands.rs`)：
- `rotate_pages_per_page` — 接收 rotations: Vec<PageRotation>

前端 (`ToolDetailView.tsx`)：
- 新增 rotate 设置面板：统一角度模式（90/180/270 按钮）和按页设置模式
- 按页模式显示所有页码和角度选择按钮（原样/90°/180°/270°）
- 按页模式调用 `rotate_pages_per_page` 命令

**Task 2: Fill 复选框填充**

Rust 后端 (`pdf_ops.rs`)：
- `fill_pdf_form` 增强：检测复选框字段（FT=Btn）
- 复选框支持 true/Yes/1/on → 选中态（查找 AP.N 导出值），false/Off/0 → 取消
- 非复选框字段保持原有字符串值行为

**Task 3: Protect AES 增强**

Cargo.toml：
- 新增 `aes = "0.8"` + `cbc = "0.1"` 依赖

Rust 后端 (`pdf_ops.rs`)：
- 新增 AES 加密辅助：`random_iv()`、`aes_encrypt()`、`aes_decrypt()`、`aes_encrypt_object()`、`aes_encrypt_document()`
- 新增 `protect_pdf_aes()` — PDF 标准 V=4, R=4, AES-128-CBC 加密
- Encrypt 字典配置 CFM=AESV2, StmF/StrF=StdCF
- 可选 owner_password（管理密码）参数

Tauri 命令 (`commands.rs`)：
- `protect_pdf_aes` — 接收 user_password + 可选 owner_password

前端 (`ToolDetailView.tsx`)：
- protect 设置 UI 新增加密算法选择（RC4/AES）
- AES 模式下显示兼容性提示 + 可选管理密码字段
- 根据算法选择调用对应命令

## 待办（按优先级）
- 进入 Sprint 1：按 `ContractMigration-契约迁移计划.md` 先做前端 adapter 兼容旧后端返回，再逐步统一后端返回
- 基于 `项目计划/审计输出/命令矩阵.md` 冻结 split 命令命名：前端 adapter 已优先使用契约命名 `split_pdf_by_pages/ranges`，后端保留旧别名兼容，后续需同步命令矩阵
- 按已确认的 adapter 兼容策略执行 `ContractMigration-契约迁移计划.md`
- 详情页拆分下一步优先抽 `ProcessPanel`、`ResultPanel`，逐步清理页面内旧 `CMD_MAP` 和直接 invoke 分支
- 建立样本 PDF 回归前，Core 10 只能视为“注册和基础编译已恢复”，不能视为发布级功能验收完成
- 继续补充产品信息架构、前端状态模型、验证与验收、并行协作、分阶段 DoD 等执行级计划
- 前端第一轮真实拆分优先围绕 `ToolDetailView.tsx`，先不优先拆首页；FAQ 第一阶段不显示但保留扩展位
- 确认后再进入 Sprint 1 契约冻结执行，暂不开发源码
- 根据 `项目计划/PdfToolbox-计划完整性审查报告.md` 补齐未细分计划
- 后续开发前必须按 `AGENTS.md` 的项目计划读取规则加载对应计划文件
- `AGENTS.md` 已将技术栈、项目结构、常用命令移动到文件最后的附录，并补充 `项目计划/`、`State/` 等规划约束目录
- 已补齐第一批基础执行级文档：现状审计计划、CommandContract、ErrorContract

## 待用户决策
1. ✅ 企业级目标优先级：用户确认稳定可维护、视觉高级感、功能覆盖、发布交付都要；计划中已固化为“四目标优先级模型”
2. ✅ Core 工具范围：用户确认冻结第一批 10 个 Core 工具（合并、拆分、压缩、旋转、删除、提取、转文本、图片转 PDF、水印、页码）
3. ✅ Experimental 工具处理策略：用户选择第一阶段全部按 pending/paused 处理，先只做稳定工具；已写入总计划、UI 规范和 ToolContract 标准
4. ✅ 开发节奏：用户确认采用“契约先行，再前后端并行开发”
5. ✅ 在线/离线边界：用户选择保留“在线工具 / 桌面客户端 / API 开放平台”文字入口，但第一阶段禁用或标记规划中
6. ✅ 前端拆分入口：用户确认前端第一轮真实拆分优先拆 `ToolDetailView.tsx`，先从详情页复杂度收敛开始
7. ✅ 契约迁移策略：用户确认前端 adapter 先兼容旧后端返回，再逐步统一后端返回；统一后端返回接口规范必须加入计划以降低联调大改风险
8. ✅ 详情页右侧策略：保留“隐私优先”；“常见问题”第一阶段不显示，但右侧空间和组件扩展位需要预留
9. ✅ 第一阶段处理状态：先做明确的处理中状态、失败提示、可重试；暂不做取消处理、处理日志摘要和真实进度条
10. 首页是否第一阶段实现最近使用、常用工具，Core 快捷区展示 6 个还是 8 个？
11. 是否建立 `test-assets/` 样本 PDF 目录，并允许引入 Playwright 做 UI 截图验收？
12. 是否每个 Sprint 单独分支，前端和后端是否分支分开并行？

## 最近命令结果摘要
- 读取现有文档结构，确认 `docs/` 已有历史计划，根目录无 `项目计划/`。
- 读取 `State/current.md` 和 `State/pitfalls.md`，确认当前记录仍停留在 Phase 2b 后端增强阶段。
- 新增企业级规划文档和 ToolContract 草案，未修改前端或后端源码。
- 用户确认企业级改造四目标都要，已写入总计划的优先级模型。
- 新增前端开发规范：相同或高度相似 UI 组件必须优先抽象复用，禁止直接复制两份。
- 用户确认 UI 风格采用“轻质感升级版”：蓝色主色、大圆角、轻玻璃、少量过渡、偏松密度、深色模式第二阶段、现代细字重；已新增 `项目计划/PdfToolbox-前端UI风格规范.md`。
- 用户确认工具详情页采用混合布局：普通工具三栏工作台，特殊工具保留专属布局但必须复用基础 UI 组件；已写入 UI 风格规范和总计划。
- 用户确认首页采用工具中心结构：顶部搜索 + Core 工具快捷区 + 分类工具网格；已写入 UI 风格规范和总计划。
- 用户确认 Experimental 工具第一阶段全部按 pending/paused 处理，先只做稳定工具；已写入总计划、UI 规范和 ToolContract 标准。
- 完成计划完整性审查，新增 `项目计划/PdfToolbox-计划完整性审查报告.md`；结论：当前计划有企业级方向，但还缺现状审计模板、CommandContract、ErrorContract、组件 API、状态机事件、前后端协作协议、分阶段 DoD 等执行级细分。
- 用户确认在线/离线边界：保留“在线工具 / 桌面客户端 / API 开放平台”导航文字，但第一阶段禁用或标记规划中；已写入总计划、UI 规范和审查报告，并修正 UI 规范中的 Core 快捷区重复项。
- 更新 `AGENTS.md`：新增 `项目计划/` 目录结构、开发前必读文件、按任务类型自动读取计划文件、禁止无计划开发、计划缺失时先补计划或询问用户的规则。
- 按用户要求更新 `AGENTS.md`：将技术栈、项目结构、常用命令移到文件最后；项目结构补充 `项目计划/`、`State/`、`tasks/`、`docs/` 等目录；常用命令补充规划阶段注意事项。
- 新增 `项目计划/PdfToolbox-现状审计计划.md`：定义工具矩阵、命令矩阵、前端入口矩阵、后端能力矩阵、风险矩阵、构建基线模板和审计步骤。
- 新增 `项目计划/CommandContract-Tauri命令契约标准.md`：定义 Tauri 命令命名、camelCase 参数、返回模式、输出策略、Core 命令候选表和契约冻结流程。
- 新增 `项目计划/ErrorContract-错误模型标准.md`：定义错误码、错误结构、中文提示、恢复策略、前端展示规则、后端映射规则和隐私约束。
- 更新总计划、计划完整性审查报告和 `AGENTS.md`，将三份新文档纳入开发前读取规则。
- 用户询问前端企业级架构拆分是否已有执行级计划；确认原总计划只有粗颗粒方向，已新增 `项目计划/PdfToolbox-前端组件拆分计划.md`，细化 `app/features/components/lib/styles` 分层、核心组件 props API、复用边界、迁移顺序、依赖方向和前端拆分验收门禁。
- 已同步更新总计划、计划完整性审查报告和 `AGENTS.md`，要求 UI/页面/组件/首页/详情页开发前必须读取前端组件拆分计划。
- 用户确认三项关键路线：冻结第一批 10 个 Core 工具；采用“契约先行，再前后端并行开发”；前端第一轮真实拆分优先从 `ToolDetailView.tsx` 详情页开始。
- 新增前端需求文档、后端需求文档和前后端接口统一需求文档，覆盖详情页模板矩阵、命令矩阵、错误契约和迁移兼容规则。
- 用户确认 adapter 和详情页状态策略：前端 adapter 先兼容旧后端返回，统一后端返回接口规范加入计划；详情页右侧保留“隐私优先”，常见问题暂不显示但预留空间；第一阶段只做明确处理中、失败提示和可重试。
- 完成 AGENTS 与 `项目计划/` 结构同步审计：已确认“隐私优先/常见问题预留”规则写入总计划、UI 规范、组件拆分计划、审查报告和 State；补齐 `AGENTS.md` 附录项目结构中的 `ContractMigration-契约迁移计划.md`，并将详情页改版、后端命令任务的必读文件同步到契约迁移计划。
- 用户要求开始下一阶段后，已按 Sprint 0 执行 Core 10 首轮现状审计，新增 `项目计划/审计输出/工具矩阵.md`、`命令矩阵.md`、`前端入口矩阵.md`、`后端能力矩阵.md`、`构建基线.md`、`风险矩阵.md`。
- Sprint 0 审计发现：当前工作区不存在 `src-tauri/`，且 `git status --short` 显示 `src-tauri/` 相关文件为删除状态；后端注册/实现/Cargo 审计全部 blocked；前端 57 个工具中仅 `ocr` 显式 paused，其余空状态工具当前大多可点击；详情页仍渲染 FAQ；split 命令实现名与计划目标名存在差异。
- 已同步 `AGENTS.md`：补充前端需求、后端需求、前后端接口统一需求文档和 `项目计划/审计输出/`，并将审计输出纳入现状审计读取规则。
- 按用户要求扩展 `项目计划/PdfToolbox-后端需求文档.md`：严格按 `src/toolbox-config.json` 的 BASICS、PAGES、CONVERT_TO、CONVERT_FROM、CREATION、IMAGE_CONV 六个模块，为 57 个工具补充后端目标、输入输出、目标命令、实现要点、错误限制和验收点。
- 用户确认原 `src-tauri/` 是复制项目时遗留的 debug 文件且已删除，可以重新创建；已按干净基线创建新的 `src-tauri/`，只从 Git HEAD 恢复 Tauri 必需图标资源。
- 新建后端基线包含 `commands.rs`、`pdf_ops.rs`、`errors.rs`、`output.rs`、`lib.rs`、`main.rs`、`Cargo.toml`、`tauri.conf.json` 和 capability 配置；Core 10 命令及详情页支持命令已在 `lib.rs` 注册。
- 已同步 `AGENTS.md` 项目结构：补充 `src-tauri/src/errors.rs`、`src-tauri/src/output.rs`、`src-tauri/icons/`，并修正 capability 说明为 dialog。
- 验证结果：`cargo test` 通过，4 个单测全部通过；`npm run lint` 通过；`npm run build` 通过，Vite 仍提示主 JS chunk 超过 500 kB，作为后续打包优化项记录。
- 按“开始下一阶段”的要求新增 `项目计划/PdfToolbox-前端状态模型计划.md`，定义 `ToolRunState`、状态事件、状态转移和 `useToolRunState` 的拆分任务，为详情页接入 `ToolRunResponse` 与 command adapter 做准备。
- 已同步 `AGENTS.md` 和计划完整性审查报告：新增前端状态模型计划到计划目录、详情页改版必读文件和项目结构。
- Sprint 1 前端最小切片：新增统一结果类型、旧返回包装、错误映射、Core 10 命令 adapter、`toolRunReducer/useToolRunState`，并用 Node `--test --experimental-strip-types` 覆盖 10 个行为测试。
- `ToolDetailView.tsx` 的 Core 10 处理入口已改为调用 `runToolCommand`；`split` 已从前端入口切到契约命名 `split_pdf_by_pages` / `split_pdf_by_ranges`，后端已有别名注册。
- 验证结果：`npm run lint` 通过；Node TS 行为测试 10/10 通过；`npm run build` 通过，仍有既有主 JS chunk 超过 500 kB 警告。

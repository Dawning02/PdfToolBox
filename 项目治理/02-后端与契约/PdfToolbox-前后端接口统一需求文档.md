# PdfToolbox 前后端接口统一需求文档

> 状态：草案
> 日期：2026-07-19
> 范围：工具契约、命令契约、错误契约、迁移兼容、联调门禁
> 约束：本文件只定义统一接口要求，不直接修改源码

## 1. 文档目标

把前端和后端之间的接口收敛成单一事实来源，避免以后工具一多，联调就靠记忆和猜。

## 2. 统一原则

1. 工具入口以 `toolbox-config.json` 为基础。
2. 工具能力以 `ToolContract` 为准。
3. 命令调用以 `CommandContract` 为准。
4. 错误展示以 `ErrorContract` 为准。
5. 迁移兼容以 `ContractMigration` 为准。

## 3. 统一的字段层级

### 3.1 工具层

每个工具必须至少有：

- `id`
- `name`
- `category`
- `status`
- `tier`
- `inputMode`
- `acceptedTypes`
- `settings`
- `command`
- `outputMode`
- `previewMode`
- `riskLevel`

### 3.2 命令层

每个命令必须至少有：

- `command`
- `adapter`
- `argsMode`
- `frontendArgs`
- `rustArgs`
- `returnMode`
- `legacyReturn`
- `errorCodes`
- `outputPolicy`

### 3.3 结果层

前端只消费：

- `ToolRunResponse`

成功结果要求：

- `ok: true`
- `toolId`
- `outputMode`
- `message`

失败结果要求：

- `ok: false`
- `toolId`
- `code`
- `message`
- `recoverable`

## 4. 接口流转

```text
toolbox-config.json
  -> ToolContract
  -> command-adapters.ts
  -> invoke(command, args)
  -> Rust command
  -> pdf_ops / output / errors
  -> ToolRunResponse
  -> ResultPanel / StatusMessage
```

规则：

- UI 组件不能跳过 adapter。
- adapter 不能绕过错误映射。
- 后端不能直接把内部结构丢给 UI。

## 5. 兼容规则

迁移期允许：

- `String` 路径。
- 旧 `SplitResult`。
- 旧文本返回。
- 旧 `Result<T, String>`。

但必须满足：

- 兼容只存在于 adapter。
- UI 组件不认识旧类型。
- 每个旧返回都要有明确的包装策略。

## 6. 变更规则

任何接口变化，必须先判断是不是破坏性变更：

- 命令名改动：必须同步契约和适配器。
- 参数名改动：必须同步前端和 Rust。
- 输出模式改动：必须同步结果面板。
- 错误码改动：必须同步 ErrorContract。
- 工具状态改动：必须同步首页和详情页展示。

## 7. 联调门禁

进入前后端联调前，至少满足：

- Core 10 工具完成命令映射。
- 前端 adapter 已覆盖 Core 10。
- 失败错误已能中文展示。
- 处理中状态已能禁用重复提交。
- 结果面板能消费统一 `ToolRunResponse`。
- 不需要在页面里直接判断旧返回类型。

## 8. 优先冻结字段

优先冻结以下接口字段：

- `toolId`
- `command`
- `argsMode`
- `outputMode`
- `previewMode`
- `recoverable`
- `message`
- `files`
- `outputPath`
- `outputDir`

这些字段一旦变更，必须先更新文档，再改实现。

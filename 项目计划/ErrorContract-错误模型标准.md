# ErrorContract 错误模型标准

> 状态：草案
> 日期：2026-07-19
> 对应阶段：Sprint 1 契约冻结
> 范围：前端校验错误、Tauri 命令错误、Rust 处理错误、用户可恢复提示
> 约束：本标准只定义错误模型，不修改源码

## 1. 契约目标

ErrorContract 用于统一 PdfToolbox 的错误表达，让用户知道发生了什么、为什么失败、下一步怎么恢复。

它必须回答：

- 错误属于哪一类。
- 是否可恢复。
- 用户看到什么中文提示。
- 前端如何展示。
- 后端如何映射。
- 是否需要记录到 `State/pitfalls.md`。

## 2. 基本原则

- 错误消息必须使用中文。
- 错误消息面向用户，不暴露 Rust 内部细节。
- 密码、文件内容、完整敏感路径不得进入日志或状态文档。
- 用户可修复的错误必须给出恢复建议。
- 后端原始错误可用于调试，但前端展示必须经过映射。
- Experimental 或依赖缺失功能不得伪装成普通失败。

## 3. 错误码

```ts
export type ToolErrorCode =
  | 'VALIDATION_ERROR'
  | 'FILE_READ_ERROR'
  | 'FILE_WRITE_ERROR'
  | 'PDF_PARSE_ERROR'
  | 'PDF_PASSWORD_ERROR'
  | 'DEPENDENCY_MISSING'
  | 'PROCESSING_ERROR'
  | 'UNSUPPORTED_FEATURE'
  | 'PERMISSION_DENIED'
  | 'COMMAND_NOT_FOUND'
  | 'OUTPUT_NOT_FOUND'
  | 'CANCELLED';
```

## 4. 错误结构

```ts
export interface ToolRunError {
  ok: false;
  toolId: string;
  code: ToolErrorCode;
  message: string;
  recoverable: boolean;
  actionLabel?: string;
  details?: Record<string, unknown>;
}
```

字段规则：

- `message`：用户可见中文提示。
- `recoverable`：是否允许用户修改输入后重试。
- `actionLabel`：可选操作文案，例如“重新选择文件”。
- `details`：仅放非敏感调试信息，不放密码和文件内容。

## 5. 错误码定义

### VALIDATION_ERROR

含义：前端或后端参数校验失败。

示例：

- 未选择文件。
- 文件数量不足。
- 页码范围为空。
- 压缩等级非法。

用户提示：

```text
请检查输入参数后重试。
```

恢复建议：

- 保留用户输入。
- 高亮错误字段。
- 允许立即重试。

### FILE_READ_ERROR

含义：无法读取用户选择的文件。

可能原因：

- 文件不存在。
- 权限不足。
- 文件被其他程序占用。

用户提示：

```text
无法读取该文件，请确认文件存在且未被其他程序占用。
```

恢复建议：

- 重新选择文件。
- 关闭占用文件的程序后重试。

### FILE_WRITE_ERROR

含义：无法写入输出文件。

用户提示：

```text
无法写入输出文件，请检查磁盘空间或目录权限。
```

恢复建议：

- 另存为其他位置。
- 检查磁盘空间。

### PDF_PARSE_ERROR

含义：PDF 解析失败。

可能原因：

- PDF 损坏。
- PDF 格式不兼容。
- 文件扩展名是 PDF 但内容不是 PDF。

用户提示：

```text
无法解析该 PDF 文件，文件可能已损坏或格式不受支持。
```

恢复建议：

- 换一个 PDF 文件。
- 尝试用阅读器打开确认文件是否有效。

### PDF_PASSWORD_ERROR

含义：PDF 密码错误或当前解密方式不支持。

用户提示：

```text
密码错误，或该 PDF 的加密方式暂不支持。
```

恢复建议：

- 重新输入密码。
- 使用支持的阅读器先导出无密码副本。

安全规则：

- 不回显密码。
- 不记录密码。

### DEPENDENCY_MISSING

含义：缺少系统依赖或外部组件。

示例：

- OCR 缺少 Tesseract。
- HEIC 缺少 libheif。
- 文档转换缺少 LibreOffice。

用户提示：

```text
当前功能需要额外系统依赖，当前版本暂未启用。
```

恢复建议：

- 第一阶段优先隐藏入口。
- 如果展示，必须说明“规划中”或“依赖未启用”。

### PROCESSING_ERROR

含义：处理过程中发生一般失败。

用户提示：

```text
处理失败，请检查文件后重试。
```

恢复建议：

- 保留输入。
- 允许重试。
- 如果连续失败，建议记录到 `State/pitfalls.md`。

### UNSUPPORTED_FEATURE

含义：功能尚不支持或第一阶段不交付。

用户提示：

```text
该功能仍在规划中，当前版本专注本地稳定工具。
```

恢复建议：

- 不进入处理流程。
- 入口禁用或标记规划中。

### PERMISSION_DENIED

含义：系统权限不足。

用户提示：

```text
当前操作缺少系统权限，请检查文件或目录访问权限。
```

恢复建议：

- 重新选择有权限的位置。
- 以合适权限运行应用。

### COMMAND_NOT_FOUND

含义：前端调用的 Tauri 命令未注册。

用户提示：

```text
该工具暂不可用，请更新到完整版本后重试。
```

开发规则：

- active 工具不允许出现该错误。
- 发现后必须降级工具状态或修复命令注册。

### OUTPUT_NOT_FOUND

含义：后端返回成功，但输出文件不存在。

用户提示：

```text
处理完成但未找到输出文件，请重新处理或另存为其他位置。
```

开发规则：

- 视为高优先级缺陷。
- 必须记录到风险矩阵。

### CANCELLED

含义：用户取消处理。

用户提示：

```text
已取消处理。
```

说明：

- 第一阶段是否支持取消处理仍待用户确认。
- 如果不支持，不应展示取消按钮。

## 6. 前端展示规则

### 表单校验错误

- 展示在对应字段下方。
- 保留用户输入。
- 聚焦第一个错误字段。

### 处理错误

- 展示在处理面板或结果面板。
- 显示错误图标和中文消息。
- 如果可恢复，展示重试操作。

### 依赖缺失和未支持

- 不进入处理流程。
- 在工具卡片或详情页显示限制说明。
- 第一阶段优先隐藏或禁用。

### 高风险错误

高风险错误包括：

- `PDF_PASSWORD_ERROR`
- `COMMAND_NOT_FOUND`
- `OUTPUT_NOT_FOUND`
- 连续出现的 `PROCESSING_ERROR`

处理规则：

- 前端提示用户。
- 开发记录到风险矩阵。
- 必要时写入 `State/pitfalls.md`。

## 7. 后端映射规则

后端可以暂时返回 `Result<T, String>`，但错误字符串必须能被前端 adapter 映射。

推荐后端错误消息关键词：

| 后端关键词 | 映射错误码 |
|-----------|------------|
| `文件不存在` | FILE_READ_ERROR |
| `无法读取` | FILE_READ_ERROR |
| `无法写入` | FILE_WRITE_ERROR |
| `解析失败` | PDF_PARSE_ERROR |
| `密码错误` | PDF_PASSWORD_ERROR |
| `缺少依赖` | DEPENDENCY_MISSING |
| `不支持` | UNSUPPORTED_FEATURE |
| `权限` | PERMISSION_DENIED |

最终目标：

- 后端直接返回结构化错误。
- 前端不再依赖字符串关键词猜测。

## 8. 文案风格

错误文案必须：

- 简短。
- 具体。
- 中文。
- 不责怪用户。
- 给出下一步。

推荐格式：

```text
发生了什么 + 可能原因 + 下一步操作
```

示例：

```text
无法读取该文件，请确认文件存在且未被其他程序占用。
```

避免：

```text
Error: unwrap failed at src/pdf_ops.rs
```

## 9. 隐私规则

禁止在错误消息和状态文件中记录：

- 用户密码。
- PDF 内容。
- 完整敏感文件路径。
- 文件二进制内容。
- 用户个人信息。

允许记录：

- 工具 ID。
- 错误码。
- 是否可恢复。
- 文件名，不含完整路径。
- 非敏感依赖信息。

## 10. 验收清单

一个错误处理达到企业级标准，必须满足：

- 有明确错误码。
- 有中文用户提示。
- 有 recoverable 判断。
- 有恢复操作或禁用策略。
- 不泄露敏感信息。
- 前端能展示。
- 后端能映射。
- 高风险错误能进入风险记录。

## 11. 暂不做

第一阶段暂不做：

- 远程错误上报。
- 云端日志。
- 用户账号级错误追踪。
- 自动发送诊断报告。
- 在线 API 错误码。

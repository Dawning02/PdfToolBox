use serde::Serialize;

/// 后端错误码：与前端 ErrorContract 保持一致，用于后续统一 ToolRunResponse 迁移。
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum ToolErrorCode {
    ValidationError,
    FileReadError,
    FileWriteError,
    PdfParseError,
    PdfPasswordError,
    DependencyMissing,
    ProcessingError,
    UnsupportedFeature,
    PermissionDenied,
    CommandNotFound,
    OutputNotFound,
    Cancelled,
}

impl ToolErrorCode {
    /// 返回前端约定的字符串错误码。
    pub fn as_str(self) -> &'static str {
        match self {
            ToolErrorCode::ValidationError => "VALIDATION_ERROR",
            ToolErrorCode::FileReadError => "FILE_READ_ERROR",
            ToolErrorCode::FileWriteError => "FILE_WRITE_ERROR",
            ToolErrorCode::PdfParseError => "PDF_PARSE_ERROR",
            ToolErrorCode::PdfPasswordError => "PDF_PASSWORD_ERROR",
            ToolErrorCode::DependencyMissing => "DEPENDENCY_MISSING",
            ToolErrorCode::ProcessingError => "PROCESSING_ERROR",
            ToolErrorCode::UnsupportedFeature => "UNSUPPORTED_FEATURE",
            ToolErrorCode::PermissionDenied => "PERMISSION_DENIED",
            ToolErrorCode::CommandNotFound => "COMMAND_NOT_FOUND",
            ToolErrorCode::OutputNotFound => "OUTPUT_NOT_FOUND",
            ToolErrorCode::Cancelled => "CANCELLED",
        }
    }
}

/// 统一失败响应结构：第一阶段用于后端内部和后续迁移，当前 Core 命令仍兼容旧 Result<T, String>。
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ToolRunFailure {
    pub ok: bool,
    pub tool_id: String,
    pub code: ToolErrorCode,
    pub message: String,
    pub recoverable: bool,
    pub action_label: Option<String>,
}

impl ToolRunFailure {
    /// 构造可恢复错误：用户可以修改输入、重新选择文件或重试。
    pub fn recoverable(tool_id: &str, code: ToolErrorCode, message: &str) -> Self {
        Self {
            ok: false,
            tool_id: tool_id.to_string(),
            code,
            message: message.to_string(),
            recoverable: true,
            action_label: Some("重试".to_string()),
        }
    }

    /// 构造不可恢复错误：通常用于第一阶段未启用或缺少依赖的能力。
    pub fn terminal(tool_id: &str, code: ToolErrorCode, message: &str) -> Self {
        Self {
            ok: false,
            tool_id: tool_id.to_string(),
            code,
            message: message.to_string(),
            recoverable: false,
            action_label: None,
        }
    }
}

/// 按 ErrorContract 返回第一阶段未启用能力的中文错误消息。
pub fn unsupported(feature: &str) -> String {
    format!("{feature}仍在规划中，当前版本专注本地稳定工具。")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn file_read_error_is_recoverable_and_chinese() {
        let err = ToolRunFailure::recoverable("merge", ToolErrorCode::FileReadError, "无法读取该文件，请确认文件存在且未被其他程序占用。");

        assert!(!err.ok);
        assert_eq!(err.tool_id, "merge");
        assert_eq!(err.code, ToolErrorCode::FileReadError);
        assert!(err.recoverable);
        assert!(err.message.contains("无法读取"));
        assert_eq!(ToolErrorCode::FileReadError.as_str(), "FILE_READ_ERROR");
    }
}

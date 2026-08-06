use chrono::Local;
use serde::Serialize;
use std::fs;
use std::path::{Path, PathBuf};

/// 单个输出文件信息：用于统一结果结构和多文件结果。
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ToolOutputFile {
    pub path: String,
    pub name: String,
    pub pages: Option<u32>,
    pub size_bytes: Option<u64>,
    pub mime_type: Option<String>,
}

/// 统一成功响应结构：后续 Core 命令迁移到原生 ToolRunResponse 时复用。
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ToolRunSuccess {
    pub ok: bool,
    pub tool_id: String,
    pub output_mode: String,
    pub message: String,
    pub output_path: Option<String>,
    pub output_dir: Option<String>,
    pub files: Option<Vec<ToolOutputFile>>,
    pub text: Option<String>,
}

impl ToolRunSuccess {
    /// 构造单文件成功响应。
    pub fn single_file(tool_id: &str, output_path: &str, message: &str) -> Self {
        Self {
            ok: true,
            tool_id: tool_id.to_string(),
            output_mode: "single-file".to_string(),
            message: message.to_string(),
            output_path: Some(output_path.to_string()),
            output_dir: None,
            files: None,
            text: None,
        }
    }
}

/// 返回 PdfToolbox 的本地临时输出根目录，所有处理结果都应落在此目录下。
pub fn temp_root() -> Result<PathBuf, String> {
    let dir = std::env::temp_dir().join("pdftoolbox");
    fs::create_dir_all(&dir).map_err(|e| format!("创建临时目录失败: {e}"))?;
    Ok(dir)
}

/// 生成工具输出目录：格式为 `%TEMP%/pdftoolbox/{toolId}_{timestamp}/`。
pub fn make_tool_output_dir(tool_id: &str) -> Result<PathBuf, String> {
    let stamp = Local::now().format("%Y%m%d_%H%M%S_%3f");
    let dir = temp_root()?.join(format!("{}_{}", sanitize_segment(tool_id), stamp));
    fs::create_dir_all(&dir).map_err(|e| format!("创建输出目录失败: {e}"))?;
    Ok(dir)
}

/// 为单文件输出生成路径：保留源文件名主干，附加工具 ID 和时间戳。
pub fn make_output_path(tool_id: &str, source_name: &str, ext: &str) -> Result<PathBuf, String> {
    let dir = make_tool_output_dir(tool_id)?;
    let stem = Path::new(source_name)
        .file_stem()
        .map(|s| s.to_string_lossy().to_string())
        .filter(|s| !s.trim().is_empty())
        .unwrap_or_else(|| "output".to_string());
    let stamp = Local::now().format("%Y%m%d_%H%M%S_%3f");
    let file_name = format!(
        "{}_{}_{}.{}",
        sanitize_segment(&stem),
        sanitize_segment(tool_id),
        stamp,
        ext.trim_start_matches('.')
    );
    Ok(dir.join(file_name))
}

/// 清理文件名片段，避免把路径分隔符等字符写入输出文件名。
pub fn sanitize_segment(value: &str) -> String {
    let sanitized: String = value
        .chars()
        .map(|ch| match ch {
            '<' | '>' | ':' | '"' | '/' | '\\' | '|' | '?' | '*' => '_',
            ch if ch.is_control() => '_',
            ch => ch,
        })
        .collect();
    let trimmed = sanitized.trim_matches(['.', ' ']).trim();
    if trimmed.is_empty() {
        "output".to_string()
    } else {
        trimmed.to_string()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn tool_output_path_uses_pdftoolbox_temp_dir_and_tool_id() {
        let output = make_output_path("merge", "sample.input.pdf", "pdf").expect("输出路径应该可以创建");
        let path_text = output.to_string_lossy();

        assert!(path_text.contains("pdftoolbox"));
        assert!(path_text.contains("merge_"));
        assert!(path_text.ends_with(".pdf"));
    }
}

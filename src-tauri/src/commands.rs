use serde::Deserialize;
use serde_json::Value;
use std::collections::HashMap;
#[cfg(not(target_os = "windows"))]
use std::path::Path;

use crate::errors;
use crate::pdf_ops::{self, PageRotation, SplitResult};

/// 合并多个 PDF 文件为一个文件：参数 `files` 至少包含 2 个 PDF 路径，返回输出 PDF 路径。
#[tauri::command]
pub fn merge_pdfs(files: Vec<String>) -> Result<String, String> {
    if files.len() < 2 {
        return Err("请至少选择 2 个 PDF 文件".to_string());
    }
    let output = pdf_ops::tool_output_path("merge", &files[0], "pdf")?;
    pdf_ops::merge_pdfs(&files, &output)?;
    Ok(output)
}

/// 按页数拆分 PDF：参数 `pagesPerGroup` 在 Rust 端为 `pages_per_group`，返回旧版 SplitResult。
#[tauri::command]
pub fn split_pdf_pages(file: String, pages_per_group: u32) -> Result<SplitResult, String> {
    pdf_ops::split_pdf_by_pages(&file, pages_per_group)
}

/// 按页数拆分 PDF 的契约命名别名：后续前端 adapter 可迁移到该命令名。
#[tauri::command]
pub fn split_pdf_by_pages(file: String, pages_per_group: u32) -> Result<SplitResult, String> {
    pdf_ops::split_pdf_by_pages(&file, pages_per_group)
}

/// 按范围拆分 PDF：参数 `ranges` 示例为 `1-3,5,7-9`，返回旧版 SplitResult。
#[tauri::command]
pub fn split_pdf_ranges(file: String, ranges: Option<String>) -> Result<SplitResult, String> {
    pdf_ops::split_pdf_by_ranges(&file, ranges.as_deref())
}

/// 按范围拆分 PDF 的契约命名别名：后续前端 adapter 可迁移到该命令名。
#[tauri::command]
pub fn split_pdf_by_ranges(file: String, ranges: Option<String>) -> Result<SplitResult, String> {
    pdf_ops::split_pdf_by_ranges(&file, ranges.as_deref())
}

/// 压缩 PDF：`level` 为 1/2/3，当前后端使用稳定重压缩路径，返回输出 PDF 路径。
#[tauri::command]
pub fn compress_pdf(file: String, level: Option<u8>) -> Result<String, String> {
    let output = pdf_ops::tool_output_path("compress", &file, "pdf")?;
    pdf_ops::compress_pdf(&file, &output, level.unwrap_or(2))?;
    Ok(output)
}

/// 旋转 PDF 页面：`pages` 支持 `all` 或 `1,3-5`，`angle` 为 0/90/180/270。
#[tauri::command]
pub fn rotate_pages(file: String, pages: String, angle: i32) -> Result<String, String> {
    let output = pdf_ops::tool_output_path("rotate", &file, "pdf")?;
    pdf_ops::rotate_pages(&file, &output, &pages, angle)?;
    Ok(output)
}

/// 按页独立旋转 PDF 页面：`rotations` 为 `{ page, angle }` 数组。
#[tauri::command]
pub fn rotate_pages_per_page(file: String, rotations: Vec<PageRotation>) -> Result<String, String> {
    let output = pdf_ops::tool_output_path("rotate", &file, "pdf")?;
    pdf_ops::rotate_pages_per_page(&file, &output, &rotations)?;
    Ok(output)
}

/// 删除 PDF 页面：`pages` 支持 `1,3-5`，不允许删除全部页面。
#[tauri::command]
pub fn delete_pages(file: String, pages: String) -> Result<String, String> {
    let output = pdf_ops::tool_output_path("delete", &file, "pdf")?;
    pdf_ops::delete_pages(&file, &output, &pages)?;
    Ok(output)
}

/// 提取 PDF 页面：`pages` 支持 `1,3-5`，返回包含指定页面的新 PDF。
#[tauri::command]
pub fn extract_pages(file: String, pages: String) -> Result<String, String> {
    let output = pdf_ops::tool_output_path("extract-pages", &file, "pdf")?;
    pdf_ops::extract_pages(&file, &output, &pages)?;
    Ok(output)
}

/// 添加水印：`text` 是水印文字，`opacity` 透明度 0-1，`angle` 为旋转角度。
#[tauri::command]
pub fn add_watermark(file: String, text: String, opacity: Option<f32>, angle: Option<i32>) -> Result<String, String> {
    let output = pdf_ops::tool_output_path("watermark", &file, "pdf")?;
    pdf_ops::add_watermark(&file, &output, &text, opacity.unwrap_or(0.3), angle.unwrap_or(45))?;
    Ok(output)
}

/// 添加页码：`position` 支持 top/bottom 六位置，`startNum` 在 Rust 端为 `start_num`。
#[tauri::command]
pub fn add_page_numbers(file: String, position: Option<String>, start_num: Option<u32>) -> Result<String, String> {
    let output = pdf_ops::tool_output_path("page-num", &file, "pdf")?;
    pdf_ops::add_page_numbers(
        &file,
        &output,
        position.as_deref().unwrap_or("bottom-center"),
        start_num.unwrap_or(1),
    )?;
    Ok(output)
}

/// 提取 PDF 文本到 txt 文件：返回输出 txt 文件路径，兼容当前前端结果操作。
#[tauri::command]
pub fn pdf_to_text(file: String) -> Result<String, String> {
    let output = pdf_ops::tool_output_path("pdf-to-text", &file, "txt")?;
    pdf_ops::pdf_to_text(&file, &output)?;
    Ok(output)
}

/// 图片转 PDF：`files` 为图片路径数组，每张图片生成一页，返回输出 PDF 路径。
#[tauri::command]
pub fn images_to_pdf(files: Vec<String>) -> Result<String, String> {
    if files.is_empty() {
        return Err("请至少选择一张图片".to_string());
    }
    let output = pdf_ops::tool_output_path("img-to-pdf", &files[0], "pdf")?;
    pdf_ops::images_to_pdf(&files, &output)?;
    Ok(output)
}

/// 读取 PDF 信息：返回页数和版本，供前端预览与页级操作使用。
#[tauri::command]
pub fn get_pdf_info(file: String) -> Result<Value, String> {
    pdf_ops::get_pdf_info(&file)
}

/// 读取本地 PDF 字节并转为 Base64：供前端 pdf.js 预览。
#[tauri::command]
pub fn read_pdf_bytes(path: String) -> Result<String, String> {
    pdf_ops::read_file_base64(&path)
}

/// 保存 Base64 图片到临时文件：供摄像头生成 PDF 等前端流程使用。
#[tauri::command]
pub fn save_image_base64(base64_data: String, format: String) -> Result<String, String> {
    let ext = if matches!(format.as_str(), "jpg" | "jpeg") { "jpg" } else { "png" };
    let output = pdf_ops::tool_output_path("image", "camera", ext)?;
    pdf_ops::save_base64_to_file(&base64_data, &output)?;
    Ok(output)
}

/// 复制文件到用户选择的位置：用于详情页“另存为”结果操作。
#[tauri::command]
pub fn save_file_to(source: String, dest: String) -> Result<(), String> {
    pdf_ops::ensure_file_exists(&source)?;
    std::fs::copy(&source, &dest).map_err(|e| format!("无法保存文件: {e}"))?;
    Ok(())
}

/// 用系统默认程序打开文件或目录；仅响应用户主动点击，不记录路径。
#[tauri::command]
pub fn open_file_location(path: String) -> Result<(), String> {
    open_path(&path)
}

/// 在系统文件管理器中定位文件；Windows 下选中文件，其他平台打开所在目录。
#[tauri::command]
pub fn open_folder_and_select(path: String) -> Result<(), String> {
    #[cfg(target_os = "windows")]
    {
        std::process::Command::new("explorer")
            .arg(format!("/select,{}", path))
            .spawn()
            .map_err(|e| format!("无法打开文件夹: {e}"))?;
    }
    #[cfg(not(target_os = "windows"))]
    {
        let target = Path::new(&path).parent().unwrap_or_else(|| Path::new(&path));
        open_path(&target.to_string_lossy())?;
    }
    Ok(())
}

/// 获取或设置 PDF 元数据：第一阶段使用安全复制占位，避免暴露未完整验证的元数据写入能力。
#[tauri::command]
pub fn set_pdf_info(file: String, _metadata: Value) -> Result<String, String> {
    copy_as_advanced("meta-edit", &file)
}

/// 裁剪 PDF：Advanced 能力，当前基线先注册命令并返回规划中错误。
#[tauri::command]
pub fn crop_pdf(file: String, x: f32, y: f32, width: f32, height: f32) -> Result<String, String> {
    let _ = (file, x, y, width, height);
    Err(errors::unsupported("裁剪 PDF"))
}

/// 调整页面大小：Advanced 能力，当前基线先注册命令并返回规划中错误。
#[tauri::command]
pub fn resize_pdf(file: String, width: f32, height: f32) -> Result<String, String> {
    let _ = (file, width, height);
    Err(errors::unsupported("更改页面大小"))
}

/// 扁平化 PDF：Advanced 能力，当前基线先注册命令并返回规划中错误。
#[tauri::command]
pub fn flatten_pdf(file: String) -> Result<String, String> {
    let _ = file;
    Err(errors::unsupported("扁平化 PDF"))
}

/// RC4 密码保护 PDF：高风险安全能力，当前基线不启用。
#[tauri::command]
pub fn protect_pdf(file: String, password: String) -> Result<String, String> {
    let _ = (file, password);
    Err(errors::unsupported("用密码保护 PDF"))
}

/// AES 密码保护 PDF：高风险安全能力，当前基线不启用。
#[tauri::command]
pub fn protect_pdf_aes(file: String, user_password: String, owner_password: Option<String>) -> Result<String, String> {
    let _ = (file, user_password, owner_password);
    Err(errors::unsupported("AES 密码保护 PDF"))
}

/// 移除 PDF 密码：高风险安全能力，当前基线不启用。
#[tauri::command]
pub fn unlock_pdf(file: String, password: String) -> Result<String, String> {
    let _ = (file, password);
    Err(errors::unsupported("移除 PDF 密码"))
}

/// 页面重排：Advanced 能力，当前基线先注册命令并返回规划中错误。
#[tauri::command]
pub fn reorder_pages(file: String, new_order: Vec<u32>) -> Result<String, String> {
    let _ = (file, new_order);
    Err(errors::unsupported("PDF 页面重排"))
}

/// PDF 转图片：依赖渲染引擎，当前基线不启用。
#[tauri::command]
pub fn pdf_to_images(file: String, format: Option<String>) -> Result<Vec<String>, String> {
    let _ = (file, format);
    Err(errors::unsupported("PDF 转图像"))
}

/// HEIC 转 JPG：依赖系统 libheif，当前基线不启用。
#[tauri::command]
pub fn heic_to_jpg(file: String) -> Result<String, String> {
    let _ = file;
    Err(errors::unsupported("HEIC 转 JPG"))
}

/// WebP 转 JPG：当前先注册为规划中，后续图片 Sprint 再启用。
#[tauri::command]
pub fn webp_to_jpg(file: String) -> Result<String, String> {
    let _ = file;
    Err(errors::unsupported("WEBP 转 JPG"))
}

/// 提取 PDF 内部图像：Advanced 能力，当前基线不启用。
#[tauri::command]
pub fn extract_images(file: String) -> Result<Vec<String>, String> {
    let _ = file;
    Err(errors::unsupported("提取内部图像"))
}

/// 填写 PDF 表单：Advanced 能力，当前基线不启用。
#[tauri::command]
pub fn fill_pdf_form(file: String, fields: HashMap<String, String>) -> Result<String, String> {
    let _ = (file, fields);
    Err(errors::unsupported("填写 PDF"))
}

/// PDF 文字替换：Advanced 能力，当前基线不启用。
#[tauri::command]
pub fn replace_text(file: String, search_text: String, replace_text: String) -> Result<String, String> {
    let _ = (file, search_text, replace_text);
    Err(errors::unsupported("PDF 文字替换"))
}

/// 生成二维码：创建类能力，当前基线不启用。
#[tauri::command]
pub fn generate_qr(text: String) -> Result<String, String> {
    let _ = text;
    Err(errors::unsupported("生成二维码"))
}

/// 文档转 PDF：依赖 LibreOffice，当前基线不启用。
#[tauri::command]
pub fn word_to_pdf(file: String) -> Result<String, String> {
    let _ = file;
    Err(errors::unsupported("Word/文本转 PDF"))
}

/// PowerPoint 转 PDF：依赖 LibreOffice，当前基线不启用。
#[tauri::command]
pub fn ppt_to_pdf(file: String) -> Result<String, String> {
    let _ = file;
    Err(errors::unsupported("PowerPoint 转 PDF"))
}

/// Excel 转 PDF：依赖 LibreOffice，当前基线不启用。
#[tauri::command]
pub fn excel_to_pdf(file: String) -> Result<String, String> {
    let _ = file;
    Err(errors::unsupported("Excel 转 PDF"))
}

/// EPUB 转 PDF：依赖外部转换能力，当前基线不启用。
#[tauri::command]
pub fn epub_to_pdf(file: String) -> Result<String, String> {
    let _ = file;
    Err(errors::unsupported("EPUB 转 PDF"))
}

/// PDF 转 EPUB：依赖外部转换能力，当前基线不启用。
#[tauri::command]
pub fn pdf_to_epub(file: String) -> Result<String, String> {
    let _ = file;
    Err(errors::unsupported("PDF 转 EPUB"))
}

/// PDF 转 Word：依赖外部转换能力，当前基线不启用。
#[tauri::command]
pub fn pdf_to_word(file: String) -> Result<String, String> {
    let _ = file;
    Err(errors::unsupported("PDF 转 Word"))
}

/// PDF 转 PowerPoint：依赖外部转换能力，当前基线不启用。
#[tauri::command]
pub fn pdf_to_ppt(file: String) -> Result<String, String> {
    let _ = file;
    Err(errors::unsupported("PDF 转 PPT"))
}

/// PDF 转 Excel：依赖外部转换能力，当前基线不启用。
#[tauri::command]
pub fn pdf_to_excel(file: String) -> Result<String, String> {
    let _ = file;
    Err(errors::unsupported("PDF 转 Excel"))
}

/// PDF 转 HTML：Experimental 能力，当前基线不启用。
#[tauri::command]
pub fn pdf_to_html(file: String) -> Result<String, String> {
    let _ = file;
    Err(errors::unsupported("PDF 转 HTML"))
}

/// PDF 转 PDF/A：Experimental 能力，当前基线不启用。
#[tauri::command]
pub fn pdf_to_pdfa(file: String) -> Result<String, String> {
    let _ = file;
    Err(errors::unsupported("PDF 转 PDF/A"))
}

/// PDF 叠加：Advanced 能力，当前基线不启用。
#[tauri::command]
pub fn overlay_pdf(base: String, overlay: String) -> Result<String, String> {
    let _ = (base, overlay);
    Err(errors::unsupported("PDF 叠加"))
}

/// 优化 PDF：Advanced 能力，当前基线不启用。
#[tauri::command]
pub fn optimize_pdf(file: String) -> Result<String, String> {
    let _ = file;
    Err(errors::unsupported("优化 PDF"))
}

/// 修复 PDF：Experimental 能力，当前基线不启用。
#[tauri::command]
pub fn repair_pdf(file: String) -> Result<String, String> {
    let _ = file;
    Err(errors::unsupported("修复 PDF"))
}

/// 添加书签：Advanced 能力，当前基线不启用。
#[tauri::command]
pub fn add_bookmarks(file: String, bookmarks: Vec<Value>) -> Result<String, String> {
    let _ = (file, bookmarks);
    Err(errors::unsupported("为 PDF 添加书签"))
}

/// 页面裁切为两半：Advanced 能力，当前基线不启用。
#[tauri::command]
pub fn split_pages_half(file: String) -> Result<String, String> {
    let _ = file;
    Err(errors::unsupported("页面裁切为两半"))
}

/// 标记密文：Experimental 能力，当前基线不启用。
#[tauri::command]
pub fn redact_pdf(file: String, regions: Vec<Value>) -> Result<String, String> {
    let _ = (file, regions);
    Err(errors::unsupported("标记密文"))
}

/// N-up 排版：Advanced 能力，当前基线不启用。
#[tauri::command]
pub fn n_up_pdf(file: String, pages_per_sheet: u32) -> Result<String, String> {
    let _ = (file, pages_per_sheet);
    Err(errors::unsupported("每页页面数"))
}

/// 添加注释：Experimental 能力，当前基线不启用。
#[tauri::command]
pub fn add_annotations(file: String, annotations: Vec<Value>) -> Result<String, String> {
    let _ = (file, annotations);
    Err(errors::unsupported("注释 PDF"))
}

/// 比较 PDF：Experimental 能力，当前基线不启用。
#[tauri::command]
pub fn compare_pdfs(base: String, compare: String) -> Result<String, String> {
    let _ = (base, compare);
    Err(errors::unsupported("比较 PDF 文件"))
}

/// Markdown 文件转 PDF：转换类能力，当前基线不启用。
#[tauri::command]
pub fn markdown_to_pdf(file: String) -> Result<String, String> {
    let _ = file;
    Err(errors::unsupported("Markdown 转 PDF"))
}

/// Markdown 文本转 PDF：账单/求职申请生成使用，当前基线不启用。
#[tauri::command]
pub fn markdown_text_to_pdf(markdown: String) -> Result<String, String> {
    let _ = markdown;
    Err(errors::unsupported("Markdown 文本生成 PDF"))
}

/// 创建可填写 PDF 表单：Experimental 能力，当前基线不启用。
#[tauri::command]
pub fn create_form_pdf(fields: Vec<Value>) -> Result<String, String> {
    let _ = fields;
    Err(errors::unsupported("创建可填写表单"))
}

/// 在已有 PDF 上叠加表单字段：Experimental 能力，当前基线不启用。
#[tauri::command]
pub fn create_form_overlay(file: String, fields: Vec<Value>) -> Result<String, String> {
    let _ = (file, fields);
    Err(errors::unsupported("表单字段叠加"))
}

/// PDF 添加文字：Advanced 能力，当前基线不启用。
#[tauri::command]
pub fn edit_pdf_add_text(
    file: String,
    page: u32,
    x: f32,
    y: f32,
    text: String,
    font_size: Option<f32>,
    r: Option<f32>,
    g: Option<f32>,
    b: Option<f32>,
) -> Result<String, String> {
    let _ = (file, page, x, y, text, font_size, r, g, b);
    Err(errors::unsupported("PDF 编辑"))
}

/// 网页转 PDF：涉及联网和渲染依赖，第一阶段不启用。
#[tauri::command]
pub fn web_to_pdf(url: String) -> Result<String, String> {
    let _ = url;
    Err(errors::unsupported("网页转 PDF"))
}

/// PDF 签署：签名能力尚未进入第一阶段。
#[tauri::command]
pub fn sign_pdf(
    file: String,
    signature_image: String,
    page: u32,
    x: f32,
    y: f32,
    width: f32,
    height: f32,
) -> Result<String, String> {
    let _ = (file, signature_image, page, x, y, width, height);
    Err(errors::unsupported("PDF 签署"))
}

/// 生成随机密码：本地生成，不写入日志，不依赖后端文件处理。
#[tauri::command]
pub fn generate_password(length: Option<u8>) -> Result<String, String> {
    let length = length.unwrap_or(16).clamp(8, 64) as usize;
    let alphabet = b"ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%^&*";
    let mut seed = chrono::Local::now().timestamp_nanos_opt().unwrap_or_default() as u64;
    let mut out = String::with_capacity(length);
    for _ in 0..length {
        seed = seed.wrapping_mul(6364136223846793005).wrapping_add(1);
        let idx = (seed as usize) % alphabet.len();
        out.push(alphabet[idx] as char);
    }
    Ok(out)
}

#[derive(Debug, Deserialize)]
struct _Reserved;

/// 对 Advanced 的安全复制占位：当前仅用于不会误导处理结果的元数据入口。
fn copy_as_advanced(tool_id: &str, file: &str) -> Result<String, String> {
    let output = pdf_ops::tool_output_path(tool_id, file, "pdf")?;
    pdf_ops::save_pdf_copy(file, &output)?;
    Ok(output)
}

/// 跨平台打开路径：Windows 使用 explorer，macOS 使用 open，Linux 使用 xdg-open。
fn open_path(path: &str) -> Result<(), String> {
    #[cfg(target_os = "windows")]
    {
        std::process::Command::new("explorer")
            .arg(path)
            .spawn()
            .map_err(|e| format!("无法打开路径: {e}"))?;
    }
    #[cfg(target_os = "macos")]
    {
        std::process::Command::new("open")
            .arg(path)
            .spawn()
            .map_err(|e| format!("无法打开路径: {e}"))?;
    }
    #[cfg(all(unix, not(target_os = "macos")))]
    {
        std::process::Command::new("xdg-open")
            .arg(path)
            .spawn()
            .map_err(|e| format!("无法打开路径: {e}"))?;
    }
    Ok(())
}

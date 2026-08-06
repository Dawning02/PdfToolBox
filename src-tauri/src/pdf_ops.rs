use base64::Engine;
use lopdf::{Document, Object, ObjectId, Stream};
use serde::Serialize;
use serde_json::json;
use std::collections::HashMap;
use std::fs;
use std::path::Path;

use crate::output;

/// 分割后的单个 PDF 文件信息：保持旧前端 `SplitResult` 可直接消费。
#[derive(Debug, Clone, Serialize)]
pub struct SplitFileInfo {
    pub path: String,
    pub name: String,
    pub pages: u32,
}

/// 分割操作返回值：字段保持 snake_case，兼容当前前端读取 `output_dir`。
#[derive(Debug, Clone, Serialize)]
pub struct SplitResult {
    pub files: Vec<SplitFileInfo>,
    pub output_dir: String,
}

/// 按页旋转参数：前端传入 `{ page, angle }` 数组，Tauri 自动反序列化。
#[derive(Debug, Clone, serde::Deserialize)]
pub struct PageRotation {
    pub page: u32,
    pub angle: i32,
}

/// 生成临时输出文件路径：兼容旧命令层调用。
pub fn temp_path(ext: &str) -> String {
    output::make_output_path("temp", "output", ext)
        .unwrap_or_else(|_| std::env::temp_dir().join(format!("output.{ext}")))
        .to_string_lossy()
        .to_string()
}

/// 创建 PDF 处理输出路径，目录使用工具 ID 分组。
pub fn tool_output_path(tool_id: &str, input_path: &str, ext: &str) -> Result<String, String> {
    Ok(output::make_output_path(tool_id, input_path, ext)?
        .to_string_lossy()
        .to_string())
}

/// 创建分割输出目录：以工具 ID 和时间戳分组，避免多文件结果互相覆盖。
pub fn split_output_dir(tool_id: &str) -> Result<String, String> {
    Ok(output::make_tool_output_dir(tool_id)?
        .to_string_lossy()
        .to_string())
}

/// 校验本地输入文件存在，避免后续 PDF 解析返回过于底层的错误。
pub fn ensure_file_exists(path: &str) -> Result<(), String> {
    if path.trim().is_empty() {
        return Err("请选择文件后再处理".to_string());
    }
    if !Path::new(path).is_file() {
        return Err("文件不存在或无法访问，请重新选择文件".to_string());
    }
    Ok(())
}

/// 解析页码表达式：支持 `all`、单页 `3`、范围 `2-5` 和逗号组合 `1,3-5`。
pub fn parse_page_spec(spec: &str, total_pages: u32) -> Result<Vec<u32>, String> {
    if total_pages == 0 {
        return Err("PDF 文件为空".to_string());
    }
    let spec = spec.trim();
    if spec.eq_ignore_ascii_case("all") {
        return Ok((1..=total_pages).collect());
    }
    if spec.is_empty() {
        return Err("页码范围不能为空".to_string());
    }

    let mut pages = Vec::new();
    for part in spec.split(',').map(str::trim).filter(|p| !p.is_empty()) {
        if let Some((start, end)) = part.split_once('-') {
            let start = parse_page_number(start, total_pages)?;
            let end = parse_page_number(end, total_pages)?;
            if start > end {
                return Err(format!("页码范围无效: {start}-{end}"));
            }
            pages.extend(start..=end);
        } else {
            pages.push(parse_page_number(part, total_pages)?);
        }
    }

    pages.sort_unstable();
    pages.dedup();
    if pages.is_empty() {
        Err("页码范围不能为空".to_string())
    } else {
        Ok(pages)
    }
}

/// 解析单个页码并校验上下界。
fn parse_page_number(value: &str, total_pages: u32) -> Result<u32, String> {
    let page = value
        .trim()
        .parse::<u32>()
        .map_err(|_| format!("无效页码: {}", value.trim()))?;
    if page < 1 || page > total_pages {
        Err(format!("页码 {page} 超出范围，共 {total_pages} 页"))
    } else {
        Ok(page)
    }
}

/// 合并多个 PDF 文件：复制对象并重映射 ObjectId，重新构建扁平页面树。
pub fn merge_pdfs(input_paths: &[String], output_path: &str) -> Result<(), String> {
    if input_paths.len() < 2 {
        return Err("请至少选择 2 个 PDF 文件".to_string());
    }

    let mut merged = Document::new();
    let mut next_id = 1u32;
    let mut all_page_ids = Vec::new();

    for path in input_paths {
        ensure_file_exists(path)?;
        let source = Document::load(path).map_err(|e| format!("无法加载 PDF: {e}"))?;
        let source_page_ids: Vec<ObjectId> = source.get_pages().values().copied().collect();
        if source_page_ids.is_empty() {
            return Err("PDF 文件为空，无法合并".to_string());
        }

        let id_map: HashMap<ObjectId, ObjectId> = source
            .objects
            .keys()
            .enumerate()
            .map(|(i, &old_id)| (old_id, (next_id + i as u32, 0)))
            .collect();

        for (old_id, obj) in &source.objects {
            let new_id = id_map
                .get(old_id)
                .copied()
                .ok_or_else(|| "对象 ID 映射缺失".to_string())?;
            let mut new_obj = obj.clone();
            remap_object(&mut new_obj, &id_map);
            merged.objects.insert(new_id, new_obj);
        }

        for page_id in &source_page_ids {
            if let Some(&new_id) = id_map.get(page_id) {
                all_page_ids.push(new_id);
            }
        }
        next_id += source.objects.len() as u32;
    }

    if all_page_ids.is_empty() {
        return Err("没有可合并的页面".to_string());
    }
    merged.max_id = next_id.saturating_sub(1);
    build_page_tree(&mut merged, &all_page_ids);
    save_document(&mut merged, output_path)
}

/// 按固定页数分割 PDF：每 N 页输出一个文件，返回旧版 SplitResult。
pub fn split_pdf_by_pages(input_path: &str, pages_per_group: u32) -> Result<SplitResult, String> {
    ensure_file_exists(input_path)?;
    if pages_per_group == 0 {
        return Err("每组页数必须大于 0".to_string());
    }

    let total = page_count(input_path)?;
    let output_dir = split_output_dir("split")?;
    let stem = file_stem(input_path);
    let mut files = Vec::new();
    let group_count = (total + pages_per_group - 1) / pages_per_group;

    for i in 0..group_count {
        let start = i * pages_per_group + 1;
        let end = (start + pages_per_group - 1).min(total);
        let output_path = Path::new(&output_dir)
            .join(format!("{}_第{}部分.pdf", stem, i + 1))
            .to_string_lossy()
            .to_string();
        keep_pages(input_path, &output_path, &(start..=end).collect::<Vec<_>>())?;
        files.push(SplitFileInfo {
            path: output_path,
            name: format!("第{}部分", i + 1),
            pages: end - start + 1,
        });
    }

    Ok(SplitResult { files, output_dir })
}

/// 按页码范围分割 PDF：逗号分隔的每个片段各输出一个文件。
pub fn split_pdf_by_ranges(input_path: &str, ranges: Option<&str>) -> Result<SplitResult, String> {
    ensure_file_exists(input_path)?;
    let total = page_count(input_path)?;
    let groups = parse_split_groups(ranges, total)?;
    let output_dir = split_output_dir("split")?;
    let stem = file_stem(input_path);
    let mut files = Vec::new();

    for (idx, pages) in groups.iter().enumerate() {
        let output_path = Path::new(&output_dir)
            .join(format!("{}_第{}部分.pdf", stem, idx + 1))
            .to_string_lossy()
            .to_string();
        keep_pages(input_path, &output_path, pages)?;
        files.push(SplitFileInfo {
            path: output_path,
            name: format!("第{}部分", idx + 1),
            pages: pages.len() as u32,
        });
    }

    Ok(SplitResult { files, output_dir })
}

/// 压缩 PDF：解压后清理对象并重新压缩，等级 1-3 目前共用稳定压缩路径。
pub fn compress_pdf(input_path: &str, output_path: &str, _level: u8) -> Result<(), String> {
    ensure_file_exists(input_path)?;
    let mut doc = Document::load(input_path).map_err(|e| format!("无法加载 PDF: {e}"))?;
    doc.decompress();
    doc.prune_objects();
    doc.compress();
    save_document(&mut doc, output_path)
}

/// 旋转页面：支持 `all` 或页码表达式，角度按 90/180/270 归一化。
pub fn rotate_pages(input_path: &str, output_path: &str, pages: &str, angle: i32) -> Result<(), String> {
    ensure_file_exists(input_path)?;
    let mut doc = Document::load(input_path).map_err(|e| format!("无法加载 PDF: {e}"))?;
    let total = doc.get_pages().len() as u32;
    let targets = parse_page_spec(pages, total)?;
    let page_map = doc.get_pages();
    let target_ids: Vec<ObjectId> = targets
        .iter()
        .filter_map(|page| page_map.get(page).copied())
        .collect();
    rotate_page_ids(&mut doc, &target_ids, angle)?;
    save_document(&mut doc, output_path)
}

/// 按页独立旋转：每个页面可以设置不同角度，未指定页面保持不变。
pub fn rotate_pages_per_page(input_path: &str, output_path: &str, rotations: &[PageRotation]) -> Result<(), String> {
    ensure_file_exists(input_path)?;
    if rotations.is_empty() {
        return Err("请至少设置一个页面的旋转角度".to_string());
    }
    let mut doc = Document::load(input_path).map_err(|e| format!("无法加载 PDF: {e}"))?;
    let page_map = doc.get_pages();
    for rotation in rotations {
        let page_id = page_map
            .get(&rotation.page)
            .copied()
            .ok_or_else(|| format!("页码 {} 不存在", rotation.page))?;
        rotate_page_ids(&mut doc, &[page_id], rotation.angle)?;
    }
    save_document(&mut doc, output_path)
}

/// 删除指定页面：不能删除全部页面，避免输出空 PDF。
pub fn delete_pages(input_path: &str, output_path: &str, page_spec: &str) -> Result<(), String> {
    ensure_file_exists(input_path)?;
    let mut doc = Document::load(input_path).map_err(|e| format!("无法加载 PDF: {e}"))?;
    let total = doc.get_pages().len() as u32;
    let pages = parse_page_spec(page_spec, total)?;
    if pages.len() as u32 >= total {
        return Err("不能删除所有页面".to_string());
    }
    doc.delete_pages(&pages);
    save_document(&mut doc, output_path)
}

/// 提取指定页面：保留页码表达式命中的页面，其余页面删除。
pub fn extract_pages(input_path: &str, output_path: &str, page_spec: &str) -> Result<(), String> {
    ensure_file_exists(input_path)?;
    let total = page_count(input_path)?;
    let keep = parse_page_spec(page_spec, total)?;
    keep_pages(input_path, output_path, &keep)
}

/// 添加水印：在每页追加简单文本内容流，使用 Helvetica 字体资源。
pub fn add_watermark(input_path: &str, output_path: &str, text: &str, opacity: f32, angle: i32) -> Result<(), String> {
    ensure_file_exists(input_path)?;
    if text.trim().is_empty() {
        return Err("水印文本不能为空".to_string());
    }
    let mut doc = Document::load(input_path).map_err(|e| format!("无法加载 PDF: {e}"))?;
    doc.decompress();
    let page_ids: Vec<ObjectId> = doc.get_pages().values().copied().collect();
    for page_id in page_ids {
        ensure_text_resources(&mut doc, page_id, Some(opacity))?;
        let content = format!(
            "q /GS1 gs BT /F1 36 Tf 0 g 180 420 Td {} 0 0 {} 0 0 Tm ({}) Tj ET Q\n",
            if angle == 0 { 1.0 } else { 0.7071 },
            if angle == 0 { 1.0 } else { 0.7071 },
            escape_pdf_text(text)
        );
        let _ = doc.add_page_contents(page_id, content.into_bytes());
    }
    save_document(&mut doc, output_path)
}

/// 添加页码：在每页追加页码文本内容流，支持常用六个位置。
pub fn add_page_numbers(input_path: &str, output_path: &str, position: &str, start_num: u32) -> Result<(), String> {
    ensure_file_exists(input_path)?;
    let mut doc = Document::load(input_path).map_err(|e| format!("无法加载 PDF: {e}"))?;
    doc.decompress();
    let pages: Vec<(u32, ObjectId)> = doc.get_pages().iter().map(|(&n, &id)| (n, id)).collect();
    let total = pages.len() as u32;
    for (page_num, page_id) in pages {
        ensure_text_resources(&mut doc, page_id, None)?;
        let (x, y) = page_number_position(position);
        let text = format!("{}", start_num + page_num - 1);
        let content = format!("q BT /F1 10 Tf 0 g {x:.1} {y:.1} Td ({text}) Tj ET Q\n");
        let _ = doc.add_page_contents(page_id, content.into_bytes());
    }
    if total == 0 {
        return Err("PDF 文件为空".to_string());
    }
    save_document(&mut doc, output_path)
}

/// 提取 PDF 文本到 txt 文件：适合真实文本 PDF，扫描件可能没有可提取文本。
pub fn pdf_to_text(input_path: &str, output_path: &str) -> Result<(), String> {
    ensure_file_exists(input_path)?;
    let bytes = fs::read(input_path).map_err(|e| format!("无法读取 PDF 文件: {e}"))?;
    let text = pdf_extract::extract_text_from_mem(&bytes).map_err(|e| format!("文本提取失败: {e}"))?;
    fs::write(output_path, text).map_err(|e| format!("无法写入文本文件: {e}"))?;
    Ok(())
}

/// 将多张图片合成为一个 PDF：每张图片创建一页，按图片尺寸设置页面大小。
pub fn images_to_pdf(input_paths: &[String], output_path: &str) -> Result<(), String> {
    use std::io::Cursor;

    if input_paths.is_empty() {
        return Err("请至少选择一张图片".to_string());
    }
    let mut doc = Document::new();
    let mut page_ids = Vec::new();

    for img_path in input_paths {
        ensure_file_exists(img_path)?;
        let img = image::open(img_path).map_err(|e| format!("无法加载图片: {e}"))?;
        let (w, h) = (img.width() as f32, img.height() as f32);
        let (pt_w, pt_h) = ((w * 0.75).max(1.0), (h * 0.75).max(1.0));
        let mut buffer = Cursor::new(Vec::new());
        img.write_to(&mut buffer, image::ImageFormat::Jpeg)
            .map_err(|e| format!("图片编码失败: {e}"))?;
        let image_id = doc.add_object(Object::Stream(image_stream(buffer.into_inner(), img.width(), img.height())));
        let content_id = doc.add_object(Stream::new(
            lopdf::Dictionary::new(),
            format!("q {pt_w:.2} 0 0 {pt_h:.2} 0 0 cm /I Do Q\n").into_bytes(),
        ));

        let page_id = doc.new_object_id();
        let mut page = lopdf::Dictionary::new();
        page.set("Type", Object::Name(b"Page".to_vec()));
        page.set("MediaBox", Object::Array(vec![Object::Real(0.0), Object::Real(0.0), Object::Real(pt_w), Object::Real(pt_h)]));
        page.set("Contents", Object::Reference(content_id));
        let mut xobjects = lopdf::Dictionary::new();
        xobjects.set("I", Object::Reference(image_id));
        let mut resources = lopdf::Dictionary::new();
        resources.set("XObject", Object::Dictionary(xobjects));
        page.set("Resources", Object::Dictionary(resources));
        doc.objects.insert(page_id, Object::Dictionary(page));
        page_ids.push(page_id);
    }

    build_page_tree(&mut doc, &page_ids);
    save_document(&mut doc, output_path)
}

/// 读取 PDF 信息：返回页数、版本和基础元数据，供旋转预览等前端流程使用。
pub fn get_pdf_info(input_path: &str) -> Result<serde_json::Value, String> {
    ensure_file_exists(input_path)?;
    let doc = Document::load(input_path).map_err(|e| format!("无法加载 PDF: {e}"))?;
    Ok(json!({
        "pages": doc.get_pages().len(),
        "version": doc.version,
    }))
}

/// 读取文件并返回 Base64：供前端 pdf.js 在 Tauri 环境中预览本地 PDF。
pub fn read_file_base64(path: &str) -> Result<String, String> {
    ensure_file_exists(path)?;
    let data = fs::read(path).map_err(|e| format!("读取文件失败: {e}"))?;
    Ok(base64::engine::general_purpose::STANDARD.encode(data))
}

/// 将 Base64 数据保存为临时文件：摄像头和前端渲染导出场景使用。
pub fn save_base64_to_file(base64_data: &str, output_path: &str) -> Result<(), String> {
    let payload = base64_data
        .split_once(',')
        .map(|(_, data)| data)
        .unwrap_or(base64_data)
        .trim();
    let bytes = base64::engine::general_purpose::STANDARD
        .decode(payload)
        .map_err(|e| format!("Base64 数据解码失败: {e}"))?;
    fs::write(output_path, bytes).map_err(|e| format!("写入文件失败: {e}"))?;
    Ok(())
}

/// 复制并重新保存 PDF：作为非 Core 高级工具的本地安全占位处理。
pub fn save_pdf_copy(input_path: &str, output_path: &str) -> Result<(), String> {
    ensure_file_exists(input_path)?;
    let mut doc = Document::load(input_path).map_err(|e| format!("无法加载 PDF: {e}"))?;
    save_document(&mut doc, output_path)
}

/// 获取 PDF 页数。
pub fn page_count(input_path: &str) -> Result<u32, String> {
    ensure_file_exists(input_path)?;
    let doc = Document::load(input_path).map_err(|e| format!("无法加载 PDF: {e}"))?;
    let total = doc.get_pages().len() as u32;
    if total == 0 {
        Err("PDF 文件为空".to_string())
    } else {
        Ok(total)
    }
}

/// 保存文档并统一中文错误。
fn save_document(doc: &mut Document, output_path: &str) -> Result<(), String> {
    doc.save(output_path)
        .map_err(|e| format!("无法写入输出文件: {e}"))?;
    Ok(())
}

/// 只保留指定页面，其余页面删除。
fn keep_pages(input_path: &str, output_path: &str, keep_pages: &[u32]) -> Result<(), String> {
    if keep_pages.is_empty() {
        return Err("请指定要保留的页面".to_string());
    }
    let mut doc = Document::load(input_path).map_err(|e| format!("无法加载 PDF: {e}"))?;
    let total = doc.get_pages().len() as u32;
    let delete: Vec<u32> = (1..=total).filter(|page| !keep_pages.contains(page)).collect();
    doc.delete_pages(&delete);
    save_document(&mut doc, output_path)
}

/// 按 split 的逗号片段解析分组，每个片段对应一个输出文件。
fn parse_split_groups(ranges: Option<&str>, total_pages: u32) -> Result<Vec<Vec<u32>>, String> {
    match ranges.map(str::trim).filter(|r| !r.is_empty()) {
        Some(ranges) => ranges
            .split(',')
            .map(|part| parse_page_spec(part, total_pages))
            .collect(),
        None => Ok((1..=total_pages).map(|page| vec![page]).collect()),
    }
}

/// 旋转指定页面对象。
fn rotate_page_ids(doc: &mut Document, page_ids: &[ObjectId], angle: i32) -> Result<(), String> {
    let normalized = angle.rem_euclid(360);
    if ![0, 90, 180, 270].contains(&normalized) {
        return Err("旋转角度必须是 0、90、180 或 270".to_string());
    }
    for page_id in page_ids {
        let dict = doc
            .get_dictionary_mut(*page_id)
            .map_err(|_| "无法读取页面对象".to_string())?;
        let current = dict.get(b"Rotate").ok().and_then(|v| v.as_i64().ok()).unwrap_or(0);
        dict.set("Rotate", Object::Integer((current + normalized as i64).rem_euclid(360)));
    }
    Ok(())
}

/// 确保页面包含 Helvetica 字体资源；需要透明度时同时补 ExtGState。
fn ensure_text_resources(doc: &mut Document, page_id: ObjectId, opacity: Option<f32>) -> Result<(), String> {
    let dict = doc
        .get_dictionary_mut(page_id)
        .map_err(|_| "无法读取页面资源".to_string())?;
    let mut resources = dict
        .get(b"Resources")
        .ok()
        .and_then(|v| v.as_dict().ok())
        .cloned()
        .unwrap_or_else(lopdf::Dictionary::new);

    let mut fonts = resources
        .get(b"Font")
        .ok()
        .and_then(|v| v.as_dict().ok())
        .cloned()
        .unwrap_or_else(lopdf::Dictionary::new);
    let mut font = lopdf::Dictionary::new();
    font.set("Type", Object::Name(b"Font".to_vec()));
    font.set("Subtype", Object::Name(b"Type1".to_vec()));
    font.set("BaseFont", Object::Name(b"Helvetica".to_vec()));
    fonts.set("F1", Object::Dictionary(font));
    resources.set("Font", Object::Dictionary(fonts));

    if let Some(opacity) = opacity {
        let mut ext = resources
            .get(b"ExtGState")
            .ok()
            .and_then(|v| v.as_dict().ok())
            .cloned()
            .unwrap_or_else(lopdf::Dictionary::new);
        let mut gs = lopdf::Dictionary::new();
        let value = opacity.clamp(0.0, 1.0);
        gs.set("Type", Object::Name(b"ExtGState".to_vec()));
        gs.set("ca", Object::Real(value));
        gs.set("CA", Object::Real(value));
        ext.set("GS1", Object::Dictionary(gs));
        resources.set("ExtGState", Object::Dictionary(ext));
    }

    dict.set("Resources", Object::Dictionary(resources));
    Ok(())
}

/// 计算页码显示位置。
fn page_number_position(position: &str) -> (f32, f32) {
    match position {
        "top-left" => (50.0, 800.0),
        "top-center" => (297.0, 800.0),
        "top-right" => (545.0, 800.0),
        "bottom-left" => (50.0, 30.0),
        "bottom-right" => (545.0, 30.0),
        _ => (297.0, 30.0),
    }
}

/// 创建 PDF 图像对象流。
fn image_stream(data: Vec<u8>, width: u32, height: u32) -> Stream {
    let mut stream = Stream::new(lopdf::Dictionary::new(), data);
    stream.dict.set("Type", Object::Name(b"XObject".to_vec()));
    stream.dict.set("Subtype", Object::Name(b"Image".to_vec()));
    stream.dict.set("Width", Object::Integer(width as i64));
    stream.dict.set("Height", Object::Integer(height as i64));
    stream.dict.set("ColorSpace", Object::Name(b"DeviceRGB".to_vec()));
    stream.dict.set("BitsPerComponent", Object::Integer(8));
    stream
}

/// 转义 PDF 文本字面量中的括号和反斜杠。
fn escape_pdf_text(value: &str) -> String {
    value
        .chars()
        .flat_map(|ch| match ch {
            '(' | ')' | '\\' => format!("\\{ch}").chars().collect::<Vec<_>>(),
            ch => vec![ch],
        })
        .collect()
}

/// 获取文件名主干，用于生成分割结果文件名。
fn file_stem(path: &str) -> String {
    output::sanitize_segment(
        &Path::new(path)
            .file_stem()
            .map(|s| s.to_string_lossy().to_string())
            .unwrap_or_else(|| "output".to_string()),
    )
}

/// 重映射 PDF 对象中的引用，避免合并时对象 ID 冲突。
fn remap_object(obj: &mut Object, id_map: &HashMap<ObjectId, ObjectId>) {
    match obj {
        Object::Reference(id) => {
            if let Some(&new_id) = id_map.get(id) {
                *id = new_id;
            }
        }
        Object::Array(items) => {
            for item in items {
                remap_object(item, id_map);
            }
        }
        Object::Dictionary(dict) => {
            for (_, value) in dict.iter_mut() {
                remap_object(value, id_map);
            }
        }
        Object::Stream(stream) => {
            for (_, value) in stream.dict.iter_mut() {
                remap_object(value, id_map);
            }
        }
        _ => {}
    }
}

/// 重建扁平页面树：所有页面挂到新的 Pages 根节点，Catalog 指向新的页面树。
fn build_page_tree(doc: &mut Document, page_ids: &[ObjectId]) {
    let pages_id = doc.new_object_id();
    let mut pages = lopdf::Dictionary::new();
    pages.set("Type", Object::Name(b"Pages".to_vec()));
    pages.set("Count", Object::Integer(page_ids.len() as i64));
    pages.set(
        "Kids",
        Object::Array(page_ids.iter().copied().map(Object::Reference).collect()),
    );

    for page_id in page_ids {
        if let Some(page_obj) = doc.objects.get_mut(page_id) {
            if let Ok(dict) = page_obj.as_dict_mut() {
                dict.set("Parent", Object::Reference(pages_id));
            }
        }
    }

    doc.objects.insert(pages_id, Object::Dictionary(pages));
    let catalog_id = doc.new_object_id();
    let mut catalog = lopdf::Dictionary::new();
    catalog.set("Type", Object::Name(b"Catalog".to_vec()));
    catalog.set("Pages", Object::Reference(pages_id));
    doc.objects.insert(catalog_id, Object::Dictionary(catalog));
    doc.trailer.set("Root", Object::Reference(catalog_id));
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn page_ranges_parse_commas_and_ranges() {
        let pages = parse_page_spec("1,3-5", 6).expect("页码范围应该有效");

        assert_eq!(pages, vec![1, 3, 4, 5]);
    }

    #[test]
    fn page_ranges_reject_out_of_bounds_values() {
        let err = parse_page_spec("1,9", 6).expect_err("越界页码应该失败");

        assert!(err.contains("页码"));
    }
}

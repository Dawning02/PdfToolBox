#![allow(linker_messages)]

pub mod commands;
pub mod errors;
pub mod output;
pub mod pdf_ops;

#[allow(unused_imports)]
use tauri::Manager;

/// 启动 Tauri 应用：注册前端当前会调用的命令，第一阶段不启用 shell 插件以避开已知兼容风险。
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .setup(|_app| Ok(()))
        .invoke_handler(tauri::generate_handler![
            commands::merge_pdfs,
            commands::split_pdf_pages,
            commands::split_pdf_by_pages,
            commands::split_pdf_ranges,
            commands::split_pdf_by_ranges,
            commands::compress_pdf,
            commands::rotate_pages,
            commands::rotate_pages_per_page,
            commands::delete_pages,
            commands::extract_pages,
            commands::add_watermark,
            commands::add_page_numbers,
            commands::pdf_to_text,
            commands::images_to_pdf,
            commands::get_pdf_info,
            commands::read_pdf_bytes,
            commands::save_image_base64,
            commands::save_file_to,
            commands::open_file_location,
            commands::open_folder_and_select,
            commands::set_pdf_info,
            commands::crop_pdf,
            commands::resize_pdf,
            commands::flatten_pdf,
            commands::protect_pdf,
            commands::protect_pdf_aes,
            commands::unlock_pdf,
            commands::reorder_pages,
            commands::pdf_to_images,
            commands::heic_to_jpg,
            commands::webp_to_jpg,
            commands::extract_images,
            commands::fill_pdf_form,
            commands::replace_text,
            commands::generate_qr,
            commands::word_to_pdf,
            commands::ppt_to_pdf,
            commands::excel_to_pdf,
            commands::epub_to_pdf,
            commands::pdf_to_epub,
            commands::pdf_to_word,
            commands::pdf_to_ppt,
            commands::pdf_to_excel,
            commands::pdf_to_html,
            commands::pdf_to_pdfa,
            commands::overlay_pdf,
            commands::optimize_pdf,
            commands::repair_pdf,
            commands::add_bookmarks,
            commands::split_pages_half,
            commands::redact_pdf,
            commands::n_up_pdf,
            commands::add_annotations,
            commands::compare_pdfs,
            commands::markdown_to_pdf,
            commands::markdown_text_to_pdf,
            commands::create_form_pdf,
            commands::create_form_overlay,
            commands::edit_pdf_add_text,
            commands::web_to_pdf,
            commands::sign_pdf,
            commands::generate_password,
        ])
        .run(tauri::generate_context!())
        .expect("Tauri 应用启动失败");
}

import React, { useState, useEffect, useRef } from 'react';
import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowLeft,
  Upload,
  FileText,
  X,
  Download,
  CheckCircle2,
  Settings2,
  ShieldCheck,
  Layers,
  Scissors,
  Shrink,
  ShieldHalf,
  Lock,
  Replace,
  FolderOpen,
  Save,
  Crop,
  StretchHorizontal,
  Edit3,
  RotateCw,
  RotateCcw,
  Rotate3D,
  Trash2,
  FileUp,
  LayoutGrid,
  ListOrdered,
  Unlock,
  FileImage,
  Info,
  QrCode,
  Bookmark,
  BookOpenCheck,
  EyeOff,
  Grid3X3,
  MessageSquareText,
  Key,
  SplitSquareHorizontal,
  Terminal,
  HeartPulse,
  Globe,
  Signature,
  Camera,
  Calculator,
} from 'lucide-react';
import { Tool, ToolRunResponse, ToolRunState } from './types';
import { invoke } from '@tauri-apps/api/core';
import { open as dialogOpen, save as dialogSave } from '@tauri-apps/plugin-dialog';
import PdfPreview from './PdfPreview';
import { runToolCommand } from './lib/command-adapters.ts';
import { getPrimaryOutputPath } from './lib/result-utils.ts';
import { ProcessPanel } from './features/tool-workspace/ProcessPanel.tsx';
import { ResultPanel } from './features/tool-workspace/ResultPanel.tsx';

interface ToolDetailViewProps {
  tool: Tool;
  onBack: () => void;
  iconMap: Record<string, React.ElementType>;
}

// ─── Command Mapping ───

interface CmdConfig {
  cmd: string;
  multiple?: boolean;  // accepts multiple files
  getArgs: (files: string[], ui: Record<string, any>) => Record<string, any>;
}

const CMD_MAP: Record<string, CmdConfig> = {
  merge: {
    cmd: 'merge_pdfs',
    multiple: true,
    getArgs: (files) => ({ files }),
  },
  split: {
    cmd: 'merge_pdfs', // placeholder, handled directly in handleProcess
    getArgs: () => ({}),
  },
  compress: {
    cmd: 'compress_pdf',
    getArgs: (files, ui) => ({ file: files[0], level: ui.level || 2 }),
  },
  rotate: {
    cmd: 'rotate_pages',
    getArgs: (files, ui) => ({ file: files[0], pages: ui.pages || 'all', angle: ui.angle || 90 }),
  },
  delete: {
    cmd: 'delete_pages',
    getArgs: (files, ui) => ({ file: files[0], pages: ui.pages || '1' }),
  },
  'extract-pages': {
    cmd: 'extract_pages',
    getArgs: (files, ui) => ({ file: files[0], pages: ui.pages || '1' }),
  },
  reorder: {
    cmd: 'reorder_pages',
    getArgs: (files, ui) => ({ file: files[0], new_order: ui.newOrder || [1] }),
  },
  watermark: {
    cmd: 'add_watermark',
    getArgs: (files, ui) => ({
      file: files[0],
      text: ui.watermarkText || 'WATERMARK',
      opacity: ui.opacity ?? 0.3,
      angle: ui.angle ?? 45,
    }),
  },
  'page-num': {
    cmd: 'add_page_numbers',
    getArgs: (files, ui) => ({
      file: files[0],
      position: ui.position || 'bottom-center',
      start_num: ui.startNum || 1,
    }),
  },
  'pdf-to-text': {
    cmd: 'pdf_to_text',
    getArgs: (files) => ({ file: files[0] }),
  },
  'img-to-pdf': {
    cmd: 'images_to_pdf',
    multiple: true,
    getArgs: (files) => ({ files }),
  },
  'pdf-to-img': {
    cmd: 'pdf_to_images',
    getArgs: (files, ui) => ({ file: files[0], format: ui.format || 'png' }),
  },
  'heic-to-jpg': {
    cmd: 'heic_to_jpg',
    getArgs: (files) => ({ file: files[0] }),
  },
  'webp-to-jpg': {
    cmd: 'webp_to_jpg',
    getArgs: (files) => ({ file: files[0] }),
  },
  'img-extract': {
    cmd: 'extract_images',
    getArgs: (files) => ({ file: files[0] }),
  },
  'meta-edit': {
    cmd: 'set_pdf_info',
    getArgs: (files, ui) => ({ file: files[0], metadata: ui.metadata || {} }),
  },
  'meta-remove': {
    cmd: 'set_pdf_info',
    getArgs: (files) => ({ file: files[0], metadata: { Title: '', Author: '', Subject: '' } }),
  },
  crop: {
    cmd: 'crop_pdf',
    getArgs: (files, ui) => ({
      file: files[0],
      x: ui.x || 0,
      y: ui.y || 0,
      width: ui.width || 595,
      height: ui.height || 842,
    }),
  },
  resize: {
    cmd: 'resize_pdf',
    getArgs: (files, ui) => ({
      file: files[0],
      width: ui.width || 595,
      height: ui.height || 842,
    }),
  },
  flatten: {
    cmd: 'flatten_pdf',
    getArgs: (files) => ({ file: files[0] }),
  },
  protect: {
    cmd: 'protect_pdf',
    getArgs: (files, ui) => ({ file: files[0], password: ui.password || '' }),
  },
  unlock: {
    cmd: 'unlock_pdf',
    getArgs: (files, ui) => ({ file: files[0], password: ui.password || '' }),
  },
  'replace-text': {
    cmd: 'replace_text',
    getArgs: (files, ui) => ({
      file: files[0],
      searchText: ui.searchText || '',
      replaceText: ui.replaceText || '',
    }),
  },
  'qr-generator': {
    cmd: 'generate_qr',
    getArgs: (_files, ui) => ({ text: ui.qrText || 'https://example.com' }),
  },
  fill: {
    cmd: 'fill_pdf_form',
    getArgs: (files, ui) => ({ file: files[0], fields: ui.fields || {} }),
  },
  viewer: {
    cmd: '',
    getArgs: () => ({}),
  },
  // ─── LibreOffice 文档互转 ───
  'word-to-pdf': {
    cmd: 'word_to_pdf',
    getArgs: (files) => ({ file: files[0] }),
  },
  'ppt-to-pdf': {
    cmd: 'ppt_to_pdf',
    getArgs: (files) => ({ file: files[0] }),
  },
  'excel-to-pdf': {
    cmd: 'excel_to_pdf',
    getArgs: (files) => ({ file: files[0] }),
  },
  'epub-to-pdf': {
    cmd: 'epub_to_pdf',
    getArgs: (files) => ({ file: files[0] }),
  },
  'txt-to-pdf': {
    cmd: 'word_to_pdf',
    getArgs: (files) => ({ file: files[0] }),
  },
  'rtf-to-pdf': {
    cmd: 'word_to_pdf',
    getArgs: (files) => ({ file: files[0] }),
  },
  'pdf-to-word': {
    cmd: 'pdf_to_word',
    getArgs: (files) => ({ file: files[0] }),
  },
  'pdf-to-ppt': {
    cmd: 'pdf_to_ppt',
    getArgs: (files) => ({ file: files[0] }),
  },
  'pdf-to-excel': {
    cmd: 'pdf_to_excel',
    getArgs: (files) => ({ file: files[0] }),
  },
  'pdf-to-html': {
    cmd: 'pdf_to_html',
    getArgs: (files) => ({ file: files[0] }),
  },
  'pdf-to-epub': {
    cmd: 'pdf_to_epub',
    getArgs: (files) => ({ file: files[0] }),
  },
  'pdf-to-pdfa': {
    cmd: 'pdf_to_pdfa',
    getArgs: (files) => ({ file: files[0] }),
  },
  // ─── Overlay / Optimize / Bookmarks ───
  overlay: {
    cmd: 'overlay_pdf',
    multiple: true,
    getArgs: (files) => ({ base: files[0], overlay: files[1] }),
  },
  optimize: {
    cmd: 'optimize_pdf',
    getArgs: (files) => ({ file: files[0] }),
  },
  bookmark: {
    cmd: 'add_bookmarks',
    getArgs: (files, ui) => ({ file: files[0], bookmarks: ui.bookmarks || [] }),
  },
  'split-half': {
    cmd: 'split_pages_half',
    getArgs: (files) => ({ file: files[0] }),
  },
  redact: {
    cmd: 'redact_pdf',
    getArgs: (files, ui) => ({ file: files[0], regions: ui.regions || [] }),
  },
  'n-up': {
    cmd: 'n_up_pdf',
    getArgs: (files, ui) => ({ file: files[0], pagesPerSheet: ui.pagesPerSheet || 4 }),
  },
  annotate: {
    cmd: 'add_annotations',
    getArgs: (files, ui) => ({ file: files[0], annotations: ui.annotations || [] }),
  },
  'pwd-generator': {
    cmd: 'generate_password',
    getArgs: (_files, ui) => ({ length: ui.pwdLength || 16 }),
  },
  'web-to-pdf': {
    cmd: 'web_to_pdf',
    getArgs: (_files, ui) => ({ url: ui.webUrl || 'https://example.com' }),
  },
  sign: {
    cmd: 'sign_pdf',
    getArgs: (files, ui) => ({
      file: files[0],
      signatureImage: ui.signatureImage || '',
      page: ui.signPage || 1,
      x: ui.signX || 100,
      y: ui.signY || 100,
      width: ui.signWidth || 200,
      height: ui.signHeight || 80,
    }),
  },
  repair: {
    cmd: 'repair_pdf',
    getArgs: (files) => ({ file: files[0] }),
  },
  compare: {
    cmd: 'compare_pdfs',
    multiple: true,
    getArgs: (files) => ({ base: files[0], compare: files[1] }),
  },
  'markdown-to-pdf': {
    cmd: 'markdown_to_pdf',
    getArgs: (files) => ({ file: files[0] }),
  },
  edit: {
    cmd: 'edit_pdf_add_text',
    getArgs: (files, ui) => {
      // 解析颜色值，支持 hex (#ff0000) 或 RGB 分量
      let r = 0, g = 0, b = 0;
      const colorStr = (ui.textColor as string) || '#000000';
      if (colorStr.startsWith('#')) {
        const hex = colorStr.replace('#', '');
        r = parseInt(hex.substring(0, 2), 16) / 255;
        g = parseInt(hex.substring(2, 4), 16) / 255;
        b = parseInt(hex.substring(4, 6), 16) / 255;
      }
      return {
        file: files[0],
        page: ui.page || 1,
        x: ui.x ?? 100,
        y: ui.y ?? 100,
        text: ui.text || '',
        fontSize: ui.fontSize || 12,
        r,
        g,
        b,
      };
    },
  },
  'cam-to-pdf': {
    cmd: 'images_to_pdf',
    getArgs: () => ({}),
  },
  'invoice-creator': {
    cmd: 'markdown_text_to_pdf',
    getArgs: (_files, ui) => ({ markdown: generateInvoiceMarkdown(ui) }),
  },
  'app-creator': {
    cmd: 'markdown_text_to_pdf',
    getArgs: (_files, ui) => ({ markdown: generateAppMarkdown(ui) }),
  },
  'form-creator': {
    cmd: 'create_form_pdf',
    getArgs: (_files, ui) => ({ fields: ui.formFields || [] }),
  },
};

const CORE_TOOL_IDS = new Set([
  'merge',
  'split',
  'compress',
  'rotate',
  'delete',
  'extract-pages',
  'pdf-to-text',
  'img-to-pdf',
  'watermark',
  'page-num',
]);

// File filter presets
const FILE_FILTERS: Record<string, { name: string; extensions: string[] }[]> = {
  pdf: [{ name: 'PDF 文件', extensions: ['pdf'] }],
  image: [
    { name: '图片文件', extensions: ['jpg', 'jpeg', 'png', 'webp', 'bmp', 'tiff', 'heic'] },
  ],
  mixed: [
    { name: '支持的文件', extensions: ['pdf', 'jpg', 'jpeg', 'png', 'webp'] },
  ],
  word: [
    { name: 'Word 文档', extensions: ['doc', 'docx', 'odt'] },
    { name: '文本文件', extensions: ['txt', 'rtf'] },
  ],
  ppt: [
    { name: 'PowerPoint 演示文稿', extensions: ['ppt', 'pptx', 'odp'] },
  ],
  excel: [
    { name: 'Excel 电子表格', extensions: ['xls', 'xlsx', 'ods'] },
  ],
  ebook: [
    { name: '电子书文件', extensions: ['epub'] },
  ],
  document: [
    { name: '文档文件', extensions: ['doc', 'docx', 'odt', 'ppt', 'pptx', 'xls', 'xlsx', 'txt', 'rtf', 'epub'] },
  ],
  markdown: [
    { name: 'Markdown 文件', extensions: ['md', 'markdown'] },
  ],
};

function fileNameFromPath(path: string): string {
  const parts = path.replace(/\\/g, '/').split('/');
  return parts[parts.length - 1] || path;
}

/** 从表单 UI 设置生成账单 Markdown 文本 */
function generateInvoiceMarkdown(ui: Record<string, any>): string {
  const items: Array<{ name: string; quantity: number; unitPrice: number }> = ui.invoiceItems || [];
  const lines: string[] = [];

  lines.push('# 发票/账单');
  lines.push('');
  lines.push(`**发票编号**: ${ui.invoiceNumber || 'N/A'}`);
  const date = ui.invoiceDate || new Date().toLocaleDateString('zh-CN');
  lines.push(`**日期**: ${date}`);
  lines.push('');
  lines.push('## 开票方');
  lines.push(ui.issuerName || '未填写');
  if (ui.issuerAddress) lines.push(`地址：${ui.issuerAddress}`);
  if (ui.issuerPhone) lines.push(`电话：${ui.issuerPhone}`);
  lines.push('');
  lines.push('## 客户');
  lines.push(ui.clientName || '未填写');
  if (ui.clientAddress) lines.push(`地址：${ui.clientAddress}`);
  lines.push('');
  lines.push('## 账单明细');
  lines.push('');
  lines.push('| 序号 | 商品名称 | 数量 | 单价 | 金额 |');
  lines.push('|------|---------|:----:|:----:|:----:|');

  let grandTotal = 0;
  items.forEach((item, idx) => {
    if (!item.name?.trim()) return;
    const qty = item.quantity || 0;
    const price = item.unitPrice || 0;
    const amount = qty * price;
    grandTotal += amount;
    lines.push(`| ${idx + 1} | ${item.name} | ${qty} | ¥${price.toFixed(2)} | ¥${amount.toFixed(2)} |`);
  });

  lines.push('');
  lines.push(`| | **合计** | | | **¥${grandTotal.toFixed(2)}** |`);
  lines.push('');

  if (ui.invoiceNotes?.trim()) {
    lines.push('---');
    lines.push('');
    lines.push(ui.invoiceNotes);
  }

  lines.push('');
  lines.push('---');
  lines.push('*由 PdfToolbox 自动生成*');

  return lines.join('\n');
}

/** 从表单 UI 设置生成求职申请书 Markdown 文本 */
function generateAppMarkdown(ui: Record<string, any>): string {
  const lines: string[] = [];

  // ─── 个人信息 ───
  const name = ui.appName || '您的姓名';
  lines.push(`# ${name}`);
  const contactParts: string[] = [];
  if (ui.appEmail) contactParts.push(`📧 ${ui.appEmail}`);
  if (ui.appPhone) contactParts.push(`📞 ${ui.appPhone}`);
  if (ui.appAddress) contactParts.push(`📍 ${ui.appAddress}`);
  if (contactParts.length > 0) {
    lines.push('');
    lines.push(contactParts.join(' | '));
  }
  lines.push('');
  lines.push('---');
  lines.push('');

  // ─── 求职意向 ───
  lines.push('## 🎯 求职意向');
  lines.push('');
  if (ui.appTargetPosition) lines.push(`**目标职位**: ${ui.appTargetPosition}`);
  if (ui.appExpectedSalary) lines.push(`**期望薪资**: ${ui.appExpectedSalary}`);
  lines.push('');
  if (ui.appSummary?.trim()) {
    lines.push('### 个人简介');
    lines.push('');
    lines.push(ui.appSummary);
    lines.push('');
  }

  lines.push('---');
  lines.push('');

  // ─── 教育经历 ───
  const eduItems: Array<{ school: string; degree: string; major: string; startDate: string; endDate: string }> = ui.appEduItems || [];
  if (eduItems.some((e) => e.school?.trim())) {
    lines.push('## 🎓 教育经历');
    lines.push('');
    eduItems.forEach((item) => {
      if (!item.school?.trim()) return;
      const period = item.startDate && item.endDate ? `${item.startDate} - ${item.endDate}` : '';
      const header = [item.school, item.degree].filter(Boolean).join(' | ');
      lines.push(`### ${header}`);
      if (period) lines.push(`*${period}*`);
      if (item.major) lines.push(`专业：${item.major}`);
      lines.push('');
    });
    lines.push('---');
    lines.push('');
  }

  // ─── 工作经历 ───
  const workItems: Array<{ company: string; position: string; startDate: string; endDate: string; description: string }> = ui.appWorkItems || [];
  if (workItems.some((w) => w.company?.trim())) {
    lines.push('## 💼 工作经历');
    lines.push('');
    workItems.forEach((item) => {
      if (!item.company?.trim()) return;
      const period = item.startDate && item.endDate ? `${item.startDate} - ${item.endDate}` : '';
      const header = [item.company, item.position].filter(Boolean).join(' | ');
      lines.push(`### ${header}`);
      if (period) lines.push(`*${period}*`);
      if (item.description?.trim()) {
        const descLines = item.description.split('\n').filter((l: string) => l.trim());
        descLines.forEach((l: string) => {
          lines.push(`- ${l.trim()}`);
        });
      }
      lines.push('');
    });
    lines.push('---');
    lines.push('');
  }

  // ─── 技能 ───
  const skills: string[] = ui.appSkills || [];
  if (skills.length > 0 && skills.some((s) => s.trim())) {
    lines.push('## 🛠️ 技能');
    lines.push('');
    const validSkills = skills.filter((s) => s.trim());
    // 每行放 3 个技能
    for (let i = 0; i < validSkills.length; i += 3) {
      const row = validSkills.slice(i, i + 3);
      lines.push(`- ${row.join('、')}`);
    }
    lines.push('');
    lines.push('---');
    lines.push('');
  }

  // ─── 自我评价 ───
  if (ui.appSelfEval?.trim()) {
    lines.push('## 📝 自我评价');
    lines.push('');
    lines.push(ui.appSelfEval);
    lines.push('');
    lines.push('---');
    lines.push('');
  }

  lines.push('*由 PdfToolbox 自动生成*');

  return lines.join('\n');
}

export const ToolDetailView: React.FC<ToolDetailViewProps> = ({ tool, onBack, iconMap }) => {
  const [filePaths, setFilePaths] = useState<string[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isCompleted, setIsCompleted] = useState(false);
  const [resultPath, setResultPath] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [runResponse, setRunResponse] = useState<ToolRunResponse | undefined>();
  // UI settings state
  const [settings, setSettings] = useState<Record<string, unknown>>({
    splitMode: 'pages',
    pagesPerGroup: 2,
  });
  // Split tool state: result files + currently selected file index
  const [splitResult, setSplitResult] = useState<{
    files: { path: string; name: string; pages: number }[];
    output_dir: string;
  } | null>(null);
  const [selectedSplitFileIdx, setSelectedSplitFileIdx] = useState(0);

  // Rotate tool state: current page, total pages, per-page CSS rotations, doc rotation angle
  const [rotatePage, setRotatePage] = useState(1);
  const [rotateTotalPages, setRotateTotalPages] = useState(0);
  const [rotatePageRots, setRotatePageRots] = useState<Record<number, number>>({});
  const [docRotationAngle, setDocRotationAngle] = useState(90);
  // Password generator result
  const [pwdResult, setPwdResult] = useState<string>('');
  // PDF to images: count of generated images
  const [imageCount, setImageCount] = useState(0);
  // Camera-to-PDF state
  const [capturedPhotos, setCapturedPhotos] = useState<string[]>([]);
  const [cameraActive, setCameraActive] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // When a file is selected for rotate, fetch total page count
  useEffect(() => {
    if (tool.id === 'rotate' && filePaths[0]) {
      invoke<Record<string, unknown>>('get_pdf_info', { file: filePaths[0] })
        .then((info) => {
          const total = (info.pages as number) || 1;
          setRotateTotalPages(total);
          setRotatePage(1);
          setRotatePageRots({});
        })
        .catch(() => {});
    }
  }, [tool.id, filePaths[0]]);

  // Cleanup camera stream when component unmounts
  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
        streamRef.current = null;
      }
    };
  }, []);

  // ─── Camera helpers ───

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setCameraActive(true);
      setError('');
    } catch (err) {
      setError('无法访问摄像头: ' + (err instanceof Error ? err.message : String(err)));
    }
  };

  const stopCameraLocally = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  };

  const capturePhoto = () => {
    if (!videoRef.current) return;
    const canvas = document.createElement('canvas');
    canvas.width = videoRef.current.videoWidth;
    canvas.height = videoRef.current.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(videoRef.current, 0, 0);
    const dataUrl = canvas.toDataURL('image/png');
    setCapturedPhotos(prev => [...prev, dataUrl]);
    canvas.remove();
  };

  const Icon = iconMap[tool.icon] || FileText;
  const isViewer = tool.id === 'viewer';
  const isPwdGen = tool.id === 'pwd-generator';
  const isQrGen = tool.id === 'qr-generator';
  const isWebToPdf = tool.id === 'web-to-pdf';
  const isSign = tool.id === 'sign';
  const isCamera = tool.id === 'cam-to-pdf';
  const isInvoiceCreator = tool.id === 'invoice-creator';
  const hasInvoiceItems = isInvoiceCreator && Array.isArray(settings.invoiceItems) && (settings.invoiceItems as any[]).length > 0;
  const isAppCreator = tool.id === 'app-creator';
  const hasAppName = isAppCreator && !!(settings.appName as string)?.trim();
  const isFormCreator = tool.id === 'form-creator';
  const hasFormFields = isFormCreator && Array.isArray(settings.formFields) && (settings.formFields as any[]).length > 0;
  const cmdConfig = isViewer ? null : CMD_MAP[tool.id];

  const handleSelectFiles = async () => {
    const filterType =
      tool.id === 'img-to-pdf' || tool.id?.startsWith('heic') || tool.id?.startsWith('webp')
        ? 'image'
        : tool.id === 'edit'
          ? 'pdf'
          : tool.id === 'merge' || tool.id === 'overlay' || tool.id === 'compare'
          ? 'mixed'
          : tool.id === 'word-to-pdf' || tool.id === 'txt-to-pdf' || tool.id === 'rtf-to-pdf'
            ? 'word'
            : tool.id === 'ppt-to-pdf'
              ? 'ppt'
              : tool.id === 'excel-to-pdf'
                ? 'excel'
                : tool.id === 'epub-to-pdf'
                  ? 'ebook'
                  : tool.id === 'markdown-to-pdf'
                    ? 'markdown'
                    : tool.id === 'pdf-to-word' || tool.id === 'pdf-to-ppt' || tool.id === 'pdf-to-excel'
                      || tool.id === 'pdf-to-html' || tool.id === 'pdf-to-pdfa' || tool.id === 'pdf-to-epub'
                      ? 'pdf'
                      : 'pdf';

    const selected = await dialogOpen({
      multiple: cmdConfig?.multiple ?? false,
      filters: FILE_FILTERS[filterType],
      title: `选择文件 - ${tool.name}`,
    });

    if (selected) {
      const paths = Array.isArray(selected) ? selected : [selected];
      setFilePaths((prev) => [...prev, ...paths]);
      setError('');
    }
  };

  const removeFile = (index: number) => {
    setFilePaths((prev) => prev.filter((_, i) => i !== index));
  };

  const handleProcess = async () => {
    setIsProcessing(true);
    setError('');

    try {
      if (CORE_TOOL_IDS.has(tool.id)) {
        const rotations = Object.entries(rotatePageRots)
          .filter(([_, angle]) => angle !== 0)
          .map(([page, angle]) => ({
            page: parseInt(page),
            angle,
          }));
        const response = await runToolCommand({
          toolId: tool.id,
          files: filePaths,
          settings: {
            ...settings,
            rotations,
            docRotationAngle,
          },
          invokeCommand: (command, args) => invoke(command, args),
        });

        setIsProcessing(false);

        if (!response.ok) {
          setIsCompleted(false);
          setResultPath('');
          setError(response.message);
          return;
        }

        const primaryPath = getPrimaryOutputPath(response) || '';
        setResultPath(primaryPath);

        if (tool.id === 'split') {
          setSplitResult({
            files: (response.files || []).map((file) => ({
              path: file.path,
              name: file.name,
              pages: file.pages || 0,
            })),
            output_dir: response.outputDir || '',
          });
          setSelectedSplitFileIdx(0);
        } else {
          setSplitResult(null);
        }

        setIsCompleted(true);
        return;
      }

      let result: unknown;

      if (tool.id === 'split') {
        // split 工具在 handleProcess 中直接处理，绕过 CMD_MAP
        const splitMode = (settings.splitMode as string) || 'pages';
        if (splitMode === 'pages') {
          const pagesPerGroup = (settings.pagesPerGroup as number) || 2;
          result = await invoke('split_pdf_pages', {
            file: filePaths[0],
            pagesPerGroup: pagesPerGroup,
          });
        } else {
          const ranges = (settings.ranges as string) || null;
          result = await invoke('split_pdf_ranges', {
            file: filePaths[0],
            ranges: ranges,
          });
        }
        const sr = result as { files: { path: string; name: string; pages: number }[]; output_dir: string };
        setSplitResult(sr);
        setResultPath(sr.files[0]?.path || '');
        setSelectedSplitFileIdx(0);
      } else if (tool.id === 'rotate') {
        const rotateMode = (settings.rotateMode as string) || 'unified';
        if (rotateMode === 'perpage') {
          const rotations = Object.entries(rotatePageRots)
            .filter(([_, angle]) => angle !== 0)
            .map(([page, angle]) => ({
              page: parseInt(page),
              angle,
            }));
          if (rotations.length === 0) {
            throw new Error('请至少设置一个页面的旋转角度');
          }
          result = await invoke('rotate_pages_per_page', {
            file: filePaths[0],
            rotations,
          });
        } else {
          result = await invoke('rotate_pages', {
            file: filePaths[0],
            pages: 'all',
            angle: docRotationAngle,
          });
        }
        setResultPath(result as string);
      } else if (tool.id === 'pdf-to-img') {
        // 使用前端 pdf.js 渲染 PDF 页面为图片，无需系统级依赖
        const format = (settings.format as string) || 'png';
        const workerUrl = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString();
        GlobalWorkerOptions.workerSrc = workerUrl;

        const b64 = await invoke<string>('read_pdf_bytes', { path: filePaths[0] });
        const binary = atob(b64);
        const len = binary.length;
        const bytes = new Uint8Array(len);
        for (let i = 0; i < len; i++) {
          bytes[i] = binary.charCodeAt(i);
        }

        const pdf = await getDocument({ data: bytes }).promise;
        const outputPaths: string[] = [];
        const scale = 2; // 2x 缩放，高清输出

        for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
          const page = await pdf.getPage(pageNum);
          const viewport = page.getViewport({ scale });
          const canvas = document.createElement('canvas');
          canvas.width = viewport.width;
          canvas.height = viewport.height;
          await page.render({ canvas, viewport }).promise;

          const mimeType = format === 'jpg' ? 'image/jpeg' : 'image/png';
          const dataUrl = canvas.toDataURL(mimeType, format === 'jpg' ? 0.92 : undefined);
          const base64 = dataUrl.split(',')[1]; // 去掉 data:image/...;base64, 前缀

          const path = await invoke<string>('save_image_base64', { base64Data: base64, format });
          outputPaths.push(path);
          page.cleanup();
        }

        pdf.destroy();
        result = outputPaths;
        setImageCount(outputPaths.length);
        if (outputPaths.length > 0) {
          setResultPath(outputPaths[0]);
        }
      } else if (tool.id === 'cam-to-pdf') {
        const savedPaths: string[] = [];
        for (const photo of capturedPhotos) {
          const base64 = photo.split(',')[1]; // 去掉 data:image/png;base64, 前缀
          const path = await invoke<string>('save_image_base64', { base64Data: base64, format: 'png' });
          savedPaths.push(path);
        }
        result = await invoke('images_to_pdf', { files: savedPaths });
        setResultPath(result as string);
      } else if (isPwdGen) {
        result = await invoke('generate_password', { length: settings.pwdLength || 16 });
        setPwdResult(result as string);
      } else if (isFormCreator && filePaths.length > 0) {
        // 在已有 PDF 上叠加表单字段
        result = await invoke('create_form_overlay', {
          file: filePaths[0],
          fields: settings.formFields || [],
        });
        setResultPath(result as string);
      } else if (tool.id === 'protect') {
        const encryptAlgo = (settings.encryptAlgo as string) || 'rc4';
        if (encryptAlgo === 'aes') {
          const userPassword = (settings.password as string) || '';
          if (!userPassword) throw new Error('密码不能为空');
          const ownerPassword = (settings.ownerPassword as string) || undefined;
          result = await invoke('protect_pdf_aes', {
            file: filePaths[0],
            userPassword,
            ownerPassword: ownerPassword || undefined,
          });
        } else {
          result = await invoke('protect_pdf', {
            file: filePaths[0],
            password: (settings.password as string) || '',
          });
        }
      } else {
        if (!cmdConfig) {
          setError('该工具尚未集成后端处理命令');
          setIsProcessing(false);
          return;
        }
        const args = cmdConfig.getArgs(filePaths, settings);
        result = await invoke(cmdConfig.cmd, args);
        if (Array.isArray(result)) {
          setResultPath((result as string[])[0] || '');
        } else {
          setResultPath(result as string);
        }
      }

      setIsProcessing(false);
      setIsCompleted(true);
    } catch (err: any) {
      setIsProcessing(false);
      setError(typeof err === 'string' ? err : err?.message || err?.toString() || '处理失败');
    }
  };

  const handleOpenFile = async () => {
    if (!resultPath) return;
    try {
      await invoke('open_file_location', { path: resultPath });
    } catch (e) {
      setError('无法打开文件: ' + e);
    }
  };

  const handleOpenFolder = async () => {
    const target = splitResult?.output_dir || resultPath;
    if (!target) return;
    try {
      if (splitResult) {
        // 分割模式下直接打开目录内容
        await invoke('open_file_location', { path: target });
      } else {
        // 其他模式打开文件所在文件夹并选中文件
        await invoke('open_folder_and_select', { path: target });
      }
    } catch (e) {
      setError('无法打开文件夹: ' + e);
    }
  };

  const selectSplitFile = (idx: number) => {
    if (!splitResult) return;
    setSelectedSplitFileIdx(idx);
    setResultPath(splitResult.files[idx]?.path || '');
  };

  const handleReset = () => {
    setIsCompleted(false);
    setFilePaths([]);
    setResultPath('');
    setError('');
    setSplitResult(null);
    setSelectedSplitFileIdx(0);
    setPwdResult('');
    setImageCount(0);
    setCapturedPhotos([]);
    stopCameraLocally();
  };

  const handleSaveAs = async () => {
    if (!resultPath) return;
    const ext = resultPath.split('.').pop() || 'pdf';
    const savePath = await dialogSave({
      defaultPath: `output.${ext}`,
      filters: [{ name: '文件', extensions: [ext] }],
    });
    if (savePath) {
      await invoke('save_file_to', { source: resultPath, dest: savePath });
    }
  };

  const updateSetting = (key: string, value: unknown) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
  };

  // ─── Tool-specific settings UI ───

  const renderSpecificSettings = () => {
    switch (tool.id) {
      case 'merge':
        return (
          <SettingsPanel icon={Layers} color="blue" title="合并设置">
            <div className="flex items-center justify-between">
              <span className="text-xs text-zinc-500">合并模式</span>
              <select
                className="text-xs bg-zinc-50 border-none rounded-lg py-1 px-2 focus:ring-1 focus:ring-blue-500"
                onChange={(e) => updateSetting('mode', e.target.value)}
              >
                <option>顺序合并</option>
                <option>交替合并</option>
              </select>
            </div>
            <p className="text-[10px] text-zinc-400 italic mt-2">文件顺序决定合并顺序</p>
          </SettingsPanel>
        );
      case 'split': {
        const splitMode = (settings.splitMode as string) || 'pages';
        const pagesPerGroup = (settings.pagesPerGroup as number) || 2;
        return (
          <SettingsPanel icon={Scissors} color="indigo" title="拆分设置">
            <div className="space-y-4">
              {/* 拆分模式下拉框 */}
              <div className="flex items-center justify-between">
                <span className="text-xs text-zinc-500">拆分模式</span>
                <select
                  value={splitMode}
                  className="text-xs bg-zinc-50 border-none rounded-lg py-1.5 px-3 focus:ring-2 focus:ring-indigo-500"
                  onChange={(e) => updateSetting('splitMode', e.target.value)}
                >
                  <option value="pages">按页分割</option>
                  <option value="ranges">指定页码分割</option>
                </select>
              </div>

              {/* 按页分割：每 N 页一组 */}
              {splitMode === 'pages' && (
                <div className="flex items-center gap-3">
                  <span className="text-xs text-zinc-500">每</span>
                  <input
                    type="number"
                    min={1}
                    value={pagesPerGroup}
                    className="w-16 text-xs text-center bg-zinc-50 border-none rounded-lg py-1.5 px-2 focus:ring-2 focus:ring-indigo-500"
                    onChange={(e) => updateSetting('pagesPerGroup', parseInt(e.target.value) || 2)}
                  />
                  <span className="text-xs text-zinc-500">页合并为一个 PDF</span>
                </div>
              )}

              {/* 指定页码分割：页码范围输入 */}
              {splitMode === 'ranges' && (
                <div className="space-y-1">
                  <span className="text-xs text-zinc-500">页码范围</span>
                  <input
                    type="text"
                    placeholder="例如: 1-5, 8, 11-13"
                    className="w-full text-xs bg-zinc-50 border-none rounded-lg py-2 px-3 focus:ring-2 focus:ring-indigo-500"
                    onChange={(e) => updateSetting('ranges', e.target.value)}
                  />
                </div>
              )}
            </div>
          </SettingsPanel>
        );
      }
      case 'compress':
        return (
          <SettingsPanel icon={Shrink} color="emerald" title="压缩级别">
            <div className="space-y-6">
              <div className="flex justify-between text-[10px] font-bold text-zinc-400 px-1">
                <span>高清</span>
                <span className="text-emerald-500">平衡 (推荐)</span>
                <span>极致压缩</span>
              </div>
              <input
                type="range"
                min="1"
                max="3"
                defaultValue="2"
                className="w-full h-1.5 bg-zinc-100 rounded-lg appearance-none cursor-pointer accent-emerald-500"
                onChange={(e) => updateSetting('level', parseInt(e.target.value))}
              />
            </div>
          </SettingsPanel>
        );
      case 'watermark':
        return (
          <SettingsPanel icon={ShieldHalf} color="rose" title="水印设置">
            <input
              type="text"
              placeholder="输入水印文本..."
              className="w-full text-sm bg-zinc-50 border-zinc-100 rounded-xl py-2 px-3 mb-4 focus:ring-2 focus:ring-rose-500"
              onChange={(e) => updateSetting('watermarkText', e.target.value)}
            />
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <span className="text-[10px] text-zinc-400">透明度</span>
                <input
                  type="range"
                  min="0"
                  max="100"
                  defaultValue="30"
                  className="w-full h-1 bg-zinc-100 rounded-lg appearance-none accent-rose-500"
                  onChange={(e) => updateSetting('opacity', parseInt(e.target.value) / 100)}
                />
              </div>
              <div className="space-y-1">
                <span className="text-[10px] text-zinc-400">旋转角度</span>
                <input
                  type="number"
                  defaultValue="45"
                  className="w-full text-[10px] bg-zinc-50 border-none rounded py-1 px-2"
                  onChange={(e) => updateSetting('angle', parseInt(e.target.value))}
                />
              </div>
            </div>
          </SettingsPanel>
        );
      case 'protect':
        return (
          <SettingsPanel icon={Lock} color="red" title="加密设置">
            <div className="space-y-4">
              {/* 加密算法选择 */}
              <div className="flex items-center justify-between">
                <span className="text-xs text-zinc-500">加密算法</span>
                <select
                  value={(settings.encryptAlgo as string) || 'rc4'}
                  className="text-xs bg-zinc-50 border-none rounded-lg py-1.5 px-3 focus:ring-2 focus:ring-red-500"
                  onChange={(e) => updateSetting('encryptAlgo', e.target.value)}
                >
                  <option value="rc4">RC4 128-bit（兼容性好）</option>
                  <option value="aes">AES-128-CBC（更安全）</option>
                </select>
              </div>
              {(settings.encryptAlgo as string) === 'aes' && (
                <div className="p-3 bg-amber-50 rounded-xl">
                  <p className="text-[10px] text-amber-700">
                    AES 加密需要 PDF 阅读器支持 PDF 2.0 标准。较旧的阅读器可能无法打开。
                  </p>
                </div>
              )}
              <div className="space-y-1">
                <span className="text-xs text-zinc-500">用户密码（打开文档需要）</span>
                <input
                  type="password"
                  placeholder="设置打开文档的密码"
                  className="w-full text-xs bg-zinc-50 border-none rounded-lg py-2 px-3 focus:ring-2 focus:ring-red-500"
                  onChange={(e) => updateSetting('password', e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <span className="text-xs text-zinc-500">确认密码</span>
                <input
                  type="password"
                  placeholder="再次输入密码"
                  className="w-full text-xs bg-zinc-50 border-none rounded-lg py-2 px-3 focus:ring-2 focus:ring-red-500"
                />
              </div>
              {(settings.encryptAlgo as string) === 'aes' && (
                <div className="space-y-1">
                  <span className="text-xs text-zinc-500">管理密码（可选，不填则与用户密码相同）</span>
                  <input
                    type="password"
                    placeholder="设置管理权限密码"
                    className="w-full text-xs bg-zinc-50 border-none rounded-lg py-2 px-3 focus:ring-2 focus:ring-red-500"
                    onChange={(e) => updateSetting('ownerPassword', e.target.value)}
                  />
                  <p className="text-[10px] text-zinc-400 italic">
                    管理密码可修改权限，用户密码只能查看
                  </p>
                </div>
              )}
            </div>
          </SettingsPanel>
        );
      case 'crop':
        return (
          <SettingsPanel icon={Crop} color="teal" title="裁剪设置">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <span className="text-[10px] text-zinc-400">X 偏移</span>
                <input type="number" defaultValue={0} className="w-full text-xs bg-zinc-50 border-none rounded-lg py-2 px-3 focus:ring-2 focus:ring-teal-500" onChange={e => updateSetting('x', parseFloat(e.target.value) || 0)} />
              </div>
              <div className="space-y-1">
                <span className="text-[10px] text-zinc-400">Y 偏移</span>
                <input type="number" defaultValue={0} className="w-full text-xs bg-zinc-50 border-none rounded-lg py-2 px-3 focus:ring-2 focus:ring-teal-500" onChange={e => updateSetting('y', parseFloat(e.target.value) || 0)} />
              </div>
              <div className="space-y-1">
                <span className="text-[10px] text-zinc-400">宽度</span>
                <input type="number" defaultValue={595} className="w-full text-xs bg-zinc-50 border-none rounded-lg py-2 px-3 focus:ring-2 focus:ring-teal-500" onChange={e => updateSetting('width', parseFloat(e.target.value) || 0)} />
              </div>
              <div className="space-y-1">
                <span className="text-[10px] text-zinc-400">高度</span>
                <input type="number" defaultValue={842} className="w-full text-xs bg-zinc-50 border-none rounded-lg py-2 px-3 focus:ring-2 focus:ring-teal-500" onChange={e => updateSetting('height', parseFloat(e.target.value) || 0)} />
              </div>
            </div>
          </SettingsPanel>
        );
      case 'resize':
        return (
          <SettingsPanel icon={StretchHorizontal} color="teal" title="调整页面大小">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <span className="text-[10px] text-zinc-400">新宽度 (pt)</span>
                <input type="number" defaultValue={595} className="w-full text-xs bg-zinc-50 border-none rounded-lg py-2 px-3 focus:ring-2 focus:ring-teal-500" onChange={e => updateSetting('width', parseFloat(e.target.value) || 0)} />
              </div>
              <div className="space-y-1">
                <span className="text-[10px] text-zinc-400">新高度 (pt)</span>
                <input type="number" defaultValue={842} className="w-full text-xs bg-zinc-50 border-none rounded-lg py-2 px-3 focus:ring-2 focus:ring-teal-500" onChange={e => updateSetting('height', parseFloat(e.target.value) || 0)} />
              </div>
            </div>
          </SettingsPanel>
        );
      case 'fill':
        return <FillFormSettings updateSetting={updateSetting} />;

      case 'delete':
        return (
          <SettingsPanel icon={Trash2} color="red" title="删除页面设置">
            <div className="space-y-2">
              <div className="space-y-1">
                <span className="text-xs text-zinc-500">要删除的页码范围</span>
                <input
                  type="text"
                  defaultValue="1"
                  placeholder="例如: 2,5-8,10"
                  className="w-full text-xs bg-zinc-50 border border-zinc-100 rounded-lg py-2 px-3 focus:ring-2 focus:ring-red-500"
                  onChange={(e) => updateSetting('pages', e.target.value)}
                />
                <p className="text-[10px] text-zinc-400 italic">
                  支持单个页码和范围，用逗号分隔，如: 1,3-5,8
                </p>
              </div>
            </div>
          </SettingsPanel>
        );

      case 'extract-pages':
        return (
          <SettingsPanel icon={FileUp} color="blue" title="提取页面设置">
            <div className="space-y-2">
              <div className="space-y-1">
                <span className="text-xs text-zinc-500">要提取的页码范围</span>
                <input
                  type="text"
                  defaultValue="1"
                  placeholder="例如: 1,3-5,8"
                  className="w-full text-xs bg-zinc-50 border border-zinc-100 rounded-lg py-2 px-3 focus:ring-2 focus:ring-blue-500"
                  onChange={(e) => updateSetting('pages', e.target.value)}
                />
                <p className="text-[10px] text-zinc-400 italic">
                  提取指定页面为新文件，支持: 1,3-5,8
                </p>
              </div>
            </div>
          </SettingsPanel>
        );

      case 'reorder':
        return (
          <SettingsPanel icon={LayoutGrid} color="indigo" title="页面重排设置">
            <div className="space-y-2">
              <div className="space-y-1">
                <span className="text-xs text-zinc-500">新的页面顺序</span>
                <input
                  type="text"
                  defaultValue="1"
                  placeholder="例如: 3,1,4,2"
                  className="w-full text-xs bg-zinc-50 border border-zinc-100 rounded-lg py-2 px-3 focus:ring-2 focus:ring-indigo-500"
                  onChange={(e) => {
                    const nums = e.target.value
                      .split(',')
                      .map((s) => parseInt(s.trim()))
                      .filter((n) => !isNaN(n));
                    updateSetting('newOrder', nums.length > 0 ? nums : [1]);
                  }}
                />
                <p className="text-[10px] text-zinc-400 italic">
                  输入新顺序的页码，用逗号隔开，如: 3,1,4,2
                </p>
              </div>
            </div>
          </SettingsPanel>
        );

      case 'page-num':
        return (
          <SettingsPanel icon={ListOrdered} color="orange" title="页码设置">
            <div className="space-y-4">
              <div className="space-y-1">
                <span className="text-xs text-zinc-500">位置</span>
                <select
                  className="w-full text-xs bg-zinc-50 border border-zinc-100 rounded-lg py-2 px-3 focus:ring-2 focus:ring-orange-500"
                  onChange={(e) => updateSetting('position', e.target.value)}
                >
                  <option value="bottom-center">底部居中</option>
                  <option value="bottom-left">底部靠左</option>
                  <option value="bottom-right">底部靠右</option>
                  <option value="top-center">顶部居中</option>
                  <option value="top-left">顶部靠左</option>
                  <option value="top-right">顶部靠右</option>
                </select>
              </div>
              <div className="space-y-1">
                <span className="text-xs text-zinc-500">起始页码</span>
                <input
                  type="number"
                  min={1}
                  defaultValue={1}
                  className="w-full text-xs bg-zinc-50 border border-zinc-100 rounded-lg py-2 px-3 focus:ring-2 focus:ring-orange-500"
                  onChange={(e) => updateSetting('startNum', parseInt(e.target.value) || 1)}
                />
              </div>
            </div>
          </SettingsPanel>
        );

      case 'unlock':
        return (
          <SettingsPanel icon={Unlock as React.ElementType} color="green" title="解密设置">
            <div className="space-y-2">
              <div className="space-y-1">
                <span className="text-xs text-zinc-500">文档密码</span>
                <input
                  type="password"
                  placeholder="输入 PDF 文档密码"
                  className="w-full text-xs bg-zinc-50 border border-zinc-100 rounded-lg py-2 px-3 focus:ring-2 focus:ring-green-500"
                  onChange={(e) => updateSetting('password', e.target.value)}
                />
                <p className="text-[10px] text-zinc-400 italic">
                  输入加密 PDF 的访问密码以解除保护
                </p>
              </div>
            </div>
          </SettingsPanel>
        );

      case 'pdf-to-img':
        return (
          <SettingsPanel icon={FileImage} color="amber" title="输出格式">
            <div className="space-y-2">
              <div className="space-y-1">
                <span className="text-xs text-zinc-500">图片格式</span>
                <select
                  className="w-full text-xs bg-zinc-50 border border-zinc-100 rounded-lg py-2 px-3 focus:ring-2 focus:ring-amber-500"
                  onChange={(e) => updateSetting('format', e.target.value)}
                >
                  <option value="png">PNG（高清）</option>
                  <option value="jpg">JPG（较小体积）</option>
                </select>
                <p className="text-[10px] text-zinc-400 italic">
                  通过浏览器引擎渲染 PDF 页面，无需系统依赖
                </p>
              </div>
            </div>
          </SettingsPanel>
        );

      case 'meta-edit':
        return (
          <SettingsPanel icon={Info} color="slate" title="元数据设置">
            <div className="space-y-3">
              <div className="space-y-1">
                <span className="text-xs text-zinc-500">标题</span>
                <input
                  type="text"
                  placeholder="文档标题"
                  className="w-full text-xs bg-zinc-50 border border-zinc-100 rounded-lg py-2 px-3 focus:ring-2 focus:ring-zinc-500"
                  onChange={(e) => {
                    const prev = settings.metadata as Record<string, string> || {};
                    updateSetting('metadata', { ...prev, Title: e.target.value });
                  }}
                />
              </div>
              <div className="space-y-1">
                <span className="text-xs text-zinc-500">作者</span>
                <input
                  type="text"
                  placeholder="文档作者"
                  className="w-full text-xs bg-zinc-50 border border-zinc-100 rounded-lg py-2 px-3 focus:ring-2 focus:ring-zinc-500"
                  onChange={(e) => {
                    const prev = settings.metadata as Record<string, string> || {};
                    updateSetting('metadata', { ...prev, Author: e.target.value });
                  }}
                />
              </div>
              <div className="space-y-1">
                <span className="text-xs text-zinc-500">主题</span>
                <input
                  type="text"
                  placeholder="文档主题"
                  className="w-full text-xs bg-zinc-50 border border-zinc-100 rounded-lg py-2 px-3 focus:ring-2 focus:ring-zinc-500"
                  onChange={(e) => {
                    const prev = settings.metadata as Record<string, string> || {};
                    updateSetting('metadata', { ...prev, Subject: e.target.value });
                  }}
                />
              </div>
              <div className="space-y-1">
                <span className="text-xs text-zinc-500">关键词</span>
                <input
                  type="text"
                  placeholder="关键词，用逗号分隔"
                  className="w-full text-xs bg-zinc-50 border border-zinc-100 rounded-lg py-2 px-3 focus:ring-2 focus:ring-zinc-500"
                  onChange={(e) => {
                    const prev = settings.metadata as Record<string, string> || {};
                    updateSetting('metadata', { ...prev, Keywords: e.target.value });
                  }}
                />
              </div>
            </div>
          </SettingsPanel>
        );

      case 'qr-generator':
        return (
          <SettingsPanel icon={QrCode} color="purple" title="二维码内容">
            <div className="space-y-2">
              <div className="space-y-1">
                <span className="text-xs text-zinc-500">文本或链接</span>
                <input
                  type="text"
                  defaultValue="https://example.com"
                  placeholder="输入二维码包含的文字或链接"
                  className="w-full text-xs bg-zinc-50 border border-zinc-100 rounded-lg py-2 px-3 focus:ring-2 focus:ring-purple-500"
                  onChange={(e) => updateSetting('qrText', e.target.value)}
                />
                <p className="text-[10px] text-zinc-400 italic">
                  输入文本或链接，生成对应的二维码图片
                </p>
              </div>
            </div>
          </SettingsPanel>
        );

      case 'bookmark':
        return <BookmarkSettings updateSetting={updateSetting} />;

      case 'split-half':
        return (
          <SettingsPanel icon={BookOpenCheck as React.ElementType} color="indigo" title="页面裁半说明">
            <p className="text-xs text-zinc-500 leading-relaxed">
              将 PDF 的每一页从中间垂直裁切为左右两半，每半页成为新 PDF 中的独立页面。适用于将书本扫描件、双栏文档等恢复为正常单页布局。
            </p>
            <div className="mt-3 p-3 bg-indigo-50 rounded-xl">
              <p className="text-[10px] text-indigo-700 font-medium">
                例：1 页双栏扫描 → 2 页单栏 PDF
              </p>
            </div>
          </SettingsPanel>
        );

      case 'n-up':
        return (
          <SettingsPanel icon={Grid3X3 as React.ElementType} color="indigo" title="N-up 排版设置">
            <div className="space-y-3">
              <div className="space-y-1">
                <span className="text-xs text-zinc-500">每页排列页数</span>
                <select
                  defaultValue={4}
                  className="w-full text-xs bg-zinc-50 border border-zinc-100 rounded-lg py-2 px-3 focus:ring-2 focus:ring-indigo-500"
                  onChange={(e) => updateSetting('pagesPerSheet', parseInt(e.target.value))}
                >
                  <option value={2}>2 页 (2×1)</option>
                  <option value={4}>4 页 (2×2)</option>
                  <option value={6}>6 页 (3×2)</option>
                  <option value={8}>8 页 (4×2)</option>
                  <option value={9}>9 页 (3×3)</option>
                  <option value={16}>16 页 (4×4)</option>
                </select>
              </div>
            </div>
            <p className="text-[10px] text-zinc-400 italic mt-2">
              将多页 PDF 内容缩小排列到一张纸上。所有页面使用统一的尺寸。
            </p>
          </SettingsPanel>
        );

      case 'annotate':
        return <AnnotateSettings updateSetting={updateSetting} />;

      case 'pwd-generator':
        return (
          <SettingsPanel icon={Key as React.ElementType} color="purple" title="密码设置">
            <div className="space-y-3">
              <div className="space-y-1">
                <span className="text-xs text-zinc-500">密码长度</span>
                <input
                  type="number"
                  min={4}
                  max={128}
                  defaultValue={16}
                  className="w-full text-xs bg-zinc-50 border border-zinc-100 rounded-lg py-2 px-3 focus:ring-2 focus:ring-purple-500"
                  onChange={(e) => updateSetting('pwdLength', parseInt(e.target.value) || 16)}
                />
              </div>
            </div>
            <p className="text-[10px] text-zinc-400 italic mt-2">
              点击处理生成随机高强度密码，不含易混淆字符（0O1lI等）
            </p>
          </SettingsPanel>
        );

      case 'redact':
        return <RedactSettings updateSetting={updateSetting} />;

      case 'compare':
        return (
          <SettingsPanel icon={SplitSquareHorizontal as React.ElementType} color="amber" title="比较设置">
            <p className="text-xs text-zinc-500 leading-relaxed">
              智能对比两份 PDF 文件的内容差异。选择两个 PDF 文件，差异页面将使用黄色高亮标记。
            </p>
            <div className="mt-3 p-3 bg-amber-50 rounded-xl space-y-1">
              <p className="text-[10px] text-amber-700 font-medium">
                需要选择两个 PDF 文件
              </p>
              <p className="text-[10px] text-amber-500">
                第一个为基础文件，第二个为比较文件
              </p>
            </div>
          </SettingsPanel>
        );

      case 'repair':
        return (
          <SettingsPanel icon={HeartPulse as React.ElementType} color="red" title="修复说明">
            <p className="text-xs text-zinc-500 leading-relaxed">
              尝试修复损坏的 PDF 文件。先尝试正常加载并重新保存以修复结构性问题；如果失败，会自动扫描文件内容重建交叉引用表。
            </p>
            <div className="mt-3 p-3 bg-red-50 rounded-xl space-y-1">
              <p className="text-[10px] text-red-700 font-medium">
                适用于：打开报错、页面丢失、结构损坏的 PDF
              </p>
              <p className="text-[10px] text-red-500">
                严重损坏的文件可能无法完全恢复
              </p>
            </div>
          </SettingsPanel>
        );

      case 'markdown-to-pdf':
        return (
          <SettingsPanel icon={Terminal as React.ElementType} color="green" title="Markdown 转换设置">
            <p className="text-xs text-zinc-500 leading-relaxed">
              将 Markdown 文件渲染并导出为 PDF 文档。支持标题、列表、代码块、引用块和水平线等元素。
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <div className="p-2 bg-green-50 rounded-lg">
                <p className="text-[10px] font-bold text-green-700">支持</p>
                <p className="text-[9px] text-green-600"># H1 / ## H2 / ### H3</p>
                <p className="text-[9px] text-green-600">- 无序 / 1. 有序列表</p>
                <p className="text-[9px] text-green-600">``` 代码块</p>
                <p className="text-[9px] text-green-600">&gt; 引用 / --- 分隔线</p>
              </div>
              <div className="p-2 bg-zinc-50 rounded-lg">
                <p className="text-[10px] font-bold text-zinc-700">输出</p>
                <p className="text-[9px] text-zinc-600">A4 页面尺寸</p>
                <p className="text-[9px] text-zinc-600">自动分页</p>
                <p className="text-[9px] text-zinc-600">Helvetica 字体</p>
                <p className="text-[9px] text-zinc-600">代码用 Courier</p>
              </div>
            </div>
          </SettingsPanel>
        );

      case 'web-to-pdf':
        return (
          <SettingsPanel icon={Globe} color="blue" title="网页转 PDF">
            <div className="space-y-3">
              <div className="space-y-1">
                <span className="text-xs text-zinc-500">网页地址 URL</span>
                <input
                  type="url"
                  defaultValue="https://example.com"
                  placeholder="输入网页 URL..."
                  className="w-full text-sm bg-zinc-50 border border-zinc-100 rounded-xl py-2 px-3 focus:ring-2 focus:ring-blue-500"
                  onChange={(e) => updateSetting('webUrl', e.target.value)}
                />
              </div>
              <div className="p-3 bg-amber-50 rounded-xl">
                <p className="text-[10px] text-amber-700 font-medium flex items-center gap-1">
                  <Globe className="w-3 h-3 flex-shrink-0" />
                  需要联网获取网页内容
                </p>
                <p className="text-[10px] text-amber-600 mt-1">
                  转换质量取决于网页结构和系统上的 LibreOffice 引擎。
                </p>
              </div>
            </div>
          </SettingsPanel>
        );

      case 'sign':
        return (
          <SettingsPanel icon={Signature} color="rose" title="签署设置">
            <div className="space-y-4">
              {/* 签名图片选择 */}
              <div className="space-y-1">
                <span className="text-xs text-zinc-500">签名图片 (PNG/JPG)</span>
                <button
                  onClick={async () => {
                    const selected = await dialogOpen({
                      multiple: false,
                      filters: [{ name: '签名图片', extensions: ['png', 'jpg', 'jpeg'] }],
                      title: '选择签名图片',
                    });
                    if (selected) {
                      const path = Array.isArray(selected) ? selected[0] : selected;
                      updateSetting('signatureImage', path);
                    }
                  }}
                  className="w-full py-3 bg-zinc-50 border-2 border-dashed border-zinc-200 rounded-xl text-xs text-zinc-500 hover:border-rose-300 hover:bg-rose-50 transition-all"
                >
                  {settings.signatureImage ? (
                    <span className="text-rose-600 font-medium truncate block px-2">
                      {fileNameFromPath(settings.signatureImage as string)}
                    </span>
                  ) : (
                    <span>点击选择签名图片</span>
                  )}
                </button>
              </div>

              {/* 位置设置 */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <span className="text-[10px] text-zinc-400">页码</span>
                  <input type="number" min={1} defaultValue={1}
                    className="w-full text-xs bg-zinc-50 border border-zinc-100 rounded-lg py-2 px-3 focus:ring-2 focus:ring-rose-500"
                    onChange={e => updateSetting('signPage', parseInt(e.target.value) || 1)} />
                </div>
                <div className="space-y-1">
                  <span className="text-[10px] text-zinc-400">X 位置</span>
                  <input type="number" defaultValue={100}
                    className="w-full text-xs bg-zinc-50 border border-zinc-100 rounded-lg py-2 px-3 focus:ring-2 focus:ring-rose-500"
                    onChange={e => updateSetting('signX', parseFloat(e.target.value) || 0)} />
                </div>
                <div className="space-y-1">
                  <span className="text-[10px] text-zinc-400">Y 位置</span>
                  <input type="number" defaultValue={100}
                    className="w-full text-xs bg-zinc-50 border border-zinc-100 rounded-lg py-2 px-3 focus:ring-2 focus:ring-rose-500"
                    onChange={e => updateSetting('signY', parseFloat(e.target.value) || 0)} />
                </div>
                <div className="space-y-1">
                  <span className="text-[10px] text-zinc-400">宽度</span>
                  <input type="number" min={1} defaultValue={200}
                    className="w-full text-xs bg-zinc-50 border border-zinc-100 rounded-lg py-2 px-3 focus:ring-2 focus:ring-rose-500"
                    onChange={e => updateSetting('signWidth', parseFloat(e.target.value) || 1)} />
                </div>
                <div className="space-y-1">
                  <span className="text-[10px] text-zinc-400">高度</span>
                  <input type="number" min={1} defaultValue={80}
                    className="w-full text-xs bg-zinc-50 border border-zinc-100 rounded-lg py-2 px-3 focus:ring-2 focus:ring-rose-500"
                    onChange={e => updateSetting('signHeight', parseFloat(e.target.value) || 1)} />
                </div>
              </div>
            </div>
          </SettingsPanel>
          );

      case 'edit':
        return (
          <SettingsPanel icon={Edit3} color="blue" title="文字添加设置">
            <div className="space-y-4">
              <div className="space-y-1">
                <span className="text-xs text-zinc-500">文字内容</span>
                <input
                  type="text"
                  placeholder="输入要添加的文字...（支持中文）"
                  className="w-full text-sm bg-zinc-50 border border-zinc-100 rounded-xl py-2 px-3 focus:ring-2 focus:ring-blue-500"
                  onChange={(e) => updateSetting('text', e.target.value)}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <span className="text-[10px] text-zinc-400">页码</span>
                  <input
                    type="number" min={1} defaultValue={1}
                    className="w-full text-xs bg-zinc-50 border border-zinc-100 rounded-lg py-2 px-3 focus:ring-2 focus:ring-blue-500"
                    onChange={(e) => updateSetting('page', parseInt(e.target.value) || 1)}
                  />
                </div>
                <div className="space-y-1">
                  <span className="text-[10px] text-zinc-400">字号</span>
                  <input
                    type="number" min={1} max={200} defaultValue={12}
                    className="w-full text-xs bg-zinc-50 border border-zinc-100 rounded-lg py-2 px-3 focus:ring-2 focus:ring-blue-500"
                    onChange={(e) => updateSetting('fontSize', parseInt(e.target.value) || 12)}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <span className="text-[10px] text-zinc-400">X 位置 (pt)</span>
                  <input
                    type="number" defaultValue={100}
                    className="w-full text-xs bg-zinc-50 border border-zinc-100 rounded-lg py-2 px-3 focus:ring-2 focus:ring-blue-500"
                    onChange={(e) => updateSetting('x', parseFloat(e.target.value) || 0)}
                  />
                </div>
                <div className="space-y-1">
                  <span className="text-[10px] text-zinc-400">Y 位置 (pt)</span>
                  <input
                    type="number" defaultValue={100}
                    className="w-full text-xs bg-zinc-50 border border-zinc-100 rounded-lg py-2 px-3 focus:ring-2 focus:ring-blue-500"
                    onChange={(e) => updateSetting('y', parseFloat(e.target.value) || 0)}
                  />
                </div>
              </div>
              {/* 颜色选择 */}
              <div className="space-y-1">
                <span className="text-xs text-zinc-500">文字颜色</span>
                <div className="flex items-center gap-3">
                  <input
                    type="color"
                    defaultValue="#000000"
                    className="w-10 h-10 rounded-lg border border-zinc-200 cursor-pointer bg-transparent p-0.5"
                    onChange={(e) => updateSetting('textColor', e.target.value)}
                  />
                  <div className="flex gap-2 flex-wrap">
                    {[
                      { label: '黑', color: '#000000' },
                      { label: '红', color: '#ef4444' },
                      { label: '蓝', color: '#3b82f6' },
                      { label: '绿', color: '#22c55e' },
                      { label: '橙', color: '#f97316' },
                      { label: '紫', color: '#a855f7' },
                      { label: '灰', color: '#6b7280' },
                      { label: '白', color: '#ffffff' },
                    ].map((preset) => (
                      <button
                        key={preset.color}
                        type="button"
                        title={preset.label}
                        className="w-6 h-6 rounded-lg border border-zinc-200 hover:scale-110 transition-transform shadow-sm"
                        style={{ backgroundColor: preset.color }}
                        onClick={() => updateSetting('textColor', preset.color)}
                      />
                    ))}
                  </div>
                </div>
              </div>
              <p className="text-[10px] text-zinc-400 italic">
                坐标原点在页面左下角，A4 页面尺寸为 595×842 pt
              </p>
            </div>
          </SettingsPanel>
        );

      case 'cam-to-pdf':
        return (
          <SettingsPanel icon={Camera} color="blue" title="摄像头拍照">
            {/* Camera preview */}
            <div className="relative bg-black rounded-xl overflow-hidden mb-4" style={{ minHeight: '220px' }}>
              {cameraActive ? (
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  className="w-full h-64 object-cover"
                />
              ) : (
                <div className="w-full h-64 flex items-center justify-center bg-zinc-100">
                  <Camera className="w-12 h-12 text-zinc-300" />
                </div>
              )}
              {/* Camera controls overlay */}
              <div className="absolute bottom-4 left-0 right-0 flex justify-center gap-3">
                {!cameraActive ? (
                  <button
                    type="button"
                    onClick={startCamera}
                    className="px-6 py-2.5 bg-white text-zinc-900 rounded-full text-sm font-bold shadow-lg hover:bg-zinc-100 transition-all"
                  >
                    开启摄像头
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={capturePhoto}
                      className="px-6 py-2.5 bg-blue-600 text-white rounded-full text-sm font-bold shadow-lg hover:bg-blue-700 transition-all"
                    >
                      拍照
                    </button>
                    <button
                      type="button"
                      onClick={stopCameraLocally}
                      className="px-4 py-2.5 bg-white/90 text-zinc-700 rounded-full text-sm font-bold shadow-lg hover:bg-white transition-all"
                    >
                      关闭
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Captured photos */}
            {capturedPhotos.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-zinc-500">
                    已拍摄 {capturedPhotos.length} 张
                  </span>
                </div>
                <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-thin scrollbar-thumb-zinc-300 scrollbar-track-transparent">
                  {capturedPhotos.map((photo, idx) => (
                    <div
                      key={idx}
                      className="relative flex-shrink-0 w-20 h-20 rounded-lg overflow-hidden border-2 border-zinc-200 group"
                    >
                      <img
                        src={photo}
                        alt={`照片 ${idx + 1}`}
                        className="w-full h-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => setCapturedPhotos(prev => prev.filter((_, i) => i !== idx))}
                        className="absolute top-0.5 right-0.5 w-5 h-5 bg-red-500 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shadow-sm"
                      >
                        <X className="w-3 h-3 text-white" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {!cameraActive && capturedPhotos.length === 0 && (
              <p className="text-xs text-zinc-400 italic text-center py-3">
                开启摄像头后即可拍摄文档页面，拍摄的照片将按顺序合并为 PDF
              </p>
            )}
            {capturedPhotos.length > 0 && !cameraActive && (
              <p className="text-[10px] text-zinc-400 italic mt-2">
                点击「处理」将 {capturedPhotos.length} 张照片合并为 PDF
              </p>
            )}
          </SettingsPanel>
        );

      case 'invoice-creator':
        return (
          <InvoiceSettings updateSetting={updateSetting} settings={settings} />
        );

      case 'app-creator':
        return (
          <AppSettings updateSetting={updateSetting} settings={settings} />
        );

      case 'form-creator':
        return (
          <FormCreatorSettings updateSetting={updateSetting} settings={settings} />
        );

      case 'rotate':
        return (
          <SettingsPanel icon={RotateCw} color="indigo" title="旋转设置">
            <div className="space-y-4">
              {/* 旋转模式 */}
              <div className="flex items-center justify-between">
                <span className="text-xs text-zinc-500">旋转模式</span>
                <select
                  value={(settings.rotateMode as string) || 'unified'}
                  className="text-xs bg-zinc-50 border-none rounded-lg py-1.5 px-3 focus:ring-2 focus:ring-indigo-500"
                  onChange={(e) => updateSetting('rotateMode', e.target.value)}
                >
                  <option value="unified">统一角度</option>
                  <option value="perpage">按页设置</option>
                </select>
              </div>

              {/* 统一角度模式 */}
              {(settings.rotateMode as string) !== 'perpage' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-zinc-500">旋转角度</span>
                    <span className="text-lg font-bold text-indigo-600">{docRotationAngle}°</span>
                  </div>
                  <div className="flex gap-2">
                    {[90, 180, 270].map((angle) => (
                      <button
                        key={angle}
                        type="button"
                        onClick={() => setDocRotationAngle(angle)}
                        className={`flex-1 py-2 rounded-lg text-sm font-bold transition-all ${
                          docRotationAngle === angle
                            ? 'bg-indigo-600 text-white shadow-md'
                            : 'bg-zinc-50 text-zinc-600 hover:bg-zinc-100'
                        }`}
                      >
                        {angle}°
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* 按页设置模式 */}
              {(settings.rotateMode as string) === 'perpage' && (
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  <p className="text-[10px] text-zinc-400">为每页单独设置旋转角度</p>
                  {Array.from({ length: rotateTotalPages }, (_, i) => i + 1).map((pageNum) => {
                    const pageAngle = rotatePageRots[pageNum] || 0;
                    return (
                      <div key={pageNum} className="flex items-center gap-3 py-1.5 border-b border-zinc-50 last:border-0">
                        <span className="w-12 text-xs text-zinc-500 font-medium">第 {pageNum} 页</span>
                        <div className="flex gap-1.5 flex-1">
                          {[0, 90, 180, 270].map((angle) => (
                            <button
                              key={angle}
                              type="button"
                              onClick={() => setRotatePageRots((prev) => ({
                                ...prev,
                                [pageNum]: angle,
                              }))}
                              className={`flex-1 py-1 rounded text-[10px] font-bold transition-all ${
                                (rotatePageRots[pageNum] || 0) === angle
                                  ? angle === 0
                                    ? 'bg-zinc-200 text-zinc-700'
                                    : 'bg-indigo-600 text-white'
                                  : 'bg-zinc-50 text-zinc-500 hover:bg-zinc-100'
                              }`}
                            >
                              {angle === 0 ? '原样' : `${angle}°`}
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <p className="text-[10px] text-zinc-400 italic">
                共 {rotateTotalPages} 页，旋转值会累加到页面原有的旋转之上
              </p>
            </div>
          </SettingsPanel>
        );

      default:
        return null;
    }
  };

  // ─── Dynamic Field List for Fill Form ───

  const FillFormSettings = ({ updateSetting: _up }: { updateSetting: (k: string, v: unknown) => void }) => {
    const [fieldList, setFieldList] = useState<{ name: string; value: string }[]>([
      { name: '', value: '' },
    ]);

    const updateFields = (list: { name: string; value: string }[]) => {
      setFieldList(list);
      const obj: Record<string, string> = {};
      list.forEach((f) => { if (f.name.trim()) obj[f.name.trim()] = f.value; });
      _up('fields', obj);
    };

    const addField = () => {
      updateFields([...fieldList, { name: '', value: '' }]);
    };

    const removeField = (idx: number) => {
      const next = fieldList.filter((_, i) => i !== idx);
      updateFields(next.length ? next : [{ name: '', value: '' }]);
    };

    const setField = (idx: number, key: 'name' | 'value', val: string) => {
      const next = fieldList.map((f, i) => (i === idx ? { ...f, [key]: val } : f));
      updateFields(next);
    };

    return (
      <SettingsPanel icon={Edit3} color="blue" title="填写表单字段">
        <div className="space-y-2">
          {fieldList.map((f, i) => (
            <div key={i} className="flex gap-2 items-start">
              <div className="flex-1 space-y-0.5">
                <input
                  type="text"
                  placeholder="字段名称"
                  value={f.name}
                  className="w-full text-[11px] bg-zinc-50 border border-zinc-100 rounded-lg py-1.5 px-2 focus:ring-2 focus:ring-blue-500"
                  onChange={(e) => setField(i, 'name', e.target.value)}
                />
              </div>
              <div className="flex-1 space-y-0.5">
                <input
                  type="text"
                  placeholder="值"
                  value={f.value}
                  className="w-full text-[11px] bg-zinc-50 border border-zinc-100 rounded-lg py-1.5 px-2 focus:ring-2 focus:ring-blue-500"
                  onChange={(e) => setField(i, 'value', e.target.value)}
                />
              </div>
              <button
                onClick={() => removeField(i)}
                className="p-1.5 text-zinc-400 hover:text-red-500 transition-colors flex-shrink-0 mt-0.5"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
          <button
            onClick={addField}
            className="w-full py-1.5 text-xs text-blue-600 border border-dashed border-blue-200 rounded-lg hover:bg-blue-50 transition-colors"
          >
            + 添加字段
          </button>
        </div>
        <p className="text-[10px] text-zinc-400 italic mt-2">
          输入 PDF 表单中的字段名和要填入的值
        </p>
      </SettingsPanel>
    );
  };

  // ─── Dynamic Field List for Bookmarks ───

  const BookmarkSettings = ({ updateSetting: _up }: { updateSetting: (k: string, v: unknown) => void }) => {
    const [bookmarkList, setBookmarkList] = useState<{ title: string; page: number }[]>([
      { title: '第一章', page: 1 },
    ]);

    const updateBookmarks = (list: { title: string; page: number }[]) => {
      setBookmarkList(list);
      const filtered = list.filter((b) => b.title.trim());
      _up('bookmarks', filtered);
    };

    const addBookmark = () => {
      updateBookmarks([...bookmarkList, { title: '', page: 1 }]);
    };

    const removeBookmark = (idx: number) => {
      const next = bookmarkList.filter((_, i) => i !== idx);
      updateBookmarks(next.length ? next : [{ title: '书签', page: 1 }]);
    };

    const setField = (idx: number, key: 'title' | 'page', val: string | number) => {
      const next = bookmarkList.map((f, i) => (i === idx ? { ...f, [key]: val } : f));
      updateBookmarks(next);
    };

    return (
      <SettingsPanel icon={Bookmark as React.ElementType} color="orange" title="书签设置">
        <div className="space-y-2">
          {bookmarkList.map((b, i) => (
            <div key={i} className="flex gap-2 items-center">
              <div className="flex-1">
                <input
                  type="text"
                  placeholder="书签名称"
                  value={b.title}
                  className="w-full text-[11px] bg-zinc-50 border border-zinc-100 rounded-lg py-1.5 px-2 focus:ring-2 focus:ring-orange-500"
                  onChange={(e) => setField(i, 'title', e.target.value)}
                />
              </div>
              <div className="w-16 flex-shrink-0">
                <input
                  type="number"
                  min={1}
                  value={b.page}
                  className="w-full text-[11px] text-center bg-zinc-50 border border-zinc-100 rounded-lg py-1.5 px-1 focus:ring-2 focus:ring-orange-500"
                  onChange={(e) => setField(i, 'page', parseInt(e.target.value) || 1)}
                />
              </div>
              <button
                onClick={() => removeBookmark(i)}
                className="p-1.5 text-zinc-400 hover:text-red-500 transition-colors flex-shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
          <button
            onClick={addBookmark}
            className="w-full py-1.5 text-xs text-orange-600 border border-dashed border-orange-200 rounded-lg hover:bg-orange-50 transition-colors"
          >
            + 添加书签
          </button>
        </div>
        <p className="text-[10px] text-zinc-400 italic mt-2">
          设置书签名称和对应的跳转页码
        </p>
      </SettingsPanel>
    );
  };

  // ─── Dynamic Region List for Redact ───

  const RedactSettings = ({ updateSetting: _up }: { updateSetting: (k: string, v: unknown) => void }) => {
    const [regionList, setRegionList] = useState<{ page: number; x: number; y: number; width: number; height: number }[]>([
      { page: 1, x: 100, y: 100, width: 200, height: 30 },
    ]);

    const updateRegions = (list: typeof regionList) => {
      setRegionList(list);
      _up('regions', list.filter((r) => r.width > 0 && r.height > 0));
    };

    const addRegion = () => {
      updateRegions([...regionList, { page: 1, x: 100, y: 100, width: 200, height: 30 }]);
    };

    const removeRegion = (idx: number) => {
      const next = regionList.filter((_, i) => i !== idx);
      updateRegions(next.length ? next : [{ page: 1, x: 100, y: 100, width: 200, height: 30 }]);
    };

    const setField = (idx: number, key: keyof typeof regionList[0], val: string) => {
      const num = parseFloat(val);
      const next = regionList.map((r, i) => (i === idx ? { ...r, [key]: isNaN(num) ? r[key] : num } : r));
      updateRegions(next);
    };

    return (
      <SettingsPanel icon={EyeOff as React.ElementType} color="red" title="密文遮盖区域">
        <div className="space-y-3">
          {regionList.map((r, i) => (
            <div key={i} className="p-3 bg-zinc-50 rounded-xl border border-zinc-100 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-zinc-500">区域 {i + 1}</span>
                <button
                  onClick={() => removeRegion(i)}
                  className="p-1 text-zinc-400 hover:text-red-500 transition-colors"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
              <div className="grid grid-cols-4 gap-2">
                <div className="space-y-0.5">
                  <span className="text-[9px] text-zinc-400">页码</span>
                  <input
                    type="number" min={1}
                    value={r.page}
                    className="w-full text-[10px] bg-white border border-zinc-200 rounded-lg py-1.5 px-2 focus:ring-2 focus:ring-red-500"
                    onChange={(e) => setField(i, 'page', e.target.value)}
                  />
                </div>
                <div className="space-y-0.5">
                  <span className="text-[9px] text-zinc-400">X</span>
                  <input
                    type="number"
                    value={r.x}
                    className="w-full text-[10px] bg-white border border-zinc-200 rounded-lg py-1.5 px-2 focus:ring-2 focus:ring-red-500"
                    onChange={(e) => setField(i, 'x', e.target.value)}
                  />
                </div>
                <div className="space-y-0.5">
                  <span className="text-[9px] text-zinc-400">Y</span>
                  <input
                    type="number"
                    value={r.y}
                    className="w-full text-[10px] bg-white border border-zinc-200 rounded-lg py-1.5 px-2 focus:ring-2 focus:ring-red-500"
                    onChange={(e) => setField(i, 'y', e.target.value)}
                  />
                </div>
                <div className="space-y-0.5">
                  <span className="text-[9px] text-zinc-400">宽度</span>
                  <input
                    type="number" min={1}
                    value={r.width}
                    className="w-full text-[10px] bg-white border border-zinc-200 rounded-lg py-1.5 px-2 focus:ring-2 focus:ring-red-500"
                    onChange={(e) => setField(i, 'width', e.target.value)}
                  />
                </div>
                <div className="space-y-0.5 col-start-2">
                  <span className="text-[9px] text-zinc-400">高度</span>
                  <input
                    type="number" min={1}
                    value={r.height}
                    className="w-full text-[10px] bg-white border border-zinc-200 rounded-lg py-1.5 px-2 focus:ring-2 focus:ring-red-500"
                    onChange={(e) => setField(i, 'height', e.target.value)}
                  />
                </div>
              </div>
            </div>
          ))}
          <button
            onClick={addRegion}
            className="w-full py-1.5 text-xs text-red-600 border border-dashed border-red-200 rounded-lg hover:bg-red-50 transition-colors"
          >
            + 添加遮盖区域
          </button>
        </div>
        <p className="text-[10px] text-zinc-400 italic mt-2">
          设置每个遮盖区域所在的页码和矩形位置（PDF 用户空间单位）
        </p>
      </SettingsPanel>
    );
  };

  // ─── Dynamic Annotation List for Annotate ───

  const AnnotateSettings = ({ updateSetting: _up }: { updateSetting: (k: string, v: unknown) => void }) => {
    const [annotList, setAnnotList] = useState<{ page: number; annotation_type: string; x: number; y: number; width: number; height: number; contents: string }[]>([
      { page: 1, annotation_type: 'Text', x: 100, y: 700, width: 200, height: 50, contents: '注释内容' },
    ]);

    const updateAnnots = (list: typeof annotList) => {
      setAnnotList(list);
      _up('annotations', list.filter((a) => a.width > 0 && a.height > 0));
    };

    const addAnnot = () => {
      updateAnnots([...annotList, { page: 1, annotation_type: 'Text', x: 100, y: 700, width: 200, height: 50, contents: '' }]);
    };

    const removeAnnot = (idx: number) => {
      const next = annotList.filter((_, i) => i !== idx);
      updateAnnots(next.length ? next : [{ page: 1, annotation_type: 'Text', x: 100, y: 700, width: 200, height: 50, contents: '' }]);
    };

    const setField = (idx: number, key: string, val: string | number) => {
      const next = annotList.map((a, i) => (i === idx ? { ...a, [key]: val } : a));
      updateAnnots(next);
    };

    return (
      <SettingsPanel icon={MessageSquareText as React.ElementType} color="blue" title="注释设置">
        <div className="space-y-3">
          {annotList.map((a, i) => (
            <div key={i} className="p-3 bg-zinc-50 rounded-xl border border-zinc-100 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-zinc-500">注释 {i + 1}</span>
                <button onClick={() => removeAnnot(i)} className="p-1 text-zinc-400 hover:text-red-500 transition-colors">
                  <X className="w-3 h-3" />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-0.5">
                  <span className="text-[9px] text-zinc-400">页码</span>
                  <input type="number" min={1} value={a.page}
                    className="w-full text-[10px] bg-white border border-zinc-200 rounded-lg py-1.5 px-2 focus:ring-2 focus:ring-blue-500"
                    onChange={(e) => setField(i, 'page', parseInt(e.target.value) || 1)} />
                </div>
                <div className="space-y-0.5">
                  <span className="text-[9px] text-zinc-400">类型</span>
                  <select value={a.annotation_type}
                    className="w-full text-[10px] bg-white border border-zinc-200 rounded-lg py-1.5 px-2 focus:ring-2 focus:ring-blue-500"
                    onChange={(e) => setField(i, 'annotation_type', e.target.value)}>
                    <option value="Text">文字批注</option>
                    <option value="Highlight">高亮</option>
                    <option value="Underline">下划线</option>
                    <option value="Square">矩形框</option>
                    <option value="Circle">椭圆框</option>
                  </select>
                </div>
                <div className="space-y-0.5">
                  <span className="text-[9px] text-zinc-400">X</span>
                  <input type="number" value={a.x}
                    className="w-full text-[10px] bg-white border border-zinc-200 rounded-lg py-1.5 px-2 focus:ring-2 focus:ring-blue-500"
                    onChange={(e) => setField(i, 'x', parseFloat(e.target.value) || 0)} />
                </div>
                <div className="space-y-0.5">
                  <span className="text-[9px] text-zinc-400">Y</span>
                  <input type="number" value={a.y}
                    className="w-full text-[10px] bg-white border border-zinc-200 rounded-lg py-1.5 px-2 focus:ring-2 focus:ring-blue-500"
                    onChange={(e) => setField(i, 'y', parseFloat(e.target.value) || 0)} />
                </div>
                <div className="space-y-0.5">
                  <span className="text-[9px] text-zinc-400">宽度</span>
                  <input type="number" min={1} value={a.width}
                    className="w-full text-[10px] bg-white border border-zinc-200 rounded-lg py-1.5 px-2 focus:ring-2 focus:ring-blue-500"
                    onChange={(e) => setField(i, 'width', parseFloat(e.target.value) || 1)} />
                </div>
                <div className="space-y-0.5">
                  <span className="text-[9px] text-zinc-400">高度</span>
                  <input type="number" min={1} value={a.height}
                    className="w-full text-[10px] bg-white border border-zinc-200 rounded-lg py-1.5 px-2 focus:ring-2 focus:ring-blue-500"
                    onChange={(e) => setField(i, 'height', parseFloat(e.target.value) || 1)} />
                </div>
              </div>
              <div className="space-y-0.5">
                <span className="text-[9px] text-zinc-400">注释文字</span>
                <input type="text" value={a.contents} placeholder="输入注释文本"
                  className="w-full text-[10px] bg-white border border-zinc-200 rounded-lg py-1.5 px-2 focus:ring-2 focus:ring-blue-500"
                  onChange={(e) => setField(i, 'contents', e.target.value)} />
              </div>
            </div>
          ))}
          <button onClick={addAnnot}
            className="w-full py-1.5 text-xs text-blue-600 border border-dashed border-blue-200 rounded-lg hover:bg-blue-50 transition-colors">
            + 添加注释
          </button>
        </div>
        <p className="text-[10px] text-zinc-400 italic mt-2">
          设置每个注释的位置、类型和内容
        </p>
      </SettingsPanel>
    );
  };

  // ─── Invoice Creator Settings ───

  const InvoiceSettings = ({
    updateSetting: _up,
    settings,
  }: {
    updateSetting: (k: string, v: unknown) => void;
    settings: Record<string, unknown>;
  }) => {
    const [items, setItems] = useState<{ name: string; quantity: number; unitPrice: number }[]>([
      { name: '', quantity: 1, unitPrice: 0 },
    ]);

    const updateItems = (newItems: typeof items) => {
      setItems(newItems);
      _up('invoiceItems', newItems.filter((i) => i.name.trim()));
    };

    const addItem = () => {
      updateItems([...items, { name: '', quantity: 1, unitPrice: 0 }]);
    };

    const removeItem = (idx: number) => {
      const next = items.filter((_, i) => i !== idx);
      updateItems(next.length ? next : [{ name: '', quantity: 1, unitPrice: 0 }]);
    };

    const setItem = (idx: number, key: 'name' | 'quantity' | 'unitPrice', val: string | number) => {
      const numVal = typeof val === 'string' ? (key === 'name' ? val : parseFloat(val) || 0) : val;
      const next = items.map((item, i) => (i === idx ? { ...item, [key]: numVal } : item));
      updateItems(next);
    };

    const total = items.reduce((sum, item) => sum + (item.quantity || 0) * (item.unitPrice || 0), 0);

    return (
      <div className="space-y-4">
        {/* 基本信息 */}
        <SettingsPanel icon={Calculator} color="blue" title="基本信息">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <span className="text-[10px] text-zinc-400">发票编号</span>
              <input
                type="text"
                placeholder="INV-2024-001"
                defaultValue=""
                className="w-full text-xs bg-zinc-50 border border-zinc-100 rounded-lg py-2 px-3 focus:ring-2 focus:ring-blue-500"
                onChange={(e) => _up('invoiceNumber', e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <span className="text-[10px] text-zinc-400">日期</span>
              <input
                type="date"
                defaultValue={new Date().toISOString().split('T')[0]}
                className="w-full text-xs bg-zinc-50 border border-zinc-100 rounded-lg py-2 px-3 focus:ring-2 focus:ring-blue-500"
                onChange={(e) => _up('invoiceDate', e.target.value)}
              />
            </div>
          </div>
        </SettingsPanel>

        {/* 开票方 & 客户 */}
        <SettingsPanel icon={Calculator} color="indigo" title="开票方与客户">
          <div className="space-y-4">
            <div className="space-y-2">
              <span className="text-xs font-bold text-zinc-500">开票方</span>
              <input
                type="text"
                placeholder="公司名称"
                className="w-full text-xs bg-zinc-50 border border-zinc-100 rounded-lg py-2 px-3 focus:ring-2 focus:ring-indigo-500"
                onChange={(e) => _up('issuerName', e.target.value)}
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="地址"
                  className="w-full text-xs bg-zinc-50 border border-zinc-100 rounded-lg py-2 px-3 focus:ring-2 focus:ring-indigo-500"
                  onChange={(e) => _up('issuerAddress', e.target.value)}
                />
                <input
                  type="text"
                  placeholder="电话"
                  className="w-full text-xs bg-zinc-50 border border-zinc-100 rounded-lg py-2 px-3 focus:ring-2 focus:ring-indigo-500"
                  onChange={(e) => _up('issuerPhone', e.target.value)}
                />
              </div>
            </div>
            <div className="w-full h-px bg-zinc-100" />
            <div className="space-y-2">
              <span className="text-xs font-bold text-zinc-500">客户</span>
              <input
                type="text"
                placeholder="客户名称"
                className="w-full text-xs bg-zinc-50 border border-zinc-100 rounded-lg py-2 px-3 focus:ring-2 focus:ring-indigo-500"
                onChange={(e) => _up('clientName', e.target.value)}
              />
              <input
                type="text"
                placeholder="客户地址"
                className="w-full text-xs bg-zinc-50 border border-zinc-100 rounded-lg py-2 px-3 focus:ring-2 focus:ring-indigo-500"
                onChange={(e) => _up('clientAddress', e.target.value)}
              />
            </div>
          </div>
        </SettingsPanel>

        {/* 商品明细 */}
        <SettingsPanel icon={Calculator} color="emerald" title="账单明细">
          <div className="space-y-3">
            {/* 表头 */}
            <div className="grid grid-cols-[1fr_60px_80px_80px] gap-2 text-[10px] font-bold text-zinc-400 px-1">
              <span>商品名称</span>
              <span className="text-center">数量</span>
              <span className="text-right">单价</span>
              <span className="text-right">金额</span>
            </div>

            {/* 商品行 */}
            {items.map((item, idx) => {
              const amount = (item.quantity || 0) * (item.unitPrice || 0);
              return (
                <div key={idx} className="grid grid-cols-[1fr_60px_80px_80px_24px] gap-2 items-center">
                  <input
                    type="text"
                    placeholder="商品/服务名称"
                    value={item.name}
                    className="w-full text-[11px] bg-zinc-50 border border-zinc-100 rounded-lg py-1.5 px-2 focus:ring-2 focus:ring-emerald-500"
                    onChange={(e) => setItem(idx, 'name', e.target.value)}
                  />
                  <input
                    type="number"
                    min={0}
                    value={item.quantity}
                    className="w-full text-[11px] text-center bg-zinc-50 border border-zinc-100 rounded-lg py-1.5 px-1 focus:ring-2 focus:ring-emerald-500"
                    onChange={(e) => setItem(idx, 'quantity', e.target.value)}
                  />
                  <input
                    type="number"
                    min={0}
                    step={0.01}
                    value={item.unitPrice}
                    className="w-full text-[11px] text-right bg-zinc-50 border border-zinc-100 rounded-lg py-1.5 px-2 focus:ring-2 focus:ring-emerald-500"
                    onChange={(e) => setItem(idx, 'unitPrice', e.target.value)}
                  />
                  <span className="text-[11px] text-right text-zinc-700 font-medium tabular-nums">
                    ¥{amount.toFixed(2)}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeItem(idx)}
                    className="p-1 text-zinc-400 hover:text-red-500 transition-colors"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}

            {/* 添加按钮 */}
            <button
              type="button"
              onClick={addItem}
              className="w-full py-2 text-xs text-emerald-600 border border-dashed border-emerald-200 rounded-lg hover:bg-emerald-50 transition-colors"
            >
              + 添加商品
            </button>

            {/* 合计 */}
            <div className="flex justify-end pt-2 border-t border-zinc-100">
              <div className="flex items-center gap-4">
                <span className="text-xs font-bold text-zinc-500">合计</span>
                <span className="text-lg font-black text-emerald-700 tabular-nums">
                  ¥{total.toFixed(2)}
                </span>
              </div>
            </div>
          </div>
        </SettingsPanel>

        {/* 备注 */}
        <SettingsPanel icon={Calculator} color="amber" title="备注">
          <textarea
            placeholder="付款条款、备注信息..."
            rows={3}
            className="w-full text-xs bg-zinc-50 border border-zinc-100 rounded-lg py-2 px-3 focus:ring-2 focus:ring-amber-500 resize-none"
            onChange={(e) => _up('invoiceNotes', e.target.value)}
          />
        </SettingsPanel>
      </div>
    );
  };

  // ─── App Creator Settings ───

  const AppSettings = ({
    updateSetting: _up,
    settings,
  }: {
    updateSetting: (k: string, v: unknown) => void;
    settings: Record<string, unknown>;
  }) => {
    // Education history
    const [eduItems, setEduItems] = useState<{ school: string; degree: string; major: string; startDate: string; endDate: string }[]>([
      { school: '', degree: '', major: '', startDate: '', endDate: '' },
    ]);
    // Work experience
    const [workItems, setWorkItems] = useState<{ company: string; position: string; startDate: string; endDate: string; description: string }[]>([
      { company: '', position: '', startDate: '', endDate: '', description: '' },
    ]);
    // Skills
    const [skillList, setSkillList] = useState<string[]>(['']);

    const updateEduItems = (items: typeof eduItems) => {
      setEduItems(items);
      _up('appEduItems', items.filter((i) => i.school.trim()));
    };
    const updateWorkItems = (items: typeof workItems) => {
      setWorkItems(items);
      _up('appWorkItems', items.filter((i) => i.company.trim()));
    };
    const updateSkills = (skills: string[]) => {
      setSkillList(skills);
      _up('appSkills', skills.filter((s) => s.trim()));
    };

    const addEdu = () => {
      updateEduItems([...eduItems, { school: '', degree: '', major: '', startDate: '', endDate: '' }]);
    };
    const removeEdu = (idx: number) => {
      const next = eduItems.filter((_, i) => i !== idx);
      updateEduItems(next.length ? next : [{ school: '', degree: '', major: '', startDate: '', endDate: '' }]);
    };
    const setEduField = (idx: number, key: string, val: string) => {
      const next = eduItems.map((item, i) => (i === idx ? { ...item, [key]: val } : item));
      updateEduItems(next);
    };

    const addWork = () => {
      updateWorkItems([...workItems, { company: '', position: '', startDate: '', endDate: '', description: '' }]);
    };
    const removeWork = (idx: number) => {
      const next = workItems.filter((_, i) => i !== idx);
      updateWorkItems(next.length ? next : [{ company: '', position: '', startDate: '', endDate: '', description: '' }]);
    };
    const setWorkField = (idx: number, key: string, val: string) => {
      const next = workItems.map((item, i) => (i === idx ? { ...item, [key]: val } : item));
      updateWorkItems(next);
    };

    const addSkill = () => {
      updateSkills([...skillList, '']);
    };
    const removeSkill = (idx: number) => {
      const next = skillList.filter((_, i) => i !== idx);
      updateSkills(next.length ? next : ['']);
    };
    const setSkill = (idx: number, val: string) => {
      const next = skillList.map((s, i) => (i === idx ? val : s));
      updateSkills(next);
    };

    return (
      <div className="space-y-4">
        {/* 个人信息 */}
        <SettingsPanel icon={FileText} color="blue" title="个人信息">
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <span className="text-[10px] text-zinc-400">姓名</span>
                <input
                  type="text"
                  placeholder="您的姓名"
                  className="w-full text-xs bg-zinc-50 border border-zinc-100 rounded-lg py-2 px-3 focus:ring-2 focus:ring-blue-500"
                  onChange={(e) => _up('appName', e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <span className="text-[10px] text-zinc-400">邮箱</span>
                <input
                  type="email"
                  placeholder="email@example.com"
                  className="w-full text-xs bg-zinc-50 border border-zinc-100 rounded-lg py-2 px-3 focus:ring-2 focus:ring-blue-500"
                  onChange={(e) => _up('appEmail', e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <span className="text-[10px] text-zinc-400">电话</span>
                <input
                  type="tel"
                  placeholder="138-0000-0000"
                  className="w-full text-xs bg-zinc-50 border border-zinc-100 rounded-lg py-2 px-3 focus:ring-2 focus:ring-blue-500"
                  onChange={(e) => _up('appPhone', e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <span className="text-[10px] text-zinc-400">地址</span>
                <input
                  type="text"
                  placeholder="所在城市/地址"
                  className="w-full text-xs bg-zinc-50 border border-zinc-100 rounded-lg py-2 px-3 focus:ring-2 focus:ring-blue-500"
                  onChange={(e) => _up('appAddress', e.target.value)}
                />
              </div>
            </div>
          </div>
        </SettingsPanel>

        {/* 求职意向 */}
        <SettingsPanel icon={FileText} color="indigo" title="求职意向">
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <span className="text-[10px] text-zinc-400">目标职位</span>
                <input
                  type="text"
                  placeholder="如：高级前端工程师"
                  className="w-full text-xs bg-zinc-50 border border-zinc-100 rounded-lg py-2 px-3 focus:ring-2 focus:ring-indigo-500"
                  onChange={(e) => _up('appTargetPosition', e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <span className="text-[10px] text-zinc-400">期望薪资</span>
                <input
                  type="text"
                  placeholder="面议 / 20K-30K"
                  className="w-full text-xs bg-zinc-50 border border-zinc-100 rounded-lg py-2 px-3 focus:ring-2 focus:ring-indigo-500"
                  onChange={(e) => _up('appExpectedSalary', e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-1">
              <span className="text-[10px] text-zinc-400">个人简介</span>
              <textarea
                placeholder="简要介绍自己的核心竞争力和职业目标..."
                rows={3}
                className="w-full text-xs bg-zinc-50 border border-zinc-100 rounded-lg py-2 px-3 focus:ring-2 focus:ring-indigo-500 resize-none"
                onChange={(e) => _up('appSummary', e.target.value)}
              />
            </div>
          </div>
        </SettingsPanel>

        {/* 教育经历 */}
        <SettingsPanel icon={FileText} color="orange" title="教育经历">
          <div className="space-y-3">
            {eduItems.map((item, idx) => (
              <div key={idx} className="p-3 bg-zinc-50 rounded-xl border border-zinc-100 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold text-zinc-500">教育 {idx + 1}</span>
                  <button
                    type="button"
                    onClick={() => removeEdu(idx)}
                    className="p-1 text-zinc-400 hover:text-red-500 transition-colors"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="col-span-2 space-y-0.5">
                    <span className="text-[9px] text-zinc-400">学校名称</span>
                    <input
                      type="text"
                      placeholder="大学名称"
                      value={item.school}
                      className="w-full text-[11px] bg-white border border-zinc-200 rounded-lg py-1.5 px-2 focus:ring-2 focus:ring-orange-500"
                      onChange={(e) => setEduField(idx, 'school', e.target.value)}
                    />
                  </div>
                  <div className="space-y-0.5">
                    <span className="text-[9px] text-zinc-400">学位</span>
                    <input
                      type="text"
                      placeholder="本科/硕士/博士"
                      value={item.degree}
                      className="w-full text-[11px] bg-white border border-zinc-200 rounded-lg py-1.5 px-2 focus:ring-2 focus:ring-orange-500"
                      onChange={(e) => setEduField(idx, 'degree', e.target.value)}
                    />
                  </div>
                  <div className="space-y-0.5">
                    <span className="text-[9px] text-zinc-400">专业</span>
                    <input
                      type="text"
                      placeholder="计算机科学"
                      value={item.major}
                      className="w-full text-[11px] bg-white border border-zinc-200 rounded-lg py-1.5 px-2 focus:ring-2 focus:ring-orange-500"
                      onChange={(e) => setEduField(idx, 'major', e.target.value)}
                    />
                  </div>
                  <div className="space-y-0.5">
                    <span className="text-[9px] text-zinc-400">开始时间</span>
                    <input
                      type="month"
                      value={item.startDate}
                      className="w-full text-[11px] bg-white border border-zinc-200 rounded-lg py-1.5 px-2 focus:ring-2 focus:ring-orange-500"
                      onChange={(e) => setEduField(idx, 'startDate', e.target.value)}
                    />
                  </div>
                  <div className="space-y-0.5">
                    <span className="text-[9px] text-zinc-400">结束时间</span>
                    <input
                      type="month"
                      value={item.endDate}
                      className="w-full text-[11px] bg-white border border-zinc-200 rounded-lg py-1.5 px-2 focus:ring-2 focus:ring-orange-500"
                      onChange={(e) => setEduField(idx, 'endDate', e.target.value)}
                    />
                  </div>
                </div>
              </div>
            ))}
            <button
              type="button"
              onClick={addEdu}
              className="w-full py-2 text-xs text-orange-600 border border-dashed border-orange-200 rounded-lg hover:bg-orange-50 transition-colors"
            >
              + 添加教育经历
            </button>
          </div>
        </SettingsPanel>

        {/* 工作经历 */}
        <SettingsPanel icon={FileText} color="emerald" title="工作经历">
          <div className="space-y-3">
            {workItems.map((item, idx) => (
              <div key={idx} className="p-3 bg-zinc-50 rounded-xl border border-zinc-100 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold text-zinc-500">工作 {idx + 1}</span>
                  <button
                    type="button"
                    onClick={() => removeWork(idx)}
                    className="p-1 text-zinc-400 hover:text-red-500 transition-colors"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-0.5">
                    <span className="text-[9px] text-zinc-400">公司</span>
                    <input
                      type="text"
                      placeholder="公司名称"
                      value={item.company}
                      className="w-full text-[11px] bg-white border border-zinc-200 rounded-lg py-1.5 px-2 focus:ring-2 focus:ring-emerald-500"
                      onChange={(e) => setWorkField(idx, 'company', e.target.value)}
                    />
                  </div>
                  <div className="space-y-0.5">
                    <span className="text-[9px] text-zinc-400">职位</span>
                    <input
                      type="text"
                      placeholder="职位名称"
                      value={item.position}
                      className="w-full text-[11px] bg-white border border-zinc-200 rounded-lg py-1.5 px-2 focus:ring-2 focus:ring-emerald-500"
                      onChange={(e) => setWorkField(idx, 'position', e.target.value)}
                    />
                  </div>
                  <div className="space-y-0.5">
                    <span className="text-[9px] text-zinc-400">开始时间</span>
                    <input
                      type="month"
                      value={item.startDate}
                      className="w-full text-[11px] bg-white border border-zinc-200 rounded-lg py-1.5 px-2 focus:ring-2 focus:ring-emerald-500"
                      onChange={(e) => setWorkField(idx, 'startDate', e.target.value)}
                    />
                  </div>
                  <div className="space-y-0.5">
                    <span className="text-[9px] text-zinc-400">结束时间</span>
                    <input
                      type="month"
                      value={item.endDate}
                      className="w-full text-[11px] bg-white border border-zinc-200 rounded-lg py-1.5 px-2 focus:ring-2 focus:ring-emerald-500"
                      onChange={(e) => setWorkField(idx, 'endDate', e.target.value)}
                    />
                  </div>
                </div>
                <div className="space-y-0.5">
                  <span className="text-[9px] text-zinc-400">工作描述</span>
                  <textarea
                    placeholder="每行一条工作职责/成就"
                    rows={3}
                    value={item.description}
                    className="w-full text-[11px] bg-white border border-zinc-200 rounded-lg py-1.5 px-2 focus:ring-2 focus:ring-emerald-500 resize-none"
                    onChange={(e) => setWorkField(idx, 'description', e.target.value)}
                  />
                </div>
              </div>
            ))}
            <button
              type="button"
              onClick={addWork}
              className="w-full py-2 text-xs text-emerald-600 border border-dashed border-emerald-200 rounded-lg hover:bg-emerald-50 transition-colors"
            >
              + 添加工作经历
            </button>
          </div>
        </SettingsPanel>

        {/* 技能标签 */}
        <SettingsPanel icon={FileText} color="purple" title="技能">
          <div className="space-y-2">
            {skillList.map((skill, idx) => (
              <div key={idx} className="flex gap-2 items-center">
                <input
                  type="text"
                  placeholder="如：JavaScript、React、Python"
                  value={skill}
                  className="flex-1 text-[11px] bg-zinc-50 border border-zinc-100 rounded-lg py-1.5 px-2 focus:ring-2 focus:ring-purple-500"
                  onChange={(e) => setSkill(idx, e.target.value)}
                />
                <button
                  type="button"
                  onClick={() => removeSkill(idx)}
                  className="p-1.5 text-zinc-400 hover:text-red-500 transition-colors flex-shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
            <button
              type="button"
              onClick={addSkill}
              className="w-full py-1.5 text-xs text-purple-600 border border-dashed border-purple-200 rounded-lg hover:bg-purple-50 transition-colors"
            >
              + 添加技能
            </button>
          </div>
        </SettingsPanel>

        {/* 自我评价 */}
        <SettingsPanel icon={FileText} color="rose" title="自我评价（可选）">
          <textarea
            placeholder="简要描述个人特质、职业态度和未来规划..."
            rows={4}
            className="w-full text-xs bg-zinc-50 border border-zinc-100 rounded-lg py-2 px-3 focus:ring-2 focus:ring-rose-500 resize-none"
            onChange={(e) => _up('appSelfEval', e.target.value)}
          />
        </SettingsPanel>
      </div>
    );
  };

  // ─── Form Creator Settings ───

  const FormCreatorSettings = ({
    updateSetting: _up,
    settings,
  }: {
    updateSetting: (k: string, v: unknown) => void;
    settings: Record<string, unknown>;
  }) => {
    interface FormFieldItem {
      name: string;
      fieldType: string;
      page: number;
      x: number;
      y: number;
      width: number;
      height: number;
      defaultValue: string;
      options: string[];
      required: boolean;
      readOnly: boolean;
      maxLength: string;
      tooltip: string;
      radioGroup: string;
    }

    const [fieldList, setFieldList] = useState<FormFieldItem[]>([
      { name: '', fieldType: 'text', page: 1, x: 50, y: 50, width: 200, height: 30, defaultValue: '', options: [], required: false, readOnly: false, maxLength: '', tooltip: '', radioGroup: '' },
    ]);

    const updateFields = (list: FormFieldItem[]) => {
      setFieldList(list);
      // 传递给 Tauri 命令时使用 snake_case
      const mapped = list
        .filter((f) => f.name.trim())
        .map((f) => ({
          name: f.name.trim(),
          field_type: f.fieldType,
          page: f.page,
          x: f.x,
          y: f.y,
          width: f.width,
          height: f.height,
          default_value: f.defaultValue || null,
          options: f.options,
          required: f.required,
          read_only: f.readOnly,
          max_length: f.maxLength ? parseInt(f.maxLength) || null : null,
          tooltip: f.tooltip || null,
          radio_group: f.radioGroup || null,
        }));
      _up('formFields', mapped);
    };

    const addField = () => {
      updateFields([
        ...fieldList,
        { name: '', fieldType: 'text', page: 1, x: 50, y: 50, width: 200, height: 30, defaultValue: '', options: [], required: false, readOnly: false, maxLength: '', tooltip: '', radioGroup: '' },
      ]);
    };

    const removeField = (idx: number) => {
      const next = fieldList.filter((_, i) => i !== idx);
      updateFields(next.length ? next : [
        { name: '', fieldType: 'text', page: 1, x: 50, y: 50, width: 200, height: 30, defaultValue: '', options: [], required: false, readOnly: false, maxLength: '', tooltip: '', radioGroup: '' },
      ]);
    };

    const setField = (idx: number, key: keyof FormFieldItem, val: string | number | boolean) => {
      const numVal = typeof val === 'string' && key !== 'name' && key !== 'fieldType' && key !== 'defaultValue' && key !== 'tooltip' && key !== 'maxLength' && key !== 'radioGroup'
        ? parseFloat(val) || 0
        : val;
      const next = fieldList.map((f, i) => (i === idx ? { ...f, [key]: numVal } : f));
      updateFields(next);
    };

    const addOption = (idx: number) => {
      const next = fieldList.map((f, i) => {
        if (i === idx) {
          return { ...f, options: [...f.options, ''] };
        }
        return f;
      });
      setFieldList(next);
      // Also trigger updateFields via an options update
      const updatedList = next;
      const mapped = updatedList
        .filter((f: FormFieldItem) => f.name.trim())
        .map((f: FormFieldItem) => ({
          name: f.name.trim(),
          field_type: f.fieldType,
          page: f.page,
          x: f.x,
          y: f.y,
          width: f.width,
          height: f.height,
          default_value: f.defaultValue || null,
          options: f.options,
          required: f.required,
          read_only: f.readOnly,
          max_length: f.maxLength ? parseInt(f.maxLength) || null : null,
          tooltip: f.tooltip || null,
          radio_group: f.radioGroup || null,
        }));
      _up('formFields', mapped);
    };

    const removeOption = (fieldIdx: number, optIdx: number) => {
      const next = fieldList.map((f, i) => {
        if (i === fieldIdx) {
          return { ...f, options: f.options.filter((_, oi) => oi !== optIdx) };
        }
        return f;
      });
      setFieldList(next);
      const updatedList = next;
      const mapped = updatedList
        .filter((f: FormFieldItem) => f.name.trim())
        .map((f: FormFieldItem) => ({
          name: f.name.trim(),
          field_type: f.fieldType,
          page: f.page,
          x: f.x,
          y: f.y,
          width: f.width,
          height: f.height,
          default_value: f.defaultValue || null,
          options: f.options,
          required: f.required,
          read_only: f.readOnly,
          max_length: f.maxLength ? parseInt(f.maxLength) || null : null,
          tooltip: f.tooltip || null,
          radio_group: f.radioGroup || null,
        }));
      _up('formFields', mapped);
    };

    const setOption = (fieldIdx: number, optIdx: number, val: string) => {
      const next = fieldList.map((f, i) => {
        if (i === fieldIdx) {
          const newOpts = [...f.options];
          newOpts[optIdx] = val;
          return { ...f, options: newOpts };
        }
        return f;
      });
      setFieldList(next);
      const updatedList = next;
      const mapped = updatedList
        .filter((f: FormFieldItem) => f.name.trim())
        .map((f: FormFieldItem) => ({
          name: f.name.trim(),
          field_type: f.fieldType,
          page: f.page,
          x: f.x,
          y: f.y,
          width: f.width,
          height: f.height,
          default_value: f.defaultValue || null,
          options: f.options,
          required: f.required,
          read_only: f.readOnly,
          max_length: f.maxLength ? parseInt(f.maxLength) || null : null,
          tooltip: f.tooltip || null,
          radio_group: f.radioGroup || null,
        }));
      _up('formFields', mapped);
    };

    const totalFields = fieldList.filter((f) => f.name.trim()).length;

    return (
      <div className="space-y-4">
        {/* 字段列表 */}
        <SettingsPanel icon={FileText} color="blue" title="表单字段配置">
          <div className="space-y-3">
            <p className="text-[10px] text-zinc-400 leading-relaxed">
              配置表单中的每个字段。字段将按顺序从上到下排列在 PDF 页面上。
              PDF 坐标原点在页面左下角，Y 从页面顶部向下计算。
            </p>
            <div className="flex items-center gap-2 p-2 bg-amber-50 rounded-lg">
              <div className="w-1.5 h-1.5 rounded-full bg-amber-500 flex-shrink-0" />
              <span className="text-[9px] text-amber-700">
                未选择文件时创建空白 PDF，选择 PDF 文件后在文件上叠加表单字段
              </span>
            </div>

            {fieldList.map((field, idx) => (
              <div key={idx} className="p-3 bg-zinc-50 rounded-xl border border-zinc-100 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold text-zinc-500">
                    字段 {idx + 1}
                    {field.name && <span className="text-zinc-400 ml-1">({field.name})</span>}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeField(idx)}
                    className="p-1 text-zinc-400 hover:text-red-500 transition-colors"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>

                {/* 基本属性 */}
                <div className="grid grid-cols-2 gap-2">
                  <div className="col-span-2 space-y-0.5">
                    <span className="text-[9px] text-zinc-400">字段名称</span>
                    <input
                      type="text"
                      placeholder="如：姓名、邮箱、同意条款"
                      value={field.name}
                      className="w-full text-[11px] bg-white border border-zinc-200 rounded-lg py-1.5 px-2 focus:ring-2 focus:ring-blue-500"
                      onChange={(e) => setField(idx, 'name', e.target.value)}
                    />
                  </div>
                  <div className="space-y-0.5">
                    <span className="text-[9px] text-zinc-400">字段类型</span>
                    <select
                      value={field.fieldType}
                      className="w-full text-[11px] bg-white border border-zinc-200 rounded-lg py-1.5 px-2 focus:ring-2 focus:ring-blue-500"
                      onChange={(e) => setField(idx, 'fieldType', e.target.value)}
                    >
                      <option value="text">文本输入框 (Text)</option>
                      <option value="textarea">多行文本域 (TextArea)</option>
                      <option value="checkbox">复选框 (Checkbox)</option>
                      <option value="choice">下拉选择框 (Choice)</option>
                      <option value="radio">单选按钮组 (Radio)</option>
                    </select>
                  </div>
                  <div className="space-y-0.5">
                    <span className="text-[9px] text-zinc-400">页码</span>
                    <input
                      type="number" min={1}
                      value={field.page}
                      className="w-full text-[11px] bg-white border border-zinc-200 rounded-lg py-1.5 px-2 focus:ring-2 focus:ring-blue-500"
                      onChange={(e) => setField(idx, 'page', parseInt(e.target.value) || 1)}
                    />
                  </div>
                </div>

                {/* 位置和尺寸 */}
                <div className="grid grid-cols-4 gap-2">
                  <div className="space-y-0.5">
                    <span className="text-[9px] text-zinc-400">X (pt)</span>
                    <input
                      type="number" min={0}
                      value={field.x}
                      className="w-full text-[10px] bg-white border border-zinc-200 rounded-lg py-1.5 px-2 focus:ring-2 focus:ring-blue-500"
                      onChange={(e) => setField(idx, 'x', e.target.value)}
                    />
                  </div>
                  <div className="space-y-0.5">
                    <span className="text-[9px] text-zinc-400">Y (pt)</span>
                    <input
                      type="number" min={0}
                      value={field.y}
                      className="w-full text-[10px] bg-white border border-zinc-200 rounded-lg py-1.5 px-2 focus:ring-2 focus:ring-blue-500"
                      onChange={(e) => setField(idx, 'y', e.target.value)}
                    />
                  </div>
                  <div className="space-y-0.5">
                    <span className="text-[9px] text-zinc-400">宽度</span>
                    <input
                      type="number" min={1}
                      value={field.width}
                      className="w-full text-[10px] bg-white border border-zinc-200 rounded-lg py-1.5 px-2 focus:ring-2 focus:ring-blue-500"
                      onChange={(e) => setField(idx, 'width', e.target.value)}
                    />
                  </div>
                  <div className="space-y-0.5">
                    <span className="text-[9px] text-zinc-400">高度</span>
                    <input
                      type="number" min={1}
                      value={field.height}
                      className="w-full text-[10px] bg-white border border-zinc-200 rounded-lg py-1.5 px-2 focus:ring-2 focus:ring-blue-500"
                      onChange={(e) => setField(idx, 'height', e.target.value)}
                    />
                  </div>
                </div>

                {/* 默认值（仅文本字段） */}
                {field.fieldType === 'text' && (
                  <div className="space-y-0.5">
                    <span className="text-[9px] text-zinc-400">默认值（可选）</span>
                    <input
                      type="text"
                      placeholder="输入默认显示文本"
                      value={field.defaultValue}
                      className="w-full text-[11px] bg-white border border-zinc-200 rounded-lg py-1.5 px-2 focus:ring-2 focus:ring-blue-500"
                      onChange={(e) => setField(idx, 'defaultValue', e.target.value)}
                    />
                  </div>
                )}

                {/* 字段属性（文本类字段） */}
                {(field.fieldType === 'text' || field.fieldType === 'textarea') && (
                  <div className="grid grid-cols-2 gap-2">
                    <label className="flex items-center gap-1.5 text-[9px] text-zinc-500 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={field.required}
                        onChange={(e) => setField(idx, 'required', e.target.checked)}
                        className="rounded border-zinc-300 text-blue-600 focus:ring-blue-500"
                      />
                      必填
                    </label>
                    <label className="flex items-center gap-1.5 text-[9px] text-zinc-500 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={field.readOnly}
                        onChange={(e) => setField(idx, 'readOnly', e.target.checked)}
                        className="rounded border-zinc-300 text-blue-600 focus:ring-blue-500"
                      />
                      只读
                    </label>
                    <div className="space-y-0.5">
                      <span className="text-[9px] text-zinc-400">最大长度</span>
                      <input
                        type="number" min={0} placeholder="不限"
                        value={field.maxLength}
                        className="w-full text-[10px] bg-white border border-zinc-200 rounded-lg py-1 px-2 focus:ring-2 focus:ring-blue-500"
                        onChange={(e) => setField(idx, 'maxLength', e.target.value)}
                      />
                    </div>
                    <div className="space-y-0.5">
                      <span className="text-[9px] text-zinc-400">提示文本</span>
                      <input
                        type="text" placeholder="鼠标悬停时显示"
                        value={field.tooltip}
                        className="w-full text-[10px] bg-white border border-zinc-200 rounded-lg py-1 px-2 focus:ring-2 focus:ring-blue-500"
                        onChange={(e) => setField(idx, 'tooltip', e.target.value)}
                      />
                    </div>
                  </div>
                )}

                {field.fieldType === 'checkbox' && (
                  <p className="text-[9px] text-zinc-400 italic">
                    复选框的初始状态为未选中，用户点击后可切换
                  </p>
                )}

                {/* 选项列表（下拉选择框 / 单选按钮组） */}
                {(field.fieldType === 'choice' || field.fieldType === 'radio') && (
                  <div className="space-y-1.5">
                    <span className="text-[9px] text-zinc-400">选项列表</span>
                    {field.options.map((opt, oi) => (
                      <div key={oi} className="flex gap-1 items-center">
                        <input
                          type="text"
                          placeholder={`选项 ${oi + 1}`}
                          value={opt}
                          className="flex-1 text-[10px] bg-white border border-zinc-200 rounded-lg py-1 px-2 focus:ring-2 focus:ring-blue-500"
                          onChange={(e) => setOption(idx, oi, e.target.value)}
                        />
                        <button
                          type="button"
                          onClick={() => removeOption(idx, oi)}
                          className="p-1 text-zinc-400 hover:text-red-500 transition-colors flex-shrink-0"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() => addOption(idx)}
                      className="w-full py-1 text-[10px] text-blue-600 border border-dashed border-blue-200 rounded-lg hover:bg-blue-50 transition-colors"
                    >
                      + 添加选项
                    </button>

                    {/* 单选按钮组名称 */}
                    {field.fieldType === 'radio' && (
                      <div className="space-y-0.5 pt-1">
                        <span className="text-[9px] text-zinc-400">单选按钮组名称</span>
                        <input
                          type="text"
                          placeholder="如: gender, color"
                          value={field.radioGroup}
                          className="w-full text-[10px] bg-white border border-zinc-200 rounded-lg py-1 px-2 focus:ring-2 focus:ring-blue-500"
                          onChange={(e) => setField(idx, 'radioGroup', e.target.value)}
                        />
                        <p className="text-[8px] text-zinc-400 italic">
                          同组名称的单选按钮将互斥选择
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}

            <button
              type="button"
              onClick={addField}
              className="w-full py-2 text-xs text-blue-600 border border-dashed border-blue-200 rounded-lg hover:bg-blue-50 transition-colors"
            >
              + 添加字段
            </button>

            {totalFields > 0 && (
              <div className="flex justify-end pt-2 border-t border-zinc-100">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] text-zinc-400">共</span>
                  <span className="text-sm font-bold text-blue-700">{totalFields}</span>
                  <span className="text-[10px] text-zinc-400">个字段</span>
                </div>
              </div>
            )}
          </div>
        </SettingsPanel>

        {/* A4 尺寸参考 */}
        <SettingsPanel icon={FileText} color="zinc" title="尺寸参考">
          <div className="grid grid-cols-2 gap-3">
            <div className="p-2 bg-zinc-50 rounded-lg">
              <p className="text-[10px] font-bold text-zinc-700">A4 页面</p>
              <p className="text-[9px] text-zinc-500">595 × 842 pt</p>
            </div>
            <div className="p-2 bg-zinc-50 rounded-lg">
              <p className="text-[10px] font-bold text-zinc-700">常用字段宽度</p>
              <p className="text-[9px] text-zinc-500">短文本: 150pt / 长文本: 400pt</p>
            </div>
            <div className="p-2 bg-zinc-50 rounded-lg">
              <p className="text-[10px] font-bold text-zinc-700">常用字段高度</p>
              <p className="text-[9px] text-zinc-500">单行: 25pt / 多行: 60-80pt</p>
            </div>
            <div className="p-2 bg-zinc-50 rounded-lg">
              <p className="text-[10px] font-bold text-zinc-700">坐标系统</p>
              <p className="text-[9px] text-zinc-500">Y 从页面顶部 (0) 向下递增</p>
            </div>
          </div>
        </SettingsPanel>
      </div>
    );
  };

  return (
    <motion.div
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -20 }}
      className="max-w-none mx-auto px-6 py-12"
    >
      <button
        onClick={onBack}
        className="flex items-center gap-2 text-zinc-500 hover:text-zinc-900 transition-colors mb-8 group"
      >
        <ArrowLeft className="w-4 h-4 transition-transform group-hover:-translate-x-1" />
        <span className="text-sm font-medium">返回工具列表</span>
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
        {/* Left: Main Content */}
        <div className="lg:col-span-4 space-y-8">
          <header className="flex items-start gap-6">
            <div className="w-16 h-16 bg-blue-600 rounded-2xl flex items-center justify-center shadow-xl shadow-blue-100 flex-shrink-0">
              <Icon className="w-8 h-8 text-white" />
            </div>
            <div>
              <h1 className="text-3xl font-black text-zinc-900 mb-2">{tool.name}</h1>
              <p className="text-zinc-500 text-lg">{tool.description}</p>
            </div>
          </header>

          <AnimatePresence mode="wait">
            {isViewer ? (
              filePaths.length === 0 ? (
                <motion.div
                  key="select"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="space-y-8"
                >
                  <div
                    className="relative border-2 border-dashed border-zinc-200 rounded-3xl p-12 text-center transition-all hover:border-zinc-300 hover:bg-zinc-50/50 cursor-pointer"
                    onClick={handleSelectFiles}
                  >
                    <div className="flex flex-col items-center">
                      <div className="w-16 h-16 bg-zinc-100 rounded-full flex items-center justify-center mb-4">
                        <Upload className="w-8 h-8 text-zinc-400" />
                      </div>
                      <h3 className="text-xl font-bold text-zinc-900 mb-2">选择 PDF 文件</h3>
                      <p className="text-zinc-400 text-sm">点击选择要预览的 PDF 文件</p>
                    </div>
                  </div>
                </motion.div>
              ) : (
                <motion.div
                  key="preview"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="space-y-3"
                >
                  <div className="flex items-center justify-between bg-white rounded-2xl px-4 py-3 border border-zinc-100">
                    <div className="flex items-center gap-3 overflow-hidden">
                      <FileText className="w-5 h-5 text-blue-600 flex-shrink-0" />
                      <span className="text-sm font-medium text-zinc-700 truncate">
                        {fileNameFromPath(filePaths[0])}
                      </span>
                    </div>
                    <button
                      onClick={() => setFilePaths([])}
                      className="text-xs text-blue-600 hover:text-blue-700 hover:underline whitespace-nowrap"
                    >
                      选择其他文件
                    </button>
                  </div>
                  <div
                    className="rounded-2xl overflow-hidden border border-zinc-200 bg-zinc-800"
                    style={{ height: '78vh' }}
                  >
                    <PdfPreview filePath={filePaths[0]} />
                  </div>
                </motion.div>
              )
            ) : tool.id === 'rotate' && filePaths.length > 0 && !isCompleted ? (
              <motion.div
                key="rotate-preview"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="space-y-6"
              >
                {/* File info bar */}
                <div className="flex items-center justify-between bg-white rounded-2xl px-4 py-3 border border-zinc-100">
                  <div className="flex items-center gap-3 overflow-hidden">
                    <FileText className="w-5 h-5 text-blue-600 flex-shrink-0" />
                    <span className="text-sm font-medium text-zinc-700 truncate">
                      {fileNameFromPath(filePaths[0])}
                    </span>
                  </div>
                  <button
                    onClick={() => { setFilePaths([]); setRotateTotalPages(0); }}
                    className="text-xs text-blue-600 hover:text-blue-700 hover:underline whitespace-nowrap"
                  >
                    选择其他文件
                  </button>
                </div>

                {/* Rotation controls toolbar */}
                <div className="flex flex-wrap items-center gap-3 bg-white rounded-2xl px-4 py-3 border border-zinc-100">
                  {/* Page indicator — updates via scroll */}
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-zinc-700 min-w-[60px] text-center select-none">
                      <span className="text-zinc-900">{rotatePage}</span>
                      <span className="text-zinc-400"> / {rotateTotalPages}</span>
                    </span>
                  </div>

                  <div className="w-px h-6 bg-zinc-200" />

                  {/* Per-page rotation */}
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] text-zinc-400 mr-1">当前页</span>
                    <button
                      onClick={() => setRotatePageRots((prev) => ({
                        ...prev,
                        [rotatePage]: ((prev[rotatePage] || 0) - 90 + 360) % 360,
                      }))}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-zinc-50 hover:bg-zinc-100 rounded-xl text-xs font-medium text-zinc-700 transition-colors"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      左旋
                    </button>
                    <button
                      onClick={() => setRotatePageRots((prev) => ({
                        ...prev,
                        [rotatePage]: ((prev[rotatePage] || 0) + 90) % 360,
                      }))}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-zinc-50 hover:bg-zinc-100 rounded-xl text-xs font-medium text-zinc-700 transition-colors"
                    >
                      <RotateCw className="w-3.5 h-3.5" />
                      右旋
                    </button>
                    {rotatePageRots[rotatePage] ? (
                      <button
                        onClick={() => setRotatePageRots((prev) => {
                          const next = { ...prev };
                          delete next[rotatePage];
                          return next;
                        })}
                        className="p-1.5 text-zinc-400 hover:text-red-500 transition-colors"
                        title="重置当前页旋转"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    ) : null}
                  </div>

                  <div className="w-px h-6 bg-zinc-200" />

                  {/* Document rotation dropdown */}
                  <div className="flex items-center gap-2">
                    <Rotate3D className="w-4 h-4 text-zinc-400" />
                    <select
                      value={docRotationAngle}
                      onChange={(e) => setDocRotationAngle(parseInt(e.target.value))}
                      className="text-xs bg-zinc-50 border border-zinc-200 rounded-lg py-1.5 px-3 focus:ring-2 focus:ring-blue-500"
                    >
                      <option value={90}>文档右旋转</option>
                      <option value={-90}>文档左旋转</option>
                    </select>
                  </div>
                </div>

                {/* PDF preview */}
                <div
                  className="rounded-2xl overflow-hidden border border-zinc-200 bg-zinc-800"
                  style={{ height: '60vh' }}
                >
                  <PdfPreview
                    filePath={filePaths[0]}
                    pageRotations={rotatePageRots}
                    onActivePageChange={(p) => setRotatePage(p)}
                  />
                </div>

                {/* Error */}
                {error && (
                  <div className="p-4 bg-red-50 border border-red-100 rounded-2xl text-red-700 text-sm">
                    {error}
                  </div>
                )}

                {/* Process button */}
                <button
                  disabled={isProcessing}
                  onClick={handleProcess}
                  className={`w-full py-4 rounded-2xl font-bold text-lg shadow-xl transition-all flex items-center justify-center gap-3 ${
                    !isProcessing
                      ? 'bg-zinc-900 text-white hover:bg-zinc-800 shadow-zinc-200'
                      : 'bg-zinc-100 text-zinc-400 cursor-not-allowed'
                  }`}
                >
                  {isProcessing ? (
                    <>
                      <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      正在处理...
                    </>
                  ) : (
                    <>
                      <RotateCw className="w-5 h-5" />
                      开始旋转文档
                    </>
                  )}
                </button>
              </motion.div>
            ) : tool.id === 'replace-text' && filePaths.length > 0 && !isCompleted ? (
              <motion.div
                key="replace-preview"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="space-y-6"
              >
                {/* 文件信息栏 */}
                <div className="flex items-center justify-between bg-white rounded-2xl px-4 py-3 border border-zinc-100">
                  <div className="flex items-center gap-3 overflow-hidden">
                    <FileText className="w-4 h-4 text-blue-500 flex-shrink-0" />
                    <span className="text-sm font-medium text-zinc-600 truncate">
                      {fileNameFromPath(filePaths[0])}
                    </span>
                  </div>
                  <button
                    onClick={() => setFilePaths([])}
                    className="text-xs text-blue-500 hover:text-blue-600 hover:underline whitespace-nowrap ml-3"
                  >
                    选择其他文件
                  </button>
                </div>

                {/* PDF 预览（scroll 模式：所有页面垂直排列，滚轮自然浏览，与 WPS 一致） */}
                <div
                  className="rounded-2xl overflow-hidden border border-zinc-200"
                  style={{ height: '60vh' }}
                >
                  <PdfPreview filePath={filePaths[0]} mode="scroll" />
                </div>

                {/* 错误提示 */}
                {error && (
                  <div className="p-4 bg-red-50 border border-red-100 rounded-2xl text-red-700 text-sm">
                    {error}
                  </div>
                )}

              </motion.div>
            ) : !isCompleted ? (
              <motion.div
                key="processing"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="space-y-8"
              >
                {/* Settings */}
                {renderSpecificSettings()}

                {/* File Selection */}
                {!isPwdGen && !isQrGen && !isWebToPdf && !isCamera && !isInvoiceCreator && !isAppCreator && (
                  <div
                    className="relative border-2 border-dashed border-zinc-200 rounded-3xl p-12 text-center transition-all hover:border-zinc-300 hover:bg-zinc-50/50 cursor-pointer"
                    onClick={handleSelectFiles}
                  >
                    <div className="flex flex-col items-center">
                      <div className="w-16 h-16 bg-zinc-100 rounded-full flex items-center justify-center mb-4">
                        <Upload className="w-8 h-8 text-zinc-400" />
                      </div>
                      <h3 className="text-xl font-bold text-zinc-900 mb-2">
                        {filePaths.length > 0 ? '添加更多文件' : '选择文件'}
                      </h3>
                      <p className="text-zinc-400 text-sm">点击选择本地文件</p>
                    </div>
                  </div>
                )}

                {/* File List */}
                {!isPwdGen && !isQrGen && !isWebToPdf && !isCamera && !isInvoiceCreator && !isAppCreator && filePaths.length > 0 && (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="space-y-3"
                  >
                    <div className="flex items-center justify-between px-2">
                      <span className="text-sm font-bold text-zinc-900">
                        已选文件 ({filePaths.length})
                      </span>
                      <button
                        onClick={() => setFilePaths([])}
                        className="text-xs text-red-500 hover:underline"
                      >
                        清空全部
                      </button>
                    </div>
                    <div className="grid grid-cols-1 gap-2">
                      {filePaths.map((fp, idx) => (
                        <div
                          key={idx}
                          className="flex items-center justify-between p-3 bg-white border border-zinc-100 rounded-xl shadow-sm"
                        >
                          <div className="flex items-center gap-3 overflow-hidden">
                            <div className="w-8 h-8 bg-blue-50 rounded-lg flex items-center justify-center flex-shrink-0">
                              <FileText className="w-4 h-4 text-blue-600" />
                            </div>
                            <span
                              className="text-sm font-medium text-zinc-900 truncate"
                              title={fp}
                            >
                              {fileNameFromPath(fp)}
                            </span>
                          </div>
                          <button
                            onClick={() => removeFile(idx)}
                            className="p-1 text-zinc-400 hover:text-red-500 transition-colors flex-shrink-0"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </motion.div>
                )}

                {/* Error Message */}
                {error && (
                  <div className="p-4 bg-red-50 border border-red-100 rounded-2xl text-red-700 text-sm">
                    {error}
                  </div>
                )}

                {/* Process Button */}
                <button
                  disabled={(filePaths.length === 0 && !isPwdGen && !isQrGen && !isWebToPdf && !isCamera && !isInvoiceCreator && !isAppCreator && !isFormCreator) || isProcessing || (isCamera && capturedPhotos.length === 0) || (isInvoiceCreator && !hasInvoiceItems) || (isAppCreator && !hasAppName) || (isFormCreator && !hasFormFields)}
                  onClick={handleProcess}
                  className={`w-full py-4 rounded-2xl font-bold text-lg shadow-xl transition-all flex items-center justify-center gap-3 ${
                    ((filePaths.length > 0 || isPwdGen || isQrGen || isWebToPdf || (isCamera && capturedPhotos.length > 0) || (isInvoiceCreator && hasInvoiceItems) || (isAppCreator && hasAppName) || (isFormCreator && hasFormFields))) && !isProcessing
                      ? 'bg-zinc-900 text-white hover:bg-zinc-800 shadow-zinc-200'
                      : 'bg-zinc-100 text-zinc-400 cursor-not-allowed'
                  }`}
                >
                  {isProcessing ? (
                    <>
                      <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      正在处理...
                    </>
                  ) : (
                    <>
                      <span className="w-5 h-5 inline-flex items-center justify-center">&#9889;</span>
                      开始{tool.name}
                    </>
                  )}
                </button>
              </motion.div>
            ) : (
              <motion.div
                key="completed"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="space-y-4"
              >
                <div className="flex items-center gap-3 mb-2">
                  <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                  <span className="text-sm font-bold text-emerald-700">处理完成</span>
                </div>

                {/* 分割工具：主预览 + 文件轮播 */}
                {tool.id === 'split' && splitResult ? (
                  <>
                    <div className="rounded-2xl overflow-hidden border border-zinc-200 bg-zinc-800">
                      <PdfPreview filePath={resultPath} />
                    </div>

                    {/* 横向文件卡片轮播 */}
                    <div className="relative">
                      <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-thin scrollbar-thumb-zinc-300 scrollbar-track-transparent">
                        {splitResult.files.map((f, idx) => (
                          <button
                            key={idx}
                            onClick={() => selectSplitFile(idx)}
                            className={`flex-shrink-0 w-36 p-3 rounded-xl border-2 transition-all text-left ${
                              idx === selectedSplitFileIdx
                                ? 'border-indigo-500 bg-indigo-50 shadow-md'
                                : 'border-zinc-200 bg-white hover:border-zinc-300 hover:shadow-sm'
                            }`}
                          >
                            <div className="flex flex-col items-center gap-2">
                              <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                                idx === selectedSplitFileIdx ? 'bg-indigo-100' : 'bg-zinc-100'
                              }`}>
                                <FileText className={`w-5 h-5 ${
                                  idx === selectedSplitFileIdx ? 'text-indigo-600' : 'text-zinc-500'
                                }`} />
                              </div>
                              <span className={`text-xs font-bold truncate w-full text-center ${
                                idx === selectedSplitFileIdx ? 'text-indigo-700' : 'text-zinc-700'
                              }`}>
                                {f.name}
                              </span>
                              <span className="text-[10px] text-zinc-400">{f.pages} 页</span>
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  </>
                ) : isPwdGen ? (
                  <div className="bg-white rounded-2xl border border-zinc-200 p-8">
                    <div className="text-center space-y-4">
                      <Key className="w-12 h-12 text-purple-500 mx-auto" />
                      <h3 className="text-lg font-bold text-zinc-900">生成的密码</h3>
                      <div className="bg-zinc-50 rounded-xl p-4 border border-zinc-200">
                        <p className="text-2xl font-mono font-bold text-zinc-900 tracking-wider select-all break-all">
                          {pwdResult}
                        </p>
                      </div>
                      <button
                        onClick={() => {
                          navigator.clipboard.writeText(pwdResult);
                        }}
                        className="px-6 py-2.5 bg-purple-600 text-white rounded-xl font-bold text-sm hover:bg-purple-700 transition-colors shadow-md"
                      >
                        复制密码
                      </button>
                    </div>
                  </div>
                ) : isQrGen ? (
                  <div className="bg-white rounded-2xl border border-zinc-200 p-8">
                    <div className="text-center space-y-4">
                      <QrCode className="w-16 h-16 text-purple-500 mx-auto" />
                      <h3 className="text-lg font-bold text-zinc-900">二维码已生成</h3>
                      <div className="bg-zinc-50 rounded-xl p-4 border border-zinc-200">
                        <p className="text-sm text-zinc-400 mb-2">编码内容</p>
                        <p className="text-base font-medium text-zinc-900 select-all break-all">
                          {(settings.qrText as string) || 'https://example.com'}
                        </p>
                      </div>
                      <p className="text-xs text-zinc-400">
                        点击下方「打开文件」查看生成的二维码图片
                      </p>
                    </div>
                  </div>
                ) : tool.id === 'pdf-to-img' ? (
                  <div className="bg-white rounded-2xl border border-zinc-200 p-8">
                    <div className="text-center space-y-4">
                      <FileImage className="w-12 h-12 text-amber-500 mx-auto" />
                      <h3 className="text-lg font-bold text-zinc-900">图片导出完成</h3>
                      <div className="bg-amber-50 rounded-xl p-4 border border-amber-100">
                        <p className="text-3xl font-bold text-amber-700">{imageCount}</p>
                        <p className="text-sm text-amber-600 mt-1">张图片已生成</p>
                      </div>
                      <p className="text-xs text-zinc-400">
                        点击下方「打开所在文件夹」查看所有导出的图片
                      </p>
                    </div>
                  </div>
                ) : (
                  <div
                    className="rounded-2xl overflow-hidden border border-zinc-200 bg-zinc-800"
                    style={{ height: '78vh' }}
                  >
                    <PdfPreview filePath={resultPath} />
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Right: Sidebar */}
        <div className="space-y-6 lg:flex lg:flex-col lg:justify-end">
          {/* 文字替换设置面板 — 第一个子元素 */}
          {tool.id === 'replace-text' && filePaths.length > 0 && !isCompleted && (
            <SettingsPanel icon={Replace} color="blue" title="文字替换设置">
              <div className="space-y-3">
                <div className="space-y-1">
                  <span className="text-xs text-zinc-500">查找内容</span>
                  <input
                    type="text"
                    placeholder="输入要查找的文字..."
                    className="w-full text-sm bg-zinc-50 border border-zinc-100 rounded-xl py-2 px-3 focus:ring-2 focus:ring-blue-500"
                    onChange={(e) => updateSetting('searchText', e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <span className="text-xs text-zinc-500">替换为</span>
                  <input
                    type="text"
                    placeholder="输入替换后的文字..."
                    className="w-full text-sm bg-zinc-50 border border-zinc-100 rounded-xl py-2 px-3 focus:ring-2 focus:ring-blue-500"
                    onChange={(e) => updateSetting('replaceText', e.target.value)}
                  />
                </div>
              </div>
              <p className="text-[10px] text-zinc-400 italic mt-3">
                替换后文字保持原有字体、字号和样式不变
              </p>
            </SettingsPanel>
          )}

          {/* 处理按钮 — 第二个子元素 */}
          {tool.id === 'replace-text' && filePaths.length > 0 && !isCompleted && (
            <button
              disabled={isProcessing}
              onClick={handleProcess}
              className={`w-full py-4 rounded-2xl font-bold text-lg shadow-xl transition-all flex items-center justify-center gap-3 ${
                !isProcessing
                  ? 'bg-zinc-900 text-white hover:bg-zinc-800 shadow-zinc-200'
                  : 'bg-zinc-100 text-zinc-400 cursor-not-allowed'
              }`}
            >
              {isProcessing ? (
                <>
                  <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  正在处理...
                </>
              ) : (
                <>
                  <Replace className="w-5 h-5" />
                  开始替换文字
                </>
              )}
            </button>
          )}

          {/* 隐私说明 */}
          <div className="bg-zinc-900 rounded-3xl p-6 text-white overflow-hidden relative">
            <div className="absolute -right-4 -bottom-4 w-24 h-24 bg-white/5 rounded-full blur-2xl" />
            <h4 className="font-bold text-sm mb-4 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              隐私优先
            </h4>
            <p className="text-xs text-zinc-400 leading-relaxed mb-4">
              所有 PDF 处理均在本地完成，无需联网，文件不会离开您的电脑。
            </p>
            <div className="flex items-center gap-2 text-[10px] font-bold text-zinc-500 uppercase tracking-widest">
              <div className="w-2 h-2 rounded-full bg-emerald-500" />
              纯本地离线处理
            </div>
          </div>

          {isCompleted ? (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-white rounded-3xl p-5 border border-emerald-100 shadow-lg shadow-emerald-100/30 space-y-3"
            >
              <div className="flex items-center gap-2 pb-2 border-b border-emerald-50">
                <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                <span className="text-sm font-bold text-emerald-800">处理完成</span>
              </div>
              {!isPwdGen && (
                <button
                  onClick={handleOpenFile}
                  className="w-full py-3 bg-emerald-600 text-white rounded-2xl font-bold flex items-center justify-center gap-3 shadow-md hover:bg-emerald-700 transition-all"
                >
                  <Download className="w-5 h-5" />
                  打开文件
                </button>
              )}
              {!isPwdGen && (
                <button
                  onClick={handleSaveAs}
                  className="w-full py-3 bg-emerald-500 text-white rounded-2xl font-bold flex items-center justify-center gap-3 shadow-md hover:bg-emerald-600 transition-all"
                >
                  <Save className="w-5 h-5" />
                  另存为
                </button>
              )}
              {!isPwdGen && (
                <button
                  onClick={handleOpenFolder}
                  className="w-full py-3 bg-white text-emerald-700 rounded-2xl font-bold flex items-center justify-center gap-3 border-2 border-emerald-200 hover:bg-emerald-50 transition-all"
                >
                  <FolderOpen className="w-5 h-5" />
                  {splitResult ? '打开输出文件夹' : '打开所在文件夹'}
                </button>
              )}
              <button
                onClick={handleReset}
                className="w-full py-3 bg-white text-zinc-500 rounded-2xl font-bold border-2 border-zinc-200 hover:bg-zinc-50 transition-all"
              >
                再来一次
              </button>
            </motion.div>
          ) : (
            <div className="glass-card rounded-3xl p-6 space-y-6">
              <h4 className="font-bold text-zinc-900 flex items-center gap-2">
                <Settings2 className="w-4 h-4 text-zinc-400" />
                常见问题
              </h4>
              <div className="space-y-4">
                {[
                  { q: '数据安全吗？', a: '采用纯本地处理技术，文件不会离开您的电脑。基于 Rust + Tauri 构建，完全离线运行。' },
                  { q: '有限制吗？', a: '100% 免费开源，无文件大小限制（受系统内存限制），支持批量处理。' },
                  { q: '支持哪些格式？', a: '深度优化了 PDF 及其相关文档格式的互转与处理。' },
                ].map((item, idx) => (
                  <div key={idx} className="space-y-1">
                    <p className="text-sm font-bold text-zinc-800">{item.q}</p>
                    <p className="text-xs text-zinc-500 leading-relaxed">{item.a}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
};

// ─── Settings Panel Component ───

function SettingsPanel({
  icon: Icon,
  color,
  title,
  children,
}: {
  icon: React.ElementType;
  color: string;
  title: string;
  children: React.ReactNode;
}) {
  const colorMap: Record<string, string> = {
    blue: 'text-blue-500',
    indigo: 'text-indigo-500',
    emerald: 'text-emerald-500',
    rose: 'text-rose-500',
    red: 'text-red-500',
    orange: 'text-orange-500',
  };
  return (
    <div className="bg-white border border-zinc-100 rounded-2xl p-6 shadow-sm">
      <h4 className="font-bold text-zinc-900 mb-4 flex items-center gap-2 text-sm">
        <Icon className={`w-4 h-4 ${colorMap[color] || 'text-zinc-500'}`} />
        {title}
      </h4>
      {children}
    </div>
  );
}

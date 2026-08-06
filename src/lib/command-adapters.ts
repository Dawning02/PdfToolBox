import type { ToolOutputMode, ToolRunResponse } from '../types.ts';
import { mapCommandError } from './errors.ts';
import {
  isToolRunResponse,
  wrapSinglePathResult,
  wrapSplitResult,
  wrapTextResult,
} from './result-utils.ts';

type ToolSettings = Record<string, unknown>;

export type InvokeCommand = (command: string, args: Record<string, unknown>) => Promise<unknown>;

export interface ToolCommandRequest {
  command: string;
  args: Record<string, unknown>;
  returnMode: 'single-path' | 'split-result' | 'text';
  outputMode: ToolOutputMode;
}

export interface RunToolCommandOptions {
  toolId: string;
  files: string[];
  settings: ToolSettings;
  invokeCommand: InvokeCommand;
}

export function buildToolCommand(toolId: string, files: string[], settings: ToolSettings): ToolCommandRequest {
  switch (toolId) {
    case 'merge':
      requireFileCount(toolId, files, 2);
      return {
        command: 'merge_pdfs',
        args: { files },
        returnMode: 'single-path',
        outputMode: 'single-file',
      };
    case 'split': {
      requireFileCount(toolId, files, 1, 1);
      const splitMode = stringSetting(settings, 'splitMode', 'pages');
      if (splitMode === 'ranges') {
        return {
          command: 'split_pdf_by_ranges',
          args: { file: files[0], ranges: stringSetting(settings, 'ranges', '1') },
          returnMode: 'split-result',
          outputMode: 'multi-file',
        };
      }
      return {
        command: 'split_pdf_by_pages',
        args: { file: files[0], pagesPerGroup: numberSetting(settings, 'pagesPerGroup', 2) },
        returnMode: 'split-result',
        outputMode: 'multi-file',
      };
    }
    case 'compress':
      requireFileCount(toolId, files, 1, 1);
      return {
        command: 'compress_pdf',
        args: { file: files[0], level: numberSetting(settings, 'level', 2) },
        returnMode: 'single-path',
        outputMode: 'single-file',
      };
    case 'rotate': {
      requireFileCount(toolId, files, 1, 1);
      const rotateMode = stringSetting(settings, 'rotateMode', 'unified');
      if (rotateMode === 'perpage') {
        const rotations = arraySetting(settings, 'rotations');
        if (rotations.length === 0) {
          throw new Error('请至少设置一个页面的旋转角度');
        }
        return {
          command: 'rotate_pages_per_page',
          args: { file: files[0], rotations },
          returnMode: 'single-path',
          outputMode: 'single-file',
        };
      }
      return {
        command: 'rotate_pages',
        args: {
          file: files[0],
          pages: stringSetting(settings, 'pages', 'all'),
          angle: numberSetting(settings, 'angle', numberSetting(settings, 'docRotationAngle', 90)),
        },
        returnMode: 'single-path',
        outputMode: 'single-file',
      };
    }
    case 'delete':
      requireFileCount(toolId, files, 1, 1);
      return {
        command: 'delete_pages',
        args: { file: files[0], pages: stringSetting(settings, 'pages', '1') },
        returnMode: 'single-path',
        outputMode: 'single-file',
      };
    case 'extract-pages':
      requireFileCount(toolId, files, 1, 1);
      return {
        command: 'extract_pages',
        args: { file: files[0], pages: stringSetting(settings, 'pages', '1') },
        returnMode: 'single-path',
        outputMode: 'single-file',
      };
    case 'pdf-to-text':
      requireFileCount(toolId, files, 1, 1);
      return {
        command: 'pdf_to_text',
        args: { file: files[0] },
        returnMode: 'single-path',
        outputMode: 'single-file',
      };
    case 'img-to-pdf':
      requireFileCount(toolId, files, 1);
      return {
        command: 'images_to_pdf',
        args: { files },
        returnMode: 'single-path',
        outputMode: 'single-file',
      };
    case 'watermark':
      requireFileCount(toolId, files, 1, 1);
      return {
        command: 'add_watermark',
        args: {
          file: files[0],
          text: stringSetting(settings, 'watermarkText', 'WATERMARK'),
          opacity: numberSetting(settings, 'opacity', 0.3),
          angle: numberSetting(settings, 'angle', 45),
        },
        returnMode: 'single-path',
        outputMode: 'single-file',
      };
    case 'page-num':
      requireFileCount(toolId, files, 1, 1);
      return {
        command: 'add_page_numbers',
        args: {
          file: files[0],
          position: stringSetting(settings, 'position', 'bottom-center'),
          startNum: numberSetting(settings, 'startNum', 1),
        },
        returnMode: 'single-path',
        outputMode: 'single-file',
      };
    default:
      throw new Error('该工具尚未集成后端处理命令');
  }
}

export async function runToolCommand(options: RunToolCommandOptions): Promise<ToolRunResponse> {
  try {
    const request = buildToolCommand(options.toolId, options.files, options.settings);
    const raw = await options.invokeCommand(request.command, request.args);

    if (isToolRunResponse(raw)) {
      return raw;
    }

    if (request.returnMode === 'split-result') {
      return wrapSplitResult(options.toolId, raw as Parameters<typeof wrapSplitResult>[1]);
    }

    if (request.returnMode === 'text') {
      return wrapTextResult(options.toolId, raw);
    }

    return wrapSinglePathResult(options.toolId, raw, request.outputMode);
  } catch (error) {
    return mapCommandError(options.toolId, error);
  }
}

function requireFileCount(toolId: string, files: string[], min: number, max?: number): void {
  if (files.length < min || (typeof max === 'number' && files.length > max)) {
    const fileWord = min === max ? `${min} 个文件` : `至少 ${min} 个文件`;
    throw new Error(`${toolId} 需要选择${fileWord}`);
  }
}

function stringSetting(settings: ToolSettings, key: string, fallback: string): string {
  const value = settings[key];
  if (typeof value === 'string' && value.trim()) return value;
  return fallback;
}

function numberSetting(settings: ToolSettings, key: string, fallback: number): number {
  const value = settings[key];
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim()) {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

function arraySetting(settings: ToolSettings, key: string): unknown[] {
  const value = settings[key];
  return Array.isArray(value) ? value : [];
}

import type {
  ToolOutputFile,
  ToolOutputMode,
  ToolRunFailure,
  ToolRunResponse,
  ToolRunSuccess,
} from '../types.ts';

interface LegacySplitResult {
  files?: Array<{
    path?: string;
    name?: string;
    pages?: number;
    sizeBytes?: number;
    size_bytes?: number;
    mimeType?: string;
    mime_type?: string;
  }>;
  outputDir?: string;
  output_dir?: string;
}

export function createFailure(
  toolId: string,
  code: ToolRunFailure['code'],
  message: string,
  recoverable: boolean,
  actionLabel?: string,
): ToolRunFailure {
  return {
    ok: false,
    toolId,
    code,
    message,
    recoverable,
    actionLabel,
  };
}

export function wrapSinglePathResult(
  toolId: string,
  outputPath: unknown,
  outputMode: ToolOutputMode = 'single-file',
): ToolRunResponse {
  if (typeof outputPath !== 'string' || outputPath.trim() === '') {
    return createFailure(
      toolId,
      'OUTPUT_NOT_FOUND',
      '处理完成但未找到输出文件，请重新处理或另存为其他位置。',
      true,
      '重新处理',
    );
  }

  return {
    ok: true,
    toolId,
    outputMode,
    outputPath,
    message: '处理完成',
  };
}

export function wrapSplitResult(toolId: string, splitResult: LegacySplitResult): ToolRunResponse {
  const files = normalizeOutputFiles(splitResult.files ?? []);
  const outputDir = splitResult.outputDir ?? splitResult.output_dir;

  if (files.length === 0 || !outputDir) {
    return createFailure(
      toolId,
      'OUTPUT_NOT_FOUND',
      '处理完成但未找到输出文件，请重新处理或另存为其他位置。',
      true,
      '重新处理',
    );
  }

  return {
    ok: true,
    toolId,
    outputMode: 'multi-file',
    outputDir,
    files,
    message: '处理完成',
  };
}

export function wrapTextResult(toolId: string, text: unknown): ToolRunResponse {
  return {
    ok: true,
    toolId,
    outputMode: 'text',
    text: typeof text === 'string' ? text : String(text ?? ''),
    message: '处理完成',
  };
}

export function isToolRunResponse(value: unknown): value is ToolRunResponse {
  if (!value || typeof value !== 'object') return false;
  const maybe = value as Partial<ToolRunResponse>;
  return typeof maybe.ok === 'boolean' && typeof maybe.toolId === 'string' && typeof maybe.message === 'string';
}

export function getPrimaryOutputPath(response: ToolRunResponse | undefined): string | undefined {
  if (!response?.ok) return undefined;
  return response.outputPath ?? response.files?.[0]?.path;
}

export function getPrimaryOutputDir(response: ToolRunResponse | undefined): string | undefined {
  if (!response?.ok) return undefined;
  return response.outputDir ?? response.outputPath;
}

function normalizeOutputFiles(files: LegacySplitResult['files']): ToolOutputFile[] {
  return (files ?? [])
    .filter((file): file is NonNullable<LegacySplitResult['files']>[number] => typeof file.path === 'string')
    .map((file) => ({
      path: file.path as string,
      name: file.name || fileNameFromPath(file.path as string),
      pages: file.pages,
      sizeBytes: file.sizeBytes ?? file.size_bytes,
      mimeType: file.mimeType ?? file.mime_type,
    }));
}

function fileNameFromPath(path: string): string {
  const parts = path.replace(/\\/g, '/').split('/');
  return parts[parts.length - 1] || path;
}

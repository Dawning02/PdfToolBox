import type { ToolRunResponse, ToolRunState } from '../../types.ts';
import { getPrimaryOutputPath } from '../../lib/result-utils.ts';

export type StatusTone = 'empty' | 'info' | 'success' | 'warning' | 'error' | 'processing';

export interface ProcessPanelViewModelInput {
  state: ToolRunState;
  canRun: boolean;
  primaryLabel: string;
  errorMessage?: string;
  recoverable?: boolean;
}

export interface ProcessPanelViewModel {
  primaryLabel: string;
  primaryDisabled: boolean;
  statusTone?: StatusTone;
  statusTitle?: string;
  statusMessage?: string;
  showRetry: boolean;
  showReset: boolean;
}

export type ResultActionKind = 'open-file' | 'open-folder' | 'save-as' | 'copy-text' | 'reset';

export interface ResultActionViewModel {
  kind: ResultActionKind;
  label: string;
  target?: string;
}

export interface ResultPanelViewModel {
  kind: 'none' | 'single-file' | 'multi-file' | 'folder' | 'text' | 'image' | 'generated-secret' | 'comparison';
  title: string;
  message?: string;
  primaryPath?: string;
  outputDir?: string;
  text?: string;
  files: Array<{ path: string; name: string; pages?: number; sizeBytes?: number }>;
  actions: ResultActionViewModel[];
}

export function getProcessPanelViewModel(input: ProcessPanelViewModelInput): ProcessPanelViewModel {
  if (input.state === 'processing') {
    return {
      primaryLabel: '正在处理...',
      primaryDisabled: true,
      statusTone: 'processing',
      statusTitle: '正在处理',
      statusMessage: '请稍等，处理完成后会在右侧显示结果。',
      showRetry: false,
      showReset: false,
    };
  }

  if (input.state === 'error') {
    return {
      primaryLabel: input.primaryLabel,
      primaryDisabled: !input.canRun,
      statusTone: 'error',
      statusTitle: '处理失败',
      statusMessage: input.errorMessage || '处理失败，请检查文件后重试。',
      showRetry: Boolean(input.recoverable),
      showReset: true,
    };
  }

  return {
    primaryLabel: input.primaryLabel,
    primaryDisabled: !input.canRun,
    statusTone: input.canRun ? 'info' : 'empty',
    statusTitle: input.canRun ? '准备就绪' : '等待输入',
    statusMessage: input.canRun ? '确认设置后即可开始处理。' : '请选择文件并完成必要设置。',
    showRetry: false,
    showReset: false,
  };
}

export function getResultPanelViewModel(result?: ToolRunResponse): ResultPanelViewModel {
  if (!result || !result.ok) {
    return {
      kind: 'none',
      title: '等待结果',
      files: [],
      actions: [],
    };
  }

  const primaryPath = getPrimaryOutputPath(result);
  const files = result.files || [];
  const actions: ResultActionViewModel[] = [];

  if (result.outputMode === 'text') {
    if (result.text) actions.push({ kind: 'copy-text', label: '复制文本' });
    actions.push({ kind: 'reset', label: '再来一次' });
    return {
      kind: 'text',
      title: result.message || '处理完成',
      message: result.message,
      text: result.text,
      files,
      actions,
    };
  }

  if (primaryPath) {
    actions.push({ kind: 'open-file', label: '打开文件', target: primaryPath });
    actions.push({ kind: 'save-as', label: '另存为', target: primaryPath });
  }

  if (result.outputDir || primaryPath) {
    actions.push({ kind: 'open-folder', label: result.outputMode === 'multi-file' ? '打开输出文件夹' : '打开所在文件夹', target: result.outputDir || primaryPath });
  }

  actions.push({ kind: 'reset', label: '再来一次' });

  return {
    kind: result.outputMode,
    title: result.message || '处理完成',
    message: result.message,
    primaryPath,
    outputDir: result.outputDir,
    files,
    actions,
  };
}

export interface Tool {
  id: string;
  name: string;
  description: string;
  category: string;
  icon: string; // Lucide icon name
  status?: 'active' | 'pending' | 'paused';
}

export interface Category {
  key: string;
  title: string;
}

export interface ToolboxConfig {
  categories: Category[];
  tools: Tool[];
}

export type ToolOutputMode =
  | 'single-file'
  | 'multi-file'
  | 'folder'
  | 'text'
  | 'image'
  | 'generated-secret'
  | 'comparison';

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

export interface ToolOutputFile {
  path: string;
  name: string;
  pages?: number;
  sizeBytes?: number;
  mimeType?: string;
}

export interface ToolRunSuccess {
  ok: true;
  toolId: string;
  outputMode: ToolOutputMode;
  message: string;
  outputPath?: string;
  outputDir?: string;
  files?: ToolOutputFile[];
  text?: string;
  metadata?: Record<string, unknown>;
}

export interface ToolRunFailure {
  ok: false;
  toolId: string;
  code: ToolErrorCode;
  message: string;
  recoverable: boolean;
  actionLabel?: string;
  details?: Record<string, unknown>;
}

export type ToolRunResponse = ToolRunSuccess | ToolRunFailure;

export type ToolRunState =
  | 'idle'
  | 'selecting'
  | 'validating'
  | 'ready'
  | 'processing'
  | 'success'
  | 'error';

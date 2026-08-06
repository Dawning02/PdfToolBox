import type { ToolRunFailure } from '../types.ts';
import { createFailure } from './result-utils.ts';

export function mapCommandError(toolId: string, error: unknown): ToolRunFailure {
  const rawMessage = extractErrorMessage(error);
  const code = inferErrorCode(rawMessage);

  switch (code) {
    case 'FILE_READ_ERROR':
      return createFailure(toolId, code, '无法读取该文件，请确认文件存在且未被其他程序占用。', true, '重新选择文件');
    case 'FILE_WRITE_ERROR':
      return createFailure(toolId, code, '无法写入输出文件，请检查磁盘空间或目录权限。', true, '重新处理');
    case 'PDF_PARSE_ERROR':
      return createFailure(toolId, code, '无法解析该 PDF 文件，文件可能已损坏或格式不受支持。', true, '重新选择文件');
    case 'PDF_PASSWORD_ERROR':
      return createFailure(toolId, code, '密码错误，或该 PDF 的加密方式暂不支持。', true, '重新输入密码');
    case 'DEPENDENCY_MISSING':
      return createFailure(toolId, code, '当前功能需要额外系统依赖，当前版本暂未启用。', false);
    case 'UNSUPPORTED_FEATURE':
      return createFailure(toolId, code, '该功能仍在规划中，当前版本专注本地稳定工具。', false);
    case 'PERMISSION_DENIED':
      return createFailure(toolId, code, '当前操作缺少系统权限，请检查文件或目录访问权限。', true, '重新选择文件');
    case 'COMMAND_NOT_FOUND':
      return createFailure(toolId, code, '该工具暂不可用，请更新到完整版本后重试。', false);
    default:
      return createFailure(toolId, 'PROCESSING_ERROR', '处理失败，请检查文件后重试。', true, '重试');
  }
}

function extractErrorMessage(error: unknown): string {
  if (typeof error === 'string') return error;
  if (error instanceof Error) return error.message;
  if (error && typeof error === 'object' && 'message' in error) {
    return String((error as { message?: unknown }).message ?? '');
  }
  return String(error ?? '');
}

function inferErrorCode(message: string): ToolRunFailure['code'] {
  if (/文件不存在|无法读取|not found|no such file/i.test(message)) return 'FILE_READ_ERROR';
  if (/无法写入|无法保存|磁盘|write/i.test(message)) return 'FILE_WRITE_ERROR';
  if (/解析失败|损坏|parse/i.test(message)) return 'PDF_PARSE_ERROR';
  if (/密码错误|加密|password/i.test(message)) return 'PDF_PASSWORD_ERROR';
  if (/缺少依赖|libheif|tesseract|libreoffice/i.test(message)) return 'DEPENDENCY_MISSING';
  if (/未注册|command not found/i.test(message)) return 'COMMAND_NOT_FOUND';
  if (/不支持|尚未|规划中|暂未启用/i.test(message)) return 'UNSUPPORTED_FEATURE';
  if (/权限|permission denied/i.test(message)) return 'PERMISSION_DENIED';
  return 'PROCESSING_ERROR';
}

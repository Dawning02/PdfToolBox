import React from 'react';
import { CheckCircle2, FileText } from 'lucide-react';

import type { ToolRunResponse } from '../../types.ts';
import { ResultActions } from '../../components/feedback/ResultActions.tsx';
import { getResultPanelViewModel } from './process-result-view-model.ts';

interface ResultPanelProps {
  result?: ToolRunResponse;
  onOpenFile?: (path: string) => void;
  onOpenFolder?: (path: string) => void;
  onSaveAs?: (path: string) => void;
  onCopyText?: (text: string) => void;
  onReset?: () => void;
}

export const ResultPanel: React.FC<ResultPanelProps> = ({
  result,
  onOpenFile,
  onOpenFolder,
  onSaveAs,
  onCopyText,
  onReset,
}) => {
  const viewModel = getResultPanelViewModel(result);
  if (viewModel.kind === 'none') return null;

  return (
    <div className="rounded-3xl border border-emerald-100 bg-white p-5 shadow-lg shadow-emerald-100/30">
      <div className="mb-3 flex items-center gap-2 border-b border-emerald-50 pb-3">
        <CheckCircle2 className="h-4 w-4 text-emerald-500" />
        <span className="text-sm font-bold text-emerald-800">{viewModel.title}</span>
      </div>

      {viewModel.kind === 'multi-file' && viewModel.files.length > 0 && (
        <div className="mb-3 space-y-2">
          {viewModel.files.slice(0, 4).map((file) => (
            <div key={file.path} className="flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2">
              <FileText className="h-4 w-4 flex-shrink-0 text-emerald-600" />
              <span className="min-w-0 flex-1 truncate text-xs font-medium text-emerald-900" title={file.name}>
                {file.name}
              </span>
              {typeof file.pages === 'number' && (
                <span className="text-[10px] text-emerald-700">{file.pages} 页</span>
              )}
            </div>
          ))}
          {viewModel.files.length > 4 && (
            <p className="text-xs text-emerald-700">还有 {viewModel.files.length - 4} 个文件可在输出文件夹查看</p>
          )}
        </div>
      )}

      {viewModel.kind === 'text' && viewModel.text && (
        <div className="mb-3 max-h-36 overflow-auto rounded-xl border border-zinc-100 bg-zinc-50 p-3">
          <p className="whitespace-pre-wrap break-words text-xs leading-relaxed text-zinc-700">
            {viewModel.text}
          </p>
        </div>
      )}

      <ResultActions
        actions={viewModel.actions}
        onOpenFile={onOpenFile}
        onOpenFolder={onOpenFolder}
        onSaveAs={onSaveAs}
        onCopyText={() => {
          if (viewModel.text) onCopyText?.(viewModel.text);
        }}
        onReset={onReset}
      />
    </div>
  );
};

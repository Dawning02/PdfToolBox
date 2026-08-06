import React from 'react';
import { ClipboardCopy, Download, FolderOpen, RotateCcw, Save } from 'lucide-react';

import type { ResultActionViewModel } from '../../features/tool-workspace/process-result-view-model.ts';

interface ResultActionsProps {
  actions: ResultActionViewModel[];
  onOpenFile?: (path: string) => void;
  onOpenFolder?: (path: string) => void;
  onSaveAs?: (path: string) => void;
  onCopyText?: () => void;
  onReset?: () => void;
}

const iconMap: Record<ResultActionViewModel['kind'], React.ElementType> = {
  'open-file': Download,
  'open-folder': FolderOpen,
  'save-as': Save,
  'copy-text': ClipboardCopy,
  reset: RotateCcw,
};

export const ResultActions: React.FC<ResultActionsProps> = ({
  actions,
  onOpenFile,
  onOpenFolder,
  onSaveAs,
  onCopyText,
  onReset,
}) => {
  if (actions.length === 0) return null;

  const runAction = (action: ResultActionViewModel) => {
    if (action.kind === 'open-file' && action.target) onOpenFile?.(action.target);
    if (action.kind === 'open-folder' && action.target) onOpenFolder?.(action.target);
    if (action.kind === 'save-as' && action.target) onSaveAs?.(action.target);
    if (action.kind === 'copy-text') onCopyText?.();
    if (action.kind === 'reset') onReset?.();
  };

  return (
    <div className="space-y-2">
      {actions.map((action) => {
        const Icon = iconMap[action.kind];
        const isReset = action.kind === 'reset';
        const isPrimary = action.kind === 'open-file' || action.kind === 'copy-text';
        return (
          <button
            key={`${action.kind}-${action.target || action.label}`}
            type="button"
            onClick={() => runAction(action)}
            className={`flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm font-bold transition-colors ${
              isPrimary
                ? 'bg-emerald-600 text-white shadow-md hover:bg-emerald-700'
                : isReset
                  ? 'border-2 border-zinc-200 bg-white text-zinc-500 hover:bg-zinc-50'
                  : 'border-2 border-emerald-200 bg-white text-emerald-700 hover:bg-emerald-50'
            }`}
          >
            <Icon className="h-4 w-4" />
            {action.label}
          </button>
        );
      })}
    </div>
  );
};

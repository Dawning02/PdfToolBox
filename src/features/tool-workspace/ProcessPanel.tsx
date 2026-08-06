import React from 'react';
import { Zap } from 'lucide-react';

import type { ToolRunState } from '../../types.ts';
import { StatusMessage } from '../../components/feedback/StatusMessage.tsx';
import { getProcessPanelViewModel } from './process-result-view-model.ts';

interface ProcessPanelProps {
  state: ToolRunState;
  canRun: boolean;
  primaryLabel: string;
  errorMessage?: string;
  recoverable?: boolean;
  onRun: () => void;
  onRetry?: () => void;
  onReset?: () => void;
}

export const ProcessPanel: React.FC<ProcessPanelProps> = ({
  state,
  canRun,
  primaryLabel,
  errorMessage,
  recoverable,
  onRun,
  onRetry,
  onReset,
}) => {
  const viewModel = getProcessPanelViewModel({
    state,
    canRun,
    primaryLabel,
    errorMessage,
    recoverable,
  });

  return (
    <div className="space-y-3">
      {viewModel.statusTone && viewModel.statusTitle && (
        <StatusMessage
          tone={viewModel.statusTone}
          title={viewModel.statusTitle}
          message={viewModel.statusMessage}
        />
      )}

      <button
        type="button"
        disabled={viewModel.primaryDisabled}
        onClick={onRun}
        className={`flex w-full items-center justify-center gap-3 rounded-2xl py-4 text-base font-bold shadow-xl transition-all ${
          !viewModel.primaryDisabled
            ? 'bg-zinc-900 text-white shadow-zinc-200 hover:bg-zinc-800'
            : 'cursor-not-allowed bg-zinc-100 text-zinc-400'
        }`}
      >
        {state === 'processing' ? (
          <div className="h-5 w-5 rounded-full border-2 border-white/30 border-t-white animate-spin" />
        ) : (
          <Zap className="h-5 w-5" />
        )}
        {viewModel.primaryLabel}
      </button>

      {viewModel.showRetry && onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="w-full rounded-2xl border-2 border-red-100 bg-white py-3 text-sm font-bold text-red-600 transition-colors hover:bg-red-50"
        >
          重试
        </button>
      )}

      {viewModel.showReset && onReset && (
        <button
          type="button"
          onClick={onReset}
          className="w-full rounded-2xl border-2 border-zinc-200 bg-white py-3 text-sm font-bold text-zinc-500 transition-colors hover:bg-zinc-50"
        >
          重置
        </button>
      )}
    </div>
  );
};

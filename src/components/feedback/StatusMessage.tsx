import React from 'react';
import { AlertCircle, CheckCircle2, Clock3, Info, Loader2 } from 'lucide-react';

import type { StatusTone } from '../../features/tool-workspace/process-result-view-model.ts';

interface StatusMessageProps {
  tone: StatusTone;
  title: string;
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
}

const toneClassMap: Record<StatusTone, { wrap: string; icon: string; Icon: React.ElementType }> = {
  empty: {
    wrap: 'bg-zinc-50 border-zinc-100 text-zinc-600',
    icon: 'text-zinc-400',
    Icon: Info,
  },
  info: {
    wrap: 'bg-blue-50 border-blue-100 text-blue-800',
    icon: 'text-blue-500',
    Icon: Info,
  },
  success: {
    wrap: 'bg-emerald-50 border-emerald-100 text-emerald-800',
    icon: 'text-emerald-500',
    Icon: CheckCircle2,
  },
  warning: {
    wrap: 'bg-amber-50 border-amber-100 text-amber-800',
    icon: 'text-amber-500',
    Icon: AlertCircle,
  },
  error: {
    wrap: 'bg-red-50 border-red-100 text-red-800',
    icon: 'text-red-500',
    Icon: AlertCircle,
  },
  processing: {
    wrap: 'bg-blue-50 border-blue-100 text-blue-800',
    icon: 'text-blue-500',
    Icon: Loader2,
  },
};

export const StatusMessage: React.FC<StatusMessageProps> = ({
  tone,
  title,
  message,
  actionLabel,
  onAction,
}) => {
  const toneConfig = toneClassMap[tone];
  const Icon = tone === 'processing' ? Loader2 : tone === 'empty' ? Clock3 : toneConfig.Icon;

  return (
    <div className={`rounded-2xl border p-4 ${toneConfig.wrap}`}>
      <div className="flex items-start gap-3">
        <Icon className={`mt-0.5 h-4 w-4 flex-shrink-0 ${toneConfig.icon} ${tone === 'processing' ? 'animate-spin' : ''}`} />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold">{title}</p>
          {message && <p className="mt-1 text-xs leading-relaxed opacity-80">{message}</p>}
          {actionLabel && onAction && (
            <button
              type="button"
              onClick={onAction}
              className="mt-3 text-xs font-bold underline underline-offset-4"
            >
              {actionLabel}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

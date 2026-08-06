import { useReducer } from 'react';

import type { ToolRunResponse, ToolRunState } from '../../types.ts';

export interface ToolRunModel {
  toolId: string;
  files: string[];
  status: ToolRunState;
  isProcessing: boolean;
  canRun: boolean;
  canRetry: boolean;
  startedAt?: number;
  finishedAt?: number;
  response?: ToolRunResponse;
}

export type ToolRunEvent =
  | { type: 'filesSelected'; files: string[]; canRun: boolean }
  | { type: 'filesCleared' }
  | { type: 'settingsChanged'; canRun: boolean }
  | { type: 'runStarted'; now: number }
  | { type: 'runSucceeded'; response: Extract<ToolRunResponse, { ok: true }>; now: number }
  | { type: 'runFailed'; response: Extract<ToolRunResponse, { ok: false }>; now: number }
  | { type: 'runRetried' }
  | { type: 'runReset' }
  | { type: 'toolChanged'; toolId: string };

export function createInitialToolRunModel(toolId: string): ToolRunModel {
  return {
    toolId,
    files: [],
    status: 'idle',
    isProcessing: false,
    canRun: false,
    canRetry: false,
  };
}

export function toolRunReducer(state: ToolRunModel, event: ToolRunEvent): ToolRunModel {
  switch (event.type) {
    case 'filesSelected':
      return {
        ...state,
        files: event.files,
        status: event.canRun ? 'ready' : event.files.length > 0 ? 'selecting' : 'idle',
        canRun: event.canRun,
        canRetry: false,
        response: undefined,
      };
    case 'filesCleared':
      return {
        ...state,
        files: [],
        status: 'idle',
        canRun: false,
        canRetry: false,
        response: undefined,
      };
    case 'settingsChanged':
      return {
        ...state,
        status: event.canRun ? 'ready' : state.files.length > 0 ? 'selecting' : 'idle',
        canRun: event.canRun,
        canRetry: false,
        response: undefined,
      };
    case 'runStarted':
      return {
        ...state,
        status: 'processing',
        isProcessing: true,
        canRetry: false,
        startedAt: event.now,
        finishedAt: undefined,
        response: undefined,
      };
    case 'runSucceeded':
      return {
        ...state,
        status: 'success',
        isProcessing: false,
        canRun: true,
        canRetry: false,
        finishedAt: event.now,
        response: event.response,
      };
    case 'runFailed':
      return {
        ...state,
        status: 'error',
        isProcessing: false,
        canRun: true,
        canRetry: event.response.recoverable,
        finishedAt: event.now,
        response: event.response,
      };
    case 'runRetried':
      return {
        ...state,
        status: state.canRun ? 'ready' : state.files.length > 0 ? 'selecting' : 'idle',
        isProcessing: false,
        canRetry: false,
        response: undefined,
      };
    case 'runReset':
      return {
        ...state,
        status: state.files.length > 0 && state.canRun ? 'ready' : 'idle',
        isProcessing: false,
        canRetry: false,
        response: undefined,
      };
    case 'toolChanged':
      return createInitialToolRunModel(event.toolId);
    default:
      return state;
  }
}

export function useToolRunState(toolId: string) {
  return useReducer(toolRunReducer, toolId, createInitialToolRunModel);
}

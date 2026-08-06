import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { createInitialToolRunModel, toolRunReducer } from './useToolRunState.ts';

describe('toolRunReducer', () => {
  it('moves from idle to processing to success with a unified response', () => {
    let state = createInitialToolRunModel('merge');

    state = toolRunReducer(state, { type: 'filesSelected', files: ['a.pdf', 'b.pdf'], canRun: true });
    assert.equal(state.status, 'ready');

    state = toolRunReducer(state, { type: 'runStarted', now: 10 });
    assert.equal(state.status, 'processing');
    assert.equal(state.isProcessing, true);

    state = toolRunReducer(state, {
      type: 'runSucceeded',
      now: 20,
      response: {
        ok: true,
        toolId: 'merge',
        outputMode: 'single-file',
        outputPath: 'out.pdf',
        message: '处理完成',
      },
    });

    assert.equal(state.status, 'success');
    assert.equal(state.isProcessing, false);
    assert.equal(state.response?.ok, true);
  });

  it('keeps input after failure and allows retry', () => {
    let state = createInitialToolRunModel('compress');
    state = toolRunReducer(state, { type: 'filesSelected', files: ['a.pdf'], canRun: true });
    state = toolRunReducer(state, { type: 'runStarted', now: 10 });
    state = toolRunReducer(state, {
      type: 'runFailed',
      now: 20,
      response: {
        ok: false,
        toolId: 'compress',
        code: 'PROCESSING_ERROR',
        message: '处理失败，请检查文件后重试。',
        recoverable: true,
      },
    });

    assert.equal(state.status, 'error');
    assert.deepEqual(state.files, ['a.pdf']);
    assert.equal(state.canRetry, true);

    state = toolRunReducer(state, { type: 'runRetried' });
    assert.equal(state.status, 'ready');
    assert.equal(state.response, undefined);
  });
});

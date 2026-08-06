import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  getProcessPanelViewModel,
  getResultPanelViewModel,
} from './process-result-view-model.ts';

describe('process-result-view-model', () => {
  it('disables the primary action while processing', () => {
    const model = getProcessPanelViewModel({
      state: 'processing',
      canRun: true,
      primaryLabel: '开始压缩',
    });

    assert.equal(model.primaryDisabled, true);
    assert.equal(model.primaryLabel, '正在处理...');
    assert.equal(model.statusTone, 'processing');
    assert.equal(model.showRetry, false);
  });

  it('shows retry action for a recoverable error', () => {
    const model = getProcessPanelViewModel({
      state: 'error',
      canRun: true,
      primaryLabel: '开始处理',
      errorMessage: '处理失败，请检查文件后重试。',
      recoverable: true,
    });

    assert.equal(model.statusTone, 'error');
    assert.equal(model.statusTitle, '处理失败');
    assert.equal(model.statusMessage, '处理失败，请检查文件后重试。');
    assert.equal(model.showRetry, true);
  });

  it('derives single-file result actions from ToolRunResponse', () => {
    const model = getResultPanelViewModel({
      ok: true,
      toolId: 'merge',
      outputMode: 'single-file',
      outputPath: 'C:/tmp/merged.pdf',
      message: '处理完成',
    });

    assert.equal(model.kind, 'single-file');
    assert.equal(model.title, '处理完成');
    assert.equal(model.primaryPath, 'C:/tmp/merged.pdf');
    assert.deepEqual(model.actions.map((action) => action.kind), ['open-file', 'save-as', 'open-folder', 'reset']);
  });

  it('derives text result actions without file actions', () => {
    const model = getResultPanelViewModel({
      ok: true,
      toolId: 'pdf-to-text',
      outputMode: 'text',
      text: '第一页文字',
      message: '处理完成',
    });

    assert.equal(model.kind, 'text');
    assert.equal(model.text, '第一页文字');
    assert.deepEqual(model.actions.map((action) => action.kind), ['copy-text', 'reset']);
  });
});

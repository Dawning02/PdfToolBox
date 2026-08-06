import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { mapCommandError } from './errors.ts';

describe('mapCommandError', () => {
  it('maps backend unsupported messages to a recoverable UNSUPPORTED_FEATURE failure', () => {
    const result = mapCommandError('ocr', 'OCR 暂不支持，缺少依赖');

    assert.equal(result.ok, false);
    assert.equal(result.toolId, 'ocr');
    assert.equal(result.code, 'DEPENDENCY_MISSING');
    assert.equal(result.recoverable, false);
    assert.match(result.message, /额外系统依赖|规划中/);
  });

  it('maps unknown errors to PROCESSING_ERROR with a Chinese message', () => {
    const result = mapCommandError('merge', new Error('unexpected failure'));

    assert.equal(result.ok, false);
    assert.equal(result.code, 'PROCESSING_ERROR');
    assert.equal(result.recoverable, true);
    assert.equal(result.message, '处理失败，请检查文件后重试。');
  });
});

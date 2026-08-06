import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  getPrimaryOutputPath,
  wrapSinglePathResult,
  wrapSplitResult,
  wrapTextResult,
} from './result-utils.ts';

describe('result-utils', () => {
  it('wraps a legacy single path into a ToolRunResponse success', () => {
    const result = wrapSinglePathResult('compress', 'C:/tmp/output.pdf');

    assert.equal(result.ok, true);
    assert.equal(result.toolId, 'compress');
    assert.equal(result.outputMode, 'single-file');
    assert.equal(result.outputPath, 'C:/tmp/output.pdf');
    assert.equal(result.message, '处理完成');
    assert.equal(getPrimaryOutputPath(result), 'C:/tmp/output.pdf');
  });

  it('wraps a legacy split result and accepts snake_case output_dir', () => {
    const result = wrapSplitResult('split', {
      output_dir: 'C:/tmp/split',
      files: [{ path: 'C:/tmp/split/part-1.pdf', name: 'part-1.pdf', pages: 2 }],
    });

    assert.equal(result.ok, true);
    assert.equal(result.outputMode, 'multi-file');
    assert.equal(result.outputDir, 'C:/tmp/split');
    assert.equal(result.files?.[0]?.name, 'part-1.pdf');
    assert.equal(getPrimaryOutputPath(result), 'C:/tmp/split/part-1.pdf');
  });

  it('wraps text output without treating it as a file path', () => {
    const result = wrapTextResult('pdf-to-text', '第一页文字内容');

    assert.equal(result.ok, true);
    assert.equal(result.outputMode, 'text');
    assert.equal(result.text, '第一页文字内容');
    assert.equal(getPrimaryOutputPath(result), undefined);
  });
});

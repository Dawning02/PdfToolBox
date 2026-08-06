import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { buildToolCommand, runToolCommand } from './command-adapters.ts';

describe('command-adapters', () => {
  it('builds split-by-pages args with camelCase invoke parameters and contract command name', () => {
    const request = buildToolCommand('split', ['C:/in.pdf'], {
      splitMode: 'pages',
      pagesPerGroup: 3,
    });

    assert.equal(request.command, 'split_pdf_by_pages');
    assert.deepEqual(request.args, {
      file: 'C:/in.pdf',
      pagesPerGroup: 3,
    });
  });

  it('wraps legacy invoke success into a ToolRunResponse', async () => {
    const calls: Array<{ command: string; args: Record<string, unknown> }> = [];
    const response = await runToolCommand({
      toolId: 'compress',
      files: ['C:/in.pdf'],
      settings: { level: 2 },
      invokeCommand: async (command, args) => {
        calls.push({ command, args });
        return 'C:/tmp/compressed.pdf';
      },
    });

    assert.deepEqual(calls, [{ command: 'compress_pdf', args: { file: 'C:/in.pdf', level: 2 } }]);
    assert.equal(response.ok, true);
    assert.equal(response.outputMode, 'single-file');
    assert.equal(response.outputPath, 'C:/tmp/compressed.pdf');
  });

  it('returns a mapped ToolRunFailure instead of throwing invoke errors', async () => {
    const response = await runToolCommand({
      toolId: 'delete',
      files: ['C:/in.pdf'],
      settings: { pages: '1' },
      invokeCommand: async () => {
        throw '无法读取该文件';
      },
    });

    assert.equal(response.ok, false);
    assert.equal(response.code, 'FILE_READ_ERROR');
    assert.equal(response.recoverable, true);
  });
});

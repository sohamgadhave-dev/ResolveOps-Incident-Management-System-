import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { describe, expect, it } from 'vitest';

const executeFile = promisify(execFile);

describe('backend workspace', () => {
  it('runs the TypeScript entry point with Node', async () => {
    const { stdout } = await executeFile(process.execPath, [
      '--import',
      'tsx',
      'src/index.ts',
    ]);
    expect(stdout).toContain('ResolveOps AI backend workspace initialized.');
  });
});

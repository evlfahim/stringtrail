import { defineConfig } from 'vitest/config';
import * as path from 'node:path';

export default defineConfig({
  resolve: {
    alias: {
      vscode: path.resolve(__dirname, 'src/vscode-stub.ts'),
    },
  },
  test: { include: ['src/**/*.test.ts', 'test/**/*.test.ts'] },
});

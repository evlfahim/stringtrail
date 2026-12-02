import { runTests } from '@vscode/test-electron';
import * as path from 'node:path';
import * as fs from 'node:fs';

const extensionDevelopmentPath = path.resolve('.');
const extensionTestsPath = path.resolve('./test/run-tests.js');
const workspacePath = path.resolve('../../fixtures/sample-project');

try {
  await runTests({
    version: '1.90.0',
    extensionDevelopmentPath,
    extensionTestsPath,
    launchArgs: [workspacePath, '--disable-extensions', '--disable-gpu', '--no-sandbox', '--disable-dev-shm-usage', '--disable-agent-host'],
  });
  console.log('Extension Host tests passed');
} catch (err) {
  console.error('Extension Host tests failed:', err.message ?? err);
  process.exit(1);
}

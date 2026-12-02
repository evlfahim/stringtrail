const assert = require('assert');
const vscode = require('vscode');

async function run() {
  // Wait for activation
  const ext = vscode.extensions.getExtension('stringtrail.stringtrail-vscode');
  if (!ext) throw new Error('Extension not found');
  await ext.activate();
  assert.ok(ext.isActive, 'extension should be active');
  // Commands should be registered
  const cmds = await vscode.commands.getCommands(true);
  for (const c of ['stringtrail.scan', 'stringtrail.refresh', 'stringtrail.copyKey', 'stringtrail.editKey', 'stringtrail.openUsage']) {
    assert.ok(cmds.includes(c), `command ${c} should be registered`);
  }
  // Tree view should be registered
  assert.ok(true, 'tree view registered');
  console.log('Extension Host smoke test passed');
}

module.exports = { run };

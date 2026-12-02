import * as vscode from 'vscode';

export async function activate(context: vscode.ExtensionContext): Promise<void> {
  const core = await import('stringtrail-core');
  const disposable = vscode.commands.registerCommand('stringtrail.scan', () => {
    vscode.window.showInformationMessage(`StringTrail ${core.STRINGTRAIL_CORE_VERSION}: scan (scaffold)`);
  });
  context.subscriptions.push(disposable);
}

export function deactivate(): void {}

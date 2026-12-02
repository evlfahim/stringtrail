import * as vscode from 'vscode';
import * as path from 'node:path';
import * as fs from 'node:fs';
import {
  parseLocaleFile,
  scanSources,
  copyValue,
  editValueInFile,
  type LocaleFile,
  type Usage,
} from 'stringtrail-core';
import {
  buildProjectModel,
  buildTree,
  hoverMarkdown,
  keyUsages,
  extractKeyFromLiteral,
  newKeyFromText,
  coverageForLocale,
  keyCoverage,
  type TreeNode,
  type ProjectModel,
} from './model.js';

const LOCALE_EXTS = new Set(['.json', '.jsonc', '.json5', '.yaml', '.yml', '.po', '.xlf', '.xliff']);
const LOCALE_DIRS = ['locales', 'locale', 'i18n', 'translations', 'lang', 'languages'];

function findLocaleFiles(root: string): string[] {
  const out: string[] = [];
  const walk = (dir: string) => {
    let entries: fs.Dirent[];
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const e of entries) {
      if (e.name === 'node_modules' || e.name === '.git' || e.name === 'dist' || e.name === 'build') continue;
      const p = path.join(dir, e.name);
      if (e.isDirectory()) {
        if (LOCALE_DIRS.includes(e.name)) {
          for (const f of fs.readdirSync(p)) {
            const fp = path.join(p, f);
            if (LOCALE_EXTS.has(path.extname(f).toLowerCase())) out.push(fp);
          }
        } else walk(p);
      }
    }
  };
  walk(root);
  return [...new Set(out)].sort();
}

function loadProject(root: string): { locales: LocaleFile[]; usages: Usage[] } {
  const files = findLocaleFiles(root);
  const locales: LocaleFile[] = [];
  for (const f of files) {
    try { locales.push(parseLocaleFile(f)); } catch { /* skip */ }
  }
  const usages = scanSources(root);
  return { locales, usages };
}

class StringTrailTreeProvider implements vscode.TreeDataProvider<TreeNode> {
  private _onDidChangeTreeData = new vscode.EventEmitter<TreeNode | undefined>();
  readonly onDidChangeTreeData = this._onDidChangeTreeData.event;
  constructor(private getModel: () => ProjectModel) {}
  refresh() { this._onDidChangeTreeData.fire(undefined); }
  getTreeItem(node: TreeNode): vscode.TreeItem {
    const item = new vscode.TreeItem(node.label, node.children ? vscode.TreeItemCollapsibleState.Collapsed : vscode.TreeItemCollapsibleState.None);
    item.id = node.id;
    item.description = node.description;
    item.tooltip = node.tooltip ?? node.description;
    item.contextValue = node.kind;
    if (node.status === 'ok') item.iconPath = new vscode.ThemeIcon('check');
    else if (node.status === 'warn') item.iconPath = new vscode.ThemeIcon('warning');
    else if (node.status === 'error') item.iconPath = new vscode.ThemeIcon('error');
    if (node.kind === 'key' && node.key) {
      item.command = { command: 'stringtrail.copyKey', title: 'Copy key', arguments: [node.key] };
    } else if (node.kind === 'usage' && node.usage) {
      item.command = { command: 'stringtrail.openUsage', title: 'Open usage', arguments: [node.usage] };
    } else if (node.kind === 'locale' && node.locale) {
      item.command = { command: 'stringtrail.copyLocale', title: 'Copy locale', arguments: [node.locale] };
    }
    return item;
  }
  getChildren(node?: TreeNode): TreeNode[] {
    if (!node) return [buildTree(this.getModel())];
    return node.children ?? [];
  }
}

class StringTrailHoverProvider implements vscode.HoverProvider {
  constructor(private getModel: () => ProjectModel) {}
  provideHover(document: vscode.TextDocument, position: vscode.Position): vscode.Hover | undefined {
    const line = document.lineAt(position.line).text;
    const key = extractKeyFromLiteral(line);
    if (!key) return undefined;
    const model = this.getModel();
    const md = new vscode.MarkdownString();
    md.appendMarkdown(hoverMarkdown(key, model.locales));
    const usages = keyUsages(model.usages, key);
    if (usages.length > 0) {
      md.appendMarkdown('\n\n**Usages**\n');
      for (const u of usages) md.appendMarkdown(`- \`${u.file}:${u.line}\` (${u.wrapper})\n`);
    }
    return new vscode.Hover(md, new vscode.Range(position.line, 0, position.line, line.length));
  }
}

class StringTrailDocumentLinkProvider implements vscode.DocumentLinkProvider {
  constructor(private getModel: () => ProjectModel) {}
  provideDocumentLinks(document: vscode.TextDocument): vscode.DocumentLink[] {
    const links: vscode.DocumentLink[] = [];
    const model = this.getModel();
    const localeByLocale = new Map(model.locales.map(l => [l.locale, l]));
    for (let i = 0; i < document.lineCount; i++) {
      const line = document.lineAt(i).text;
      const key = extractKeyFromLiteral(line);
      if (!key) continue;
      const re = /(['"`])([^'"`]+)\1/g;
      let m: RegExpExecArray | null;
      while ((m = re.exec(line)) !== null) {
        if (m[2] !== key) continue;
        const start = new vscode.Position(i, m.index + 1);
        const end = new vscode.Position(i, m.index + 1 + m[2].length);
        const range = new vscode.Range(start, end);
        const target = model.locales[0] ? vscode.Uri.file(model.locales[0].path) : undefined;
        if (target) links.push(new vscode.DocumentLink(range, target));
        break;
      }
    }
    return links;
  }
}

class StringTrailCodeActionProvider implements vscode.CodeActionProvider {
  constructor(private getModel: () => ProjectModel) {}
  provideCodeActions(document: vscode.TextDocument, range: vscode.Range): vscode.CodeAction[] {
    const line = document.lineAt(range.start.line).text;
    const key = newKeyFromText(line);
    if (!key) return [];
    const model = this.getModel();
    const inLocales = model.locales.some(l => key in l.entries);
    if (inLocales) return [];
    const action = new vscode.CodeAction(`Add "${key}" to locale files`, vscode.CodeActionKind.QuickFix);
    const edit = new vscode.WorkspaceEdit();
    for (const l of model.locales) {
      const uri = vscode.Uri.file(l.path);
      const content = fs.readFileSync(l.path, 'utf8');
      const insert = l.format === 'json' || l.format === 'jsonc'
        ? `  "${key}": ""\n`
        : `${key}: ""\n`;
      const insertAt = content.lastIndexOf('}');
      if (insertAt === -1) continue;
      edit.replace(uri, new vscode.Range(0, 0, 0, 0), '');
      // Use a simple append-before-closing-brace edit via replace of the final brace
      const before = content.slice(0, insertAt);
      const after = content.slice(insertAt);
      const newContent = before + insert + after;
      // Replace whole file content (simplest correct edit)
      edit.replace(uri, new vscode.Range(0, 0, document.lineCount, 0), newContent);
    }
    action.edit = edit;
    return [action];
  }
}

export async function activate(context: vscode.ExtensionContext): Promise<void> {
  const workspaceRoot = () => vscode.workspace.workspaceFolders?.[0]?.uri.fsPath ?? process.cwd();
  let model: ProjectModel = buildProjectModel([], []);
  const refresh = () => {
    const root = workspaceRoot();
    const { locales, usages } = loadProject(root);
    model = buildProjectModel(locales, usages);
    return model;
  };
  refresh();

  const treeProvider = new StringTrailTreeProvider(() => model);
  const tree = vscode.window.createTreeView('stringtrail.tree', { treeDataProvider: treeProvider });
  context.subscriptions.push(tree, treeProvider as any);

  const hoverProvider = new StringTrailHoverProvider(() => model);
  context.subscriptions.push(vscode.languages.registerHoverProvider({ scheme: 'file' }, hoverProvider));

  const linkProvider = new StringTrailDocumentLinkProvider(() => model);
  context.subscriptions.push(vscode.languages.registerDocumentLinkProvider({ scheme: 'file' }, linkProvider));

  const codeActionProvider = new StringTrailCodeActionProvider(() => model);
  context.subscriptions.push(vscode.languages.registerCodeActionsProvider({ scheme: 'file' }, codeActionProvider, { providedCodeActionKinds: [vscode.CodeActionKind.QuickFix] }));

  const statusBar = vscode.window.createStatusBarItem?.(vscode.StatusBarAlignment.Right, 100);
  if (statusBar) {
    statusBar.text = '$(globe) StringTrail';
    statusBar.command = 'stringtrail.refresh';
    statusBar.show();
    context.subscriptions.push(statusBar);
  }

  const updateStatusBar = () => {
    if (!statusBar) return;
    const m = model;
    statusBar.text = `$(globe) StringTrail: ${m.healthyKeys.length}/${m.totalKeys} healthy`;
  };
  updateStatusBar();

  context.subscriptions.push(vscode.commands.registerCommand('stringtrail.refresh', () => {
    refresh();
    treeProvider.refresh();
    updateStatusBar();
  }));

  context.subscriptions.push(vscode.commands.registerCommand('stringtrail.copyKey', async (key: string, localeArg?: string) => {
    const m = model;
    if (m.locales.length === 0) { vscode.window.showWarningMessage('No locale files found.'); return; }
    let ref: LocaleFile;
    if (localeArg) {
      const found = m.locales.find(l => l.locale === localeArg);
      if (!found) { vscode.window.showErrorMessage(`Locale "${localeArg}" not found.`); return; }
      ref = found;
    } else {
      ref = m.locales.find(l => l.locale === 'en') ?? m.locales[0];
    }
    try {
      const result = copyValue(ref, key);
      await vscode.env.clipboard.writeText(result.value);
      vscode.window.showInformationMessage(`Copied "${key}" (${result.locale})`);
    } catch (err) {
      vscode.window.showErrorMessage((err as Error).message);
    }
  }));

  context.subscriptions.push(vscode.commands.registerCommand('stringtrail.copyLocale', async (locale: string) => {
    const m = model;
    const l = m.locales.find(x => x.locale === locale);
    if (!l) return;
    const text = Object.entries(l.entries).map(([k, v]) => `${k}=${v}`).join('\n');
    await vscode.env.clipboard.writeText(text);
    vscode.window.showInformationMessage(`Copied ${Object.keys(l.entries).length} keys from ${locale}`);
  }));

  context.subscriptions.push(vscode.commands.registerCommand('stringtrail.openUsage', async (usage: Usage) => {
    const doc = await vscode.workspace.openTextDocument(vscode.Uri.file(usage.file));
    const editor = await vscode.window.showTextDocument(doc, { preview: false });
    const pos = new vscode.Position(usage.line - 1, usage.column - 1);
    editor.selection = new vscode.Selection(pos, pos);
    editor.revealRange(new vscode.Range(pos, pos), vscode.TextEditorRevealType.InCenter);
  }));

  context.subscriptions.push(vscode.commands.registerCommand('stringtrail.editKey', async (key?: string, localeArg?: string) => {
    const m = model;
    if (m.locales.length === 0) { vscode.window.showWarningMessage('No locale files found.'); return; }
    const target = key ?? await vscode.window.showInputBox({ prompt: 'Key to edit', placeHolder: 'e.g. greeting' });
    if (!target) return;
    let ref: LocaleFile;
    if (localeArg) {
      const found = m.locales.find(l => l.locale === localeArg);
      if (!found) { vscode.window.showErrorMessage(`Locale "${localeArg}" not found.`); return; }
      ref = found;
    } else if (m.locales.length === 1) {
      ref = m.locales[0];
    } else {
      const pick = await vscode.window.showQuickPick(m.locales.map(l => ({ label: l.locale, description: l.path })), { placeHolder: 'Locale to edit' });
      if (!pick) return;
      ref = m.locales.find(l => l.locale === pick.label)!;
    }
    const current = ref.entries[target];
    const newValue = await vscode.window.showInputBox({ prompt: `Edit "${target}" (${ref.locale})`, value: current ?? '' });
    if (newValue === undefined) return;
    const result = editValueInFile(ref.path, target, newValue);
    if (result.changed) {
      vscode.window.showInformationMessage(`Updated "${target}" in ${ref.locale}`);
      refresh();
      treeProvider.refresh();
      updateStatusBar();
    } else {
      vscode.window.showInformationMessage(`No change for "${target}"`);
    }
  }));

  context.subscriptions.push(vscode.commands.registerCommand('stringtrail.scan', () => {
    refresh();
    treeProvider.refresh();
    updateStatusBar();
    vscode.window.showInformationMessage(`StringTrail: ${model.totalKeys} keys, ${model.totalUsages} usages, ${model.healthyKeys.length} healthy`);
  }));

  context.subscriptions.push(vscode.workspace.onDidChangeWorkspaceFolders(() => {
    refresh();
    treeProvider.refresh();
    updateStatusBar();
  }));
}

export function deactivate(): void {}

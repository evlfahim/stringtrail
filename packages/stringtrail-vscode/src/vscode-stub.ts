// Minimal vscode API stub for unit tests (no Extension Host).
export class ThemeIcon { constructor(public id: string) {} }
export class TreeItem {
  label?: any; description?: string; tooltip?: string; iconPath?: any; contextValue?: string; command?: any;
  constructor(label?: any, collapsibleState?: any) { this.label = label; }
}
export const TreeItemCollapsibleState = { None: 0, Collapsed: 1, Expanded: 2 };
export class MarkdownString {
  value = '';
  constructor(value?: string) { if (value) this.value = value; }
  appendMarkdown(v: string) { this.value += v; return this; }
  appendCodeblock(v: string, lang?: string) { this.value += '\n```' + (lang ?? '') + '\n' + v + '\n```\n'; return this; }
}
export class Range { constructor(public startLine: number, public startChar: number, public endLine: number, public endChar: number) {} }
export class Position { constructor(public line: number, public character: number) {} }
export class Selection { constructor(public anchor: Position, public active: Position) {} }
export class Uri {
  private _fsPath: string;
  constructor(public scheme: string, fsPath: string) { this._fsPath = fsPath; }
  get fsPath() { return this._fsPath; }
  static file(p: string) { return new Uri('file', p); }
  static parse(s: string) { return new Uri('file', s); }
  toString() { return `${this.scheme}://${this._fsPath}`; }
}
export class Hover { constructor(public contents: any, public range?: any) {} }
export class DocumentLink { constructor(public range: any, public target: any) {} }
export class CodeAction {
  constructor(public title: string, public kind?: any) {}
  edit?: any; command?: any;
}
export class CodeActionKind {
  static readonly QuickFix = new CodeActionKind('quickfix');
  constructor(public value: string) {}
}
export class WorkspaceEdit {
  changes: Record<string, any[]> = {};
  replace(uri: any, range: any, newText: string) {
    const k = uri.toString ? uri.toString() : String(uri);
    (this.changes[k] ??= []).push({ range, newText });
  }
}
export class CancellationToken { isCancellationRequested = false; }
export class Disposable { constructor(private fn?: () => void) {} dispose() { this.fn?.(); } }
export const window = {
  showInformationMessage: async () => undefined,
  showWarningMessage: async () => undefined,
  showErrorMessage: async () => undefined,
  showQuickPick: async () => undefined,
  showInputBox: async () => undefined,
  activeTextEditor: undefined as any,
  visibleTextEditors: [] as any[],
  createTreeView: () => ({ dispose() {} }),
};
export const workspace = {
  workspaceFolders: undefined as any,
  fs: { readFile: async () => new Uint8Array(), writeFile: async () => {} },
  getConfiguration: () => ({ get: () => undefined }),
};
export const commands = {
  registerCommand: () => new Disposable(),
  executeCommand: async () => undefined,
};
export const languages = {
  registerHoverProvider: () => new Disposable(),
  registerDocumentLinkProvider: () => new Disposable(),
  registerCodeActionsProvider: () => new Disposable(),
};
export const ViewColumn = { One: 1, Two: 2 };
export const ConfigurationTarget = { Global: 1, Workspace: 2 };
export const env = { clipboard: { writeText: async () => {}, readText: async () => '' } };
export const StatusBarAlignment = { Left: 1, Right: 2 };

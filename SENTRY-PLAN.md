# StringTrail

> A local-first i18n trail that maps every string key to its code usages, locale diffs and stale usage, with one-click copy/edit — so you always know where a key lives, what's missing, and what's dead.

Task: StringTrail: local-first i18n trail that maps every string key to code, locale diffs and stale usage, with one-click copy/edit; better than localization tools by tying every key to implementation #i18n #vscode #web _(idea from Jarvis)_

## Why it is better than what exists
- Sherlock: no per-key usage trail or stale-key report beyond git-based linting
- l10n-dev translate-i18n: translation-only, no code-to-key mapping or stale usage
- i18ntk Workbench: heavy CLI dependency, no one-click copy/edit of values
- vscode-extension-i18n-helper: hover-only, no diffs or stale detection

## Features
- Key-to-code map: every key linked to file:line usages via semantic tokens and document links
- Locale diff view: per-key side-by-side diff across locales with missing/placeholder-mismatch flags
- Stale usage report: keys with zero code references and code references to missing keys
- One-click copy of any locale value and one-click inline edit of a key in its locale file
- Local-first: scans JSON/YAML/PO/XLIFF locale files and source files with no network or accounts
- CLI + VS Code extension from one shared core (core logic separate from UI)
- Auto-extract new keys from source with a code action
- Coverage badges per locale file and per key

## Stack
TypeScript/Node (shared core library) + VS Code extension (webview/tree view) + CLI (commander); plain web dashboard optional

## Becoming a plugin
Core logic lives in a framework-agnostic TS package (stringtrail-core) with a pure scan/diff/report API; the VS Code extension and CLI are thin wrappers, so it can be wrapped as a plugin by importing the core and exposing commands/views, or as a web app by serving the same core over HTTP.

## Steps
- [x] 1. Scaffold npm workspace: stringtrail-core (TS), stringtrail-cli, stringtrail-vscode; add vitest and a sample fixture project
- [x] 2. Implement locale file parser (JSON/JSONC, YAML, PO, XLIFF) in core with unit tests
- [x] 3. Implement source scanner: find t('key')/i18n.t/$t/_() wrappers and record file:line usages; unit tests
- [x] 4. Implement key-to-code map: build index of key -> usages and usages -> key; unit tests
- [x] 5. Implement locale diff: per-key comparison across locales, missing keys, placeholder mismatch detection; unit tests
- [x] 6. Implement stale usage report: unused keys (no usages) and dangling references (usages with no key); unit tests
- [x] 7. Implement one-click copy/edit API: copy value, edit value in locale file (round-trip preserving formatting); unit tests
- [x] 8. Build CLI: `stringtrail scan`, `stringtrail diff`, `stringtrail stale`, `stringtrail copy <key>`; verify against fixture
- [x] 9. Build VS Code extension: tree view (health, missing, stale), hover with locale values, document links, code action to extract new key; verify in Extension Host
- [x] 10. Add coverage badges and per-file coverage indicators; verify against fixture
- [x] 11. Add one-click copy/edit commands in extension and CLI; verify
- [x] 12. Write README: how to run CLI, how to install extension, how to wrap core as a plugin
- [x] 13. Document xvfb-run requirement for npm run test:host in README and package.json
- [x] 14. Improve `stringtrail edit` error to include locale/file context and add a fallback or clearer message when the key is missing in the target locale
- [x] 15. Auto-detect default locale (or print a hint) when `en` is absent for copy/edit
- [x] 16. Fix `stale` counting dangling references as healthy keys

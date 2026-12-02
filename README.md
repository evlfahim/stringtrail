# StringTrail

**Local-first i18n trail: every string key mapped to its code usages, locale diffs and stale usage — with one-click copy/edit.**

No network, no accounts. StringTrail scans JSON/JSONC/YAML/PO/XLIFF locale files and source files locally, so you always know where a key lives, what's missing, and what's dead.

## Why StringTrail?

| Tool | Per-key usage trail | Locale diffs | Stale-key report | One-click copy/edit |
| --- | :---: | :---: | :---: | :---: |
| **StringTrail** | ✅ file:line links | ✅ per-key side-by-side | ✅ unused + dangling | ✅ copy & inline edit |
| Sherlock | git-based linting only | ❌ | ❌ | ❌ |
| l10n-dev translate-i18n | ❌ | translation-only | ❌ | ❌ |
| i18ntk Workbench | ❌ | ❌ | ❌ | ❌ (heavy CLI) |
| vscode-extension-i18n-helper | hover-only | ❌ | ❌ | ❌ |

## Features

- **Key-to-code map** — every key linked to `file:line` usages (`t('key')`, `i18n.t('key')`, `$t('key')`, `_('key')`)
- **Locale diff view** — per-key side-by-side comparison across locales, with missing-key and placeholder-mismatch flags
- **Stale usage report** — unused keys (no code references) and dangling references (usages with no key in any locale)
- **One-click copy/edit** — copy any locale value, or edit a key in its locale file (round-trip preserving formatting)
- **Coverage badges** — per-locale, per-key and per-file coverage with green/yellow/red badges
- **Auto-extract** — code action to add a missing key to locale files
- **Local-first** — pure local scan; no network or accounts
- **CLI + VS Code extension** from one shared core (`stringtrail-core`)

## Install & run

```sh
npm install
npm run build
```

### CLI

```sh
node packages/stringtrail-cli/dist/cli.js --help
# or: npm link -w stringtrail-cli  →  stringtrail <command>
```

Commands (all accept `-p, --path <path>`, default `.`):

```sh
stringtrail scan      # list locale files and key usages
stringtrail diff      # per-key side-by-side diff across locales
stringtrail stale     # unused keys, dangling references, missing-in-locales, healthy keys
stringtrail coverage  # overall %, per-locale, per-key and per-file coverage badges
stringtrail copy <key> [--locale <locale>]
stringtrail edit <key> <value> [--locale <locale>]
```

Examples against the fixture project:

```sh
node packages/stringtrail-cli/dist/cli.js scan --path fixtures/sample-project
node packages/stringtrail-cli/dist/cli.js diff --path fixtures/sample-project
node packages/stringtrail-cli/dist/cli.js stale --path fixtures/sample-project
node packages/stringtrail-cli/dist/cli.js coverage --path fixtures/sample-project
node packages/stringtrail-cli/dist/cli.js copy greeting --path fixtures/sample-project
node packages/stringtrail-cli/dist/cli.js edit greeting "Hallo, {name}! (updated)" --path fixtures/sample-project --locale de
```

### VS Code extension

**Development:** `npm install && npm run build`, open `packages/stringtrail-vscode`, press `F5`.

**Install from source:**

```sh
cd packages/stringtrail-vscode
npm install && npm run build
npx @vscode/vsce package   # produces stringtrail-vscode-<version>.vsix
```

Then in VS Code: Extensions view → `...` → **Install from VSIX...**.

**Features:** tree view (health / missing / stale), hover with locale values, document links, code action to extract a missing key, copy/edit commands, status bar with healthy-key count.

## Tests

```sh
npm test
```

### Extension Host smoke test

`npm run test:host` (in `packages/stringtrail-vscode`) launches a real VS Code Extension Host via `@vscode/test-electron`. It needs a display; in headless environments (CI, SSH, containers) run it under a virtual framebuffer:

```sh
xvfb-run -a npm run test:host -w stringtrail-vscode
# or, from the package directory:
cd packages/stringtrail-vscode && xvfb-run -a npm run test:host
```

A `test:host:headless` script is also provided that wraps the same command in `xvfb-run -a`.

## Core as a plugin

`stringtrail-core` is a framework-agnostic, pure-TS package with no UI dependencies. Import it and call its scan/diff/report API — the CLI and VS Code extension are thin wrappers, so you can wrap it as a plugin (custom VS Code extension, web app, CI tool) by importing the core and exposing commands/views.

```ts
import {
  parseLocaleFile, scanSources, buildKeyMap, diffLocales,
  buildStaleReport, coverageReport, copyValue, editValueInFile,
} from 'stringtrail-core';

const locales = [parseLocaleFile('locales/en.json'), parseLocaleFile('locales/de.json')];
const usages = scanSources('.');

const keyMap = buildKeyMap(usages);
const diff = diffLocales(locales);
const stale = buildStaleReport(locales, usages);
const coverage = coverageReport(locales, usages);

const { value } = copyValue(locales[0], 'greeting');
const edit = editValueInFile('locales/en.json', 'greeting', 'Hello, {name}!');
```

Core API surface (all exported from `stringtrail-core`):

- `parseLocaleFile(path)` / `parseLocaleContent(content, format)` / `detectFormat(path)` / `localeFromPath(path)`
- `scanSources(rootDir, files?)` / `scanSourceFile(path)` / `scanSourceContent(content, file?)`
- `buildKeyMap(usages)` / `usagesForKey(map, key)` / `keyForUsage(map, usageIndex)` / `usageIndex(map, usage)`
- `diffLocales(locales, referenceLocale?)` / `extractPlaceholders(value)`
- `buildStaleReport(locales, usages)`
- `coverageForLocale` / `coverageForKey` / `coverageForFile` / `coverageReport`
- `copyValue(locale, key)` / `editValueInContent(content, format, key, newValue)` / `editValueInFile(path, key, newValue)`

## Layout

- `packages/stringtrail-core` — framework-agnostic TS core (parsing, scanning, diffs, reports)
- `packages/stringtrail-cli` — `stringtrail` CLI (commander)
- `packages/stringtrail-vscode` — VS Code extension (tree view, hover, code actions)
- `fixtures/sample-project` — sample fixture project

## License

MIT

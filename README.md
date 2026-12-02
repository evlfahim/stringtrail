# StringTrail

Local-first i18n trail: maps every string key to its code usages, locale diffs and stale usage, with one-click copy/edit — so you always know where a key lives, what's missing, and what's dead.

No network, no accounts: StringTrail scans JSON/JSONC/YAML/PO/XLIFF locale files and source files locally.

## Features

- **Key-to-code map** — every key linked to `file:line` usages (`t('key')`, `i18n.t('key')`, `$t('key')`, `_('key')`)
- **Locale diff view** — per-key side-by-side comparison across locales, with missing-key and placeholder-mismatch flags
- **Stale usage report** — unused keys (no code references) and dangling references (usages with no key in any locale)
- **One-click copy/edit** — copy any locale value, or edit a key in its locale file (round-trip preserving formatting)
- **Coverage badges** — per-locale, per-key and per-file coverage with green/yellow/red badges
- **Auto-extract** — code action to add a missing key to locale files
- **Local-first** — pure local scan; no network or accounts
- **CLI + VS Code extension** from one shared core (`stringtrail-core`)

## Layout

- `packages/stringtrail-core` — framework-agnostic TS core (parsing, scanning, diffs, reports)
- `packages/stringtrail-cli` — `stringtrail` CLI (commander)
- `packages/stringtrail-vscode` — VS Code extension (tree view, hover, code actions)
- `fixtures/sample-project` — sample fixture project

## Develop

```sh
npm install
npm run build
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

## CLI

The CLI is a thin wrapper over `stringtrail-core`. After `npm run build`, run it via:

```sh
node packages/stringtrail-cli/dist/cli.js --help
```

Or link it globally (`npm link -w stringtrail-cli`) and use `stringtrail` directly.

Commands (all accept `-p, --path <path>`, default `.`):

```sh
stringtrail scan      # list locale files and key usages
stringtrail diff      # per-key side-by-side diff across locales (missing keys, placeholder mismatch)
stringtrail stale     # unused keys, dangling references, missing-in-locales, healthy keys
stringtrail coverage  # overall %, per-locale, per-key and per-file coverage badges
stringtrail copy <key> [--locale <locale>]   # print a key's value to stdout
stringtrail edit <key> <value> [--locale <locale>]  # edit a value in place (round-trip preserving formatting)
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

## VS Code extension

The extension lives in `packages/stringtrail-vscode` and is a thin wrapper over the same core.

**Run from source (development):**

1. `npm install && npm run build`
2. Open `packages/stringtrail-vscode` in VS Code
3. Press `F5` to launch an Extension Development Host
4. Open a project with locale files — the **StringTrail** tree view appears in the Explorer sidebar

**Install from source:**

```sh
cd packages/stringtrail-vscode
npm install
npm run build
npx @vscode/vsce package   # produces stringtrail-vscode-<version>.vsix
```

Then in VS Code: Extensions view → `...` → **Install from VSIX...** and pick the `.vsix`.

**Features:**

- Tree view with health / missing / stale sections, per-locale children with coverage % and badges, and a Files section
- Hover over a key literal in source to see locale values and usages
- Document links from key literals to locale files
- Code action to add a missing key to locale files
- Commands: `StringTrail: Scan project`, `Refresh`, `Copy key value`, `Copy locale values`, `Edit key value`, `Open usage`
- Status bar with healthy-key count

## Core as a plugin

`stringtrail-core` is a framework-agnostic, pure-TS package with no UI dependencies. Import it and call its scan/diff/report API — the CLI and VS Code extension are thin wrappers, so you can wrap it as a plugin (e.g. a custom VS Code extension, a web app, or a CI tool) by importing the core and exposing commands/views.

```ts
import {
  parseLocaleFile,
  scanSources,
  buildKeyMap,
  diffLocales,
  buildStaleReport,
  coverageReport,
  copyValue,
  editValueInFile,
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

- `parseLocaleFile(path)` / `parseLocaleContent(content, format)` / `detectFormat(path)` / `localeFromPath(path)` — parse JSON/JSONC/YAML/PO/XLIFF
- `scanSources(rootDir, files?)` / `scanSourceFile(path)` / `scanSourceContent(content, file?)` — find `t('key')` / `i18n.t` / `$t` / `_()` usages with `file:line:column`
- `buildKeyMap(usages)` / `usagesForKey(map, key)` / `keyForUsage(map, usageIndex)` / `usageIndex(map, usage)` — key-to-code map
- `diffLocales(locales, referenceLocale?)` / `extractPlaceholders(value)` — per-key diffs with missing/placeholder-mismatch flags
- `buildStaleReport(locales, usages)` — unused keys, dangling references, missing-in-locales, healthy keys
- `coverageForLocale` / `coverageForKey` / `coverageForFile` / `coverageReport` — coverage badges
- `copyValue(locale, key)` / `editValueInContent(content, format, key, newValue)` / `editValueInFile(path, key, newValue)` — one-click copy/edit

To wrap the core as a plugin: depend on `stringtrail-core`, call the API above, and expose it through your own UI (commands, views, HTTP endpoints, etc.). The core has no VS Code or Node-CLI dependencies beyond `node:fs`/`node:path`.

## License

MIT

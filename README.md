# StringTrail

Local-first i18n trail: maps every string key to its code usages, locale diffs and stale usage, with one-click copy/edit.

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

## CLI
```sh
node packages/stringtrail-cli/dist/cli.js --help
node packages/stringtrail-cli/dist/cli.js scan --path fixtures/sample-project
```

## VS Code extension
Open `packages/stringtrail-vscode` in VS Code and press F5 (Extension Development Host). The `stringtrail.scan` command is registered.

## Core as a plugin
Import `stringtrail-core` and call its pure scan/diff/report API; the CLI and VS Code extension are thin wrappers.

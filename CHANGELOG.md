# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.0] - 2026-12-02

### Added

- **stringtrail-core**: framework-agnostic TS core with pure scan/diff/report API
  - Locale file parser for JSON/JSONC, YAML, PO and XLIFF
  - Source scanner for `t('key')` / `i18n.t` / `$t` / `_()` wrappers with `file:line:column`
  - Key-to-code map (key → usages and usages → key)
  - Locale diff with missing-key and placeholder-mismatch flags
  - Stale usage report (unused keys, dangling references, missing-in-locales, healthy keys)
  - Coverage badges (per-locale, per-key, per-file)
  - One-click copy/edit API (round-trip preserving formatting)
- **stringtrail-cli**: `stringtrail scan`, `diff`, `stale`, `coverage`, `copy`, `edit`
- **stringtrail-vscode**: tree view (health / missing / stale), hover with locale values, document links, code action to extract a missing key, copy/edit commands, status bar with healthy-key count
- Sample fixture project and unit tests across all packages

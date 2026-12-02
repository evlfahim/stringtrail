#!/usr/bin/env node
import { Command } from 'commander';
import { STRINGTRAIL_CORE_VERSION } from 'stringtrail-core';

const program = new Command();
program
  .name('stringtrail')
  .description('Local-first i18n trail: key-to-code map, locale diffs and stale usage')
  .version(STRINGTRAIL_CORE_VERSION);

program.command('scan').description('Scan a project for locale files and key usages').option('-p, --path <path>', 'project path', '.').action((opts) => {
  console.log(`stringtrail scan (core ${STRINGTRAIL_CORE_VERSION}) on ${opts.path}`);
});

program.parseAsync(process.argv);

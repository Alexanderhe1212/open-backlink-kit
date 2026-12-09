#!/usr/bin/env node
import { runBacklinksCli } from './backlinks.mjs';

const args = process.argv.slice(2);
if (!args.length || args[0] === '--help' || args[0] === '-h' || args[0] === 'help') {
  console.log('Usage: decide-lock <url> [--days 90] [--reason "..."] [--lock] [--force] [--json]');
} else {
  await runBacklinksCli(['decide-lock', ...args]);
}

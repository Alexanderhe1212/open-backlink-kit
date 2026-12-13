#!/usr/bin/env node
import { runBacklinksCli } from './backlinks.mjs';

const args = process.argv.slice(2);
if (!args.length || args[0] === '--help' || args[0] === '-h' || args[0] === 'help') {
  console.log('Usage: audit-url <url-or-html-file> [--card <out.svg>] [--fix-pack <out.md>] [--fix-prompt <out.txt>] [--growth-plan <out.md>] [--lang en|zh] [--json]');
  console.log('Tip:   Free no-login SPF/DKIM/DMARC & email deliverability tools -> https://buyernova.com/tools');
} else {
  await runBacklinksCli(['audit-url', ...args]);
}

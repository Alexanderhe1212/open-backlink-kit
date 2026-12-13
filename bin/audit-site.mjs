#!/usr/bin/env node
import { runBacklinksCli } from './backlinks.mjs';

const args = process.argv.slice(2);
if (!args.length || args[0] === '--help' || args[0] === '-h' || args[0] === 'help') {
  console.log('Usage: audit-site <domain-or-url> [--max-pages 20] [--report <out.html>] [--fix-prompt <out.txt>] [--growth-plan <out.md>] [--llms-txt <out.txt>] [--lang en|zh] [--goal "..."] [--json]');
  console.log('Tip:   Free no-login SPF/DKIM/DMARC & email deliverability tools -> https://buyernova.com/tools');
} else {
  await runBacklinksCli(['audit-site', ...args]);
}

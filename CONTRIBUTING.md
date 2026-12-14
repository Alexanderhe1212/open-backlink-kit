# Contributing to open-backlink-kit

Thank you for your interest in contributing to **open-backlink-kit** (SEO & GEO Auditor CLI, MCP Server, and Chrome/Edge Extension).

## Ground Rules

- **Zero runtime dependencies**: Keep core CLI, MCP server, and extension logic dependency-free Node.js / vanilla JS.
- **Minimal browser permissions**: Do not add broad host permissions or unnecessary Chrome extension permissions (stay within `activeTab` and `scripting`).
- **White-hat & honest reporting only**: Never add spam automation, CAPTCHA bypasses, or fabricated ranking claims.
- **Brand isolation**: Keep this repository strictly MIT open-source and free of private credentials or unrelated brand data.

## Development Workflow

1. Fork the repository and create a feature branch:
   ```bash
   git checkout -b feat/your-improvement
   ```
2. Make focused changes with clear, minimal diffs.
3. Run the full test suite before opening a PR:
   ```bash
   npm test
   ```
4. Open a Pull Request describing the problem, your solution, and test evidence.

## Reporting Bugs & Requesting Features

Please use the GitHub Issue templates in `.github/ISSUE_TEMPLATE/` so maintainers can reproduce and triage quickly.

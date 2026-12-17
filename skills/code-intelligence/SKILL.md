---
name: code-intelligence
version: 0.5.21
description: Codebase search - ripgrep (fast text search) and ast-grep (structural patterns). Load when searching code, tracing references, understanding file relationships, or answering architecture questions; detects which tools exist and falls back to built-in search.
---

# Code Intelligence

Search and navigation are progressive enhancement: nothing here is assumed to be
installed. Detect what exists, use the best tool for the question, and fall
back to the harness's built-in search when nothing is available.

## Capability detection

Run these checks to know what is available before choosing an approach:

```bash
command -v rg                        # ripgrep: fast plain-text search
command -v ast-grep || command -v sg # ast-grep: structural pattern search
```

## Choosing the right tool

- **rg (ripgrep)** — first choice for plain-text and symbol lookup: definitions,
  usages, literals, config keys, filenames. Fast across large trees, no
  language knowledge needed. Honor `.gitignore` by default; add `-g` filters
  for focused scans.
- **ast-grep (sg)** — structural searches that text search cannot express:
  multi-line shapes, declarations, statements to refactor, patterns with
  metavariables (for example `await $CALL() ?? $DEFAULT`). Language-aware via
  its built-in parsers; run with the project language and pattern syntax before
  settling for a regex approximation.
- **built-in search (fallback)** — when none of the above is installed, use the
  harness's global search (grep/glob equivalent). Also fine for quick
  single-pattern searches where spinning up a dedicated tool is overkill.

Prefer the fastest tool that answers the question. Do not contort a text search
into a structural query.

For architecture or cross-service questions, first read the project's
`AGENTS.md` and the one at the root of the multi-repo system, when there is
one; then search with `rg`.

## Windows specifics

These tools run from **bash** (git-bash or msys2), not PowerShell:

- `ast-grep`/`sg` installed via pnpm ship POSIX shims under the pnpm bin
  directory that run under bash; the `.ps1` variants are blocked by the
  PowerShell execution policy, so do not rely on them.
- `rg` is installed via winget as `rg.exe` on the Windows PATH and works from
  any shell.

## AGENTS.md integration

Where the tools exist, the project's `AGENTS.md` gets a short search section so
every agent knows what to prefer. The section should stay minimal:

```markdown
## Codebase search

- `rg <pattern>` for fast text search (ripgrep installed)
- `sg -p '<pattern>'` (ast-grep) for structural searches
```

When a project has none of these tools, do not add the section; rely on the
capability detection above and the harness fallback.

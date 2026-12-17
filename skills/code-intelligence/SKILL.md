---
name: code-intelligence
version: 0.5.24
description: Codebase search - ripgrep (fast text search), ast-grep (structural patterns), and the LSP (references and implementations of a symbol). Load when searching code, tracing references, changing a signature, understanding file relationships, or answering architecture questions; detects which tools exist and falls back to built-in search.
---

# Code Intelligence

Search and navigation are progressive enhancement: nothing here is assumed to be
installed. Detect what exists, use the best tool for the question, and fall
back to the harness's built-in search when nothing is available.

## Capability detection

Run these checks to know what is available before choosing an approach:

```bash
command -v rg      # ripgrep: fast plain-text search
ast-grep --version # ast-grep: structural pattern search
```

For `ast-grep`, `command -v` is not enough: the launcher can exist and still
fail. If `ast-grep --version` fails, use the fallback.

The LSP is not a command to look up with `command -v`: it is available when the
harness exposes an LSP tool (possibly deferred, so load it first) and has a
server for the language. Otherwise use `rg`.

## Choosing the right tool

- **rg (ripgrep)** — first choice for plain-text and symbol lookup: definitions,
  usages, literals, config keys, filenames. Fast across large trees, no
  language knowledge needed. Honor `.gitignore` by default; add `-g` filters
  for focused scans.
- **ast-grep** — structural searches that text search cannot express:
  multi-line shapes, declarations, statements to refactor, patterns with
  metavariables (for example `await $CALL() ?? $DEFAULT`). Language-aware via
  its built-in parsers; run with the project language and pattern syntax before
  settling for a regex approximation.
- **LSP** — questions about a symbol's identity, not its text: who calls this
  method, what implements this interface, what breaks if this signature
  changes. Worth it before renaming or changing a signature, above all with
  common names (`create`, `findById`) where `rg` returns noise.
- **built-in search (fallback)** — when none of the above is installed, use the
  harness's global search (grep/glob equivalent). Also fine for quick
  single-pattern searches where spinning up a dedicated tool is overkill.

Prefer the fastest tool that answers the question. Do not contort a text search
into a structural query. Keep `rg` as the first choice for everything that is not
about a symbol's identity: literals, config keys, filenames, quick lookups. The
language server is slow on its first query and memory-heavy, so do not start it
for a question `rg` answers.

For architecture or cross-service questions, first read the project's
`AGENTS.md` and the one at the root of the multi-repo system, when there is
one; then search with `rg`.

## LSP limits

- Results can be silently partial while the project loads. If all references
  come from the open file, cross-check with `rg` before trusting them. For
  `typescript-language-server`, the `tsserver.useSyntaxServer: "never"`
  initialization option makes it wait for the full project.
- It only sees files included in the project config. When `tsconfig.json` leaves
  out `test/`, also search there with `rg`.
- It does not see string-based uses: injection tokens, event names, queue names,
  raw SQL, or calls from other repos. Search those with `rg`.

## Windows specifics

The command-line tools run from **bash** (git-bash or msys2), not PowerShell:

- `ast-grep` is installed via winget, like `rg`
  (`winget install -e --id ast-grep.ast-grep`). The launchers that
  `pnpm add -g` creates can fail even though the command exists.
- `rg` is installed via winget as `rg.exe` on the Windows PATH and works from
  any shell.

## AGENTS.md integration

Where the tools exist, the project's `AGENTS.md` gets a short search section so
every agent knows what to prefer. The section should stay minimal:

```markdown
## Codebase search

- `rg <pattern>` for fast text search (ripgrep installed)
- `ast-grep -p '<pattern>'` for structural searches
```

When a project has none of these tools, do not add the section; rely on the
capability detection above and the harness fallback.

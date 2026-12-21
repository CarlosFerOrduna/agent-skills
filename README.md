# Agent Skills

One engineering contract for AI coding agents - editor-agnostic `SKILL.md` files
that follow the AGENTS.md / SKILL.md convention, with machine-enforced rules
where tooling can express them, distributed to whatever harness the team runs.

Installed skills live in the user-level `~/.agents/skills/` directory, which is read by:

- **Zed** (agent panel)
- **opencode**
- **Claude Code**
- Other tools following the same convention

## Skills

Split into a small always-on contract plus on-demand stack skills, so each
session only pays for the context it needs (progressive disclosure).

| Skill                | Layer     | Description                                                                                                                                                                                                                       |
| -------------------- | --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `working-agreements` | always-on | The engineering contract: language, security, architecture, change scope, package manager, timestamps/logging, and the agent workflow, plus the index of stack skills. Injected directly by the harness hooks into every session. |
| `commit`             | on-demand | The commit/push handshake: gather git state, propose a Conventional Commit message per `commit-conventions`, present it, and stop for approval before staging, committing, or pushing.                                            |
| `commit-conventions` | on-demand | Conventional Commits with a leading gitmoji: valid types, scopes from paths, header ≤ 72 excluding the emoji, body and breaking-changes rules.                                                                                    |
| `nestjs-code-style`  | on-demand | TypeScript / NestJS style: symbol/directory/file naming with responsibility suffixes, imports, types, constants, configuration, enums, and repository intent.                                                                     |
| `database`           | on-demand | Versioned SQL migrations and ORM schema discipline: migration files as the source of truth, ORM never mutates the schema.                                                                                                         |
| `typeorm`            | on-demand | Portable TypeORM mapping and API conventions: explicit columns and names, relations, repositories, queries, `synchronize: false`. Engine decisions live in the per-engine skills below.                                           |
| `typeorm-mssql`      | on-demand | MSSQL TypeORM conventions: camelCase identifiers, `int` identity keys, `getutcdate()` timestamps, `bit` soft delete, filtered unique indexes.                                                                                     |
| `typeorm-pg`         | on-demand | Postgres TypeORM conventions: snake_case identifiers (no forced quoting), `uuid` keys, `timestamptz` UTC timestamps, `boolean` soft delete, partial indexes.                                                                      |
| `testing-standards`  | on-demand | Jest and the testing honeycomb: service tests in test/ against real infra, unit specs beside the class only for isolated logic, ephemeral tests removed when done.                                                                |
| `microservices`      | on-demand | Resilience between services: timeouts, reused clients, retries by kind of failure, pausing failing dependencies, async and idempotency, and health checks.                                                                        |
| `observability`      | on-demand | Structured logs, sensitive data, `traceparent` propagation, metrics, and OpenTelemetry traces: when to add them, how, and how to use them.                                                                                        |
| `code-intelligence`  | on-demand | Codebase search: ripgrep, ast-grep, and the LSP for symbol references, with capability detection and a fallback to the harness's built-in search.                                                                                 |
| `module-cleanup`     | on-demand | Dedicated Boy Scout pass over one module: survey, fixes first, tests before signature changes, verification, and separate commits. Only when the user asks for it.                                                                |
| `machine-health`     | on-demand | Disk space and slowness on the developer machine, or one finished project: read-only diagnosis, a proposal with what each action frees and its risk, one approved action at a time, and restore of local stacks.                  |

## Install the skills

The skills can be installed with the cross-platform installer (Python 3, no
dependencies):

```bash
python install.py            # install new and upgrade owned skills, skip foreign
python install.py --force    # also replace foreign skill directories
python install.py --prune    # also remove owned skills no longer shipped
```

This copies every skill in `skills/` to `~/.agents/skills/`, and the slash
commands in `commands/` to each client's global command directory:

- opencode → `~/.config/opencode/command/` (`/commit`, `/push`)
- Claude Code → `~/.claude/commands/` (`/commit`, `/push`)

Zed has no command files yet; the `commit` skill itself is exposed there as a
`/commit` slash command (Zed surfaces skills as slash commands).

Installership is tracked in `.agent-skills.json`: a directory the installer
recorded as its own is upgraded in place (an `UPDATE 'name' old -> new` line is
printed when the version differs). Directories installed before the manifest
existed are adopted on first run (an `ADOPT 'name' (version)` line; the `name:`
in their SKILL.md marks them as ours), so upgrading from a pre-manifest install
needs no flag. Foreign directories — something this installer never installed —
are skipped unless `--force` is passed.

`--prune` removes owned directories that no longer exist in `skills/`, plus the
legacy `using-working-agreements` bootstrap from pre-0.2.0 installs. It never
deletes skills it did not install, so foreign directories in `~/.agents/skills/`
(for example `commit-message`) are kept.

### Manual (any platform)

Copy each `skills/<name>/` folder into `~/.agents/skills/`:

```bash
cp -r skills/working-agreements skills/commit \
      skills/commit-conventions skills/nestjs-code-style skills/database \
      skills/typeorm skills/typeorm-mssql skills/typeorm-pg \
      skills/testing-standards skills/microservices skills/observability \
      skills/code-intelligence skills/module-cleanup skills/machine-health \
      ~/.agents/skills/
cp -r commands/opencode/. ~/.config/opencode/command/
cp -r commands/claude/. ~/.claude/commands/
```

After installing, restart your editor to pick up the new skills.

## Always-on bootstrap (optional per harness)

Standalone skills are loaded on demand. To make the agreements apply to every
session automatically, install the plugin for your harness:

### opencode

Recommended: add the git-backed spec to `opencode.json`:

```json
{
  "plugin": ["working-agreements@git+https://github.com/CarlosFerOrduna/agent-skills.git"]
}
```

The repo ships a `package.json`, so the plugin and its skills are installed
automatically on first startup.

To update after pulling a new version, clear the package cache once and
restart, because opencode caches git-installed packages by spec:

```powershell
Remove-Item "$env:USERPROFILE\.cache\opencode\packages" -Recurse -Force
```

Alternative: copy the plugin to the global plugins directory (auto-discovered):

```powershell
Copy-Item .opencode\plugins\working-agreements.js "$HOME\.config\opencode\plugins\"
```

See [`.opencode/INSTALL.md`](.opencode/INSTALL.md) for details and troubleshooting.

The opencode plugin only injects the contract: it does not run the low disk
space check of the Claude Code `SessionStart` hook.

### Claude Code

Add the marketplace and install the plugin (the repo is both the marketplace
and the plugin - the marketplace name is `agent-standards`):

```bash
/plugin marketplace add https://github.com/CarlosFerOrduna/agent-skills
/plugin install working-agreements@agent-standards
```

Same commands from the shell (non-interactive, user scope):

```bash
claude plugin marketplace add https://github.com/CarlosFerOrduna/agent-skills
claude plugin install working-agreements@agent-standards
```

The plugin registers a `SessionStart` hook that injects the
`working-agreements` contract into every session (startup, `/clear`, and
compaction). The hook runs through a cross-platform polyglot wrapper so it works
on Windows and Unix without extra dependencies.

The same hook checks the free space on the disk of `$HOME` (and on `/mnt/c`
under WSL). Below the threshold, 15% by default and configurable with the
`WA_DISK_MIN_FREE_PERCENT` environment variable, it adds a "Low disk space
warning" section with the mount point, the GB free, and the percentage, so the
agent can suggest the `machine-health` skill before the machine runs out of
space.

To update the installed plugin, reinstall it: `claude plugin install
working-agreements@agent-standards` (the version bump in the marketplace
triggers a fresh sync).

## Enforcement

Prompt-based standards decay. The [`enforcement/`](enforcement/README.md)
directory ships base configs for the consuming project repos to turn the
conventions into machine-checked gates: commitlint (gitmoji + header rules),
ESLint `unicorn/filename-case`, and gitleaks on pre-commit. The skills keep only
what tooling cannot express (repository intent, synchronized enums, Joi as the
source of truth).

## Verification

Run the same gates locally before every commit with npm (no GitHub access
required):

```
npm run check
```

- `check:commitlint` runs `scripts/smoke-commitlint.mjs`, which exercises the 6
  commitlint cases (valid, missing gitmoji, invalid type, multiple gitmojis,
  over-72 header, breaking) against a scratch repo.
- `check:skills` runs `scripts/check-skills.mjs` (Node only, no Python
  required), which fails on drift: skill frontmatter
  (name/version/description) vs. `package.json`, the Claude manifests
  (`plugin.json` / `marketplace.json`) versions, the contract stack index vs.
  the actual `skills/` dirs, README mentions, and stale references in the
  runtime surfaces.

Use `npm run check` rather than `pnpm check`: the repository ships no
dependencies, and pnpm's script runner runs an implicit install first, which
drops a stray `node_modules/` and `pnpm-lock.yaml` into the repo. The gate runs
on a bare Node install: `check:commitlint` provisions `@commitlint/cli` inside
a temporary scratch directory, so the repo itself keeps no `node_modules` and
no lockfile in sync.

## Releases

Every version bump merged to `main` gets its `v<version>` tag and GitHub
Release from the `release` workflow (the repo's only CI), gated by
`check:skills`; `node scripts/release.mjs --dry-run` shows what it would create.

## Anatomy

```
.
├── install.py                   # copies ./skills + ./commands to the user's global config
├── package.json                 # npm metadata; required for git-backed plugin install
├── LICENSE                      # MIT
├── commands/
│   ├── opencode/
│   │   ├── commit.md            # /commit funnel (propose message, wait for approval)
│   │   └── push.md              # /push funnel (show ahead commits, push on approval)
│   └── claude/
│       ├── commit.md            # /commit funnel for Claude Code
│       └── push.md              # /push funnel for Claude Code
├── enforcement/
│   ├── README.md                # how to wire the base gates per project
│   ├── commitlint.config.cjs    # gitmoji + 11 types + header ≤72 (no emoji)
│   ├── eslint.config.mjs        # unicorn/filename-case and friends
│   ├── .gitleaks.toml           # secret scan baseline
│   └── .pre-commit-config.yaml  # gitleaks + hygiene hooks
├── .github/
│   └── workflows/
│       └── release.yml          # tag + GitHub Release for each version bump on main
├── .claude-plugin/
│   ├── plugin.json              # Claude Code plugin manifest
│   └── marketplace.json         # Claude marketplace (agent-standards)
├── hooks/
│   ├── hooks.json               # SessionStart hook definition
│   ├── run-hook.cmd             # cross-platform polyglot hook runner
│   └── session-start            # injects the contract and the low-disk warning
├── .opencode/
│   ├── INSTALL.md               # opencode plugin installation guide
│   └── plugins/
│       └── working-agreements.js  # opencode plugin (bootstraps + registers skills)
├── scripts/
│   ├── smoke-commitlint.mjs     # runs the 5 commitlint cases against a scratch repo
│   ├── check-skills.mjs         # validates frontmatter, versions, index, README
│   └── release.mjs              # creates the tag + release (--dry-run to preview)
├── skills/
│   ├── working-agreements/      # always-on contract (injected) + stack index
│   ├── commit/                  # commit/push handshake (propose, present, approve)
│   ├── commit-conventions/      # Conventional Commits + gitmoji
│   ├── nestjs-code-style/       # TS/NestJS style, naming, repositories
│   ├── database/                # migrations + ORM schema discipline
│   ├── typeorm/                 # TypeORM portable conventions (entities, repositories, config)
│   ├── typeorm-mssql/           # TypeORM for SQL Server (identifiers, keys, indexes)
│   ├── typeorm-pg/              # TypeORM for Postgres (identifiers, keys, indexes)
│   ├── testing-standards/       # Jest, honeycomb strategy, test layout
│   ├── microservices/           # resilience between services + health checks
│   ├── observability/           # logs, trace propagation, metrics, OpenTelemetry
│   ├── code-intelligence/       # codebase search (ripgrep, ast-grep, LSP)
│   ├── module-cleanup/          # dedicated Boy Scout pass over one module
│   └── machine-health/          # disk space and slowness: diagnose, propose, clean
│       ├── SKILL.md             # rules, phases, one-project cleanup
│       └── diagnosis.md         # read-only diagnosis commands
└── README.md
```

## Adding a new skill

1. Create `skills/<name>/SKILL.md`.
2. Add a YAML frontmatter block with `name`, `version`, and a `description` that tells the model when to invoke it.
3. Run `npm run check` to validate frontmatter, index, and README drift.
4. Run `python install.py` (or copy the folder manually).
5. Restart your editor.

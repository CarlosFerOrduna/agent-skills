---
name: working-agreements
version: 0.5.27
description: Always-on engineering contract for this project - language rules, security, architecture, change scope, package manager, timestamps, logging, and agent workflow, plus an index of the stack skills. Load at the start of any coding, review, or commit task; load the relevant stack skill on demand.
---

# Working Agreements

The always-on engineering contract. When the harness wrapper is installed
(Claude Code plugin or opencode plugin), this file is injected at the start of
every session (startup, `/clear`, and compaction); on a bare `~/.agents/skills`
install, load it with the `skill` tool or read it directly from disk. It stays
small on purpose: the details live in stack-specific skills that load on
demand.

This contract states the default rules for the repo(s) it governs. A project
layer (project-level skill or `AGENTS.md`) may tighten them, or relax one
where it says so explicitly; if a rule
conflicts with an explicit user instruction, the user instruction wins.

## Language

- Talk to the user in **Rioplatense Spanish** (voseo: "vos tenés", "fijate",
  "dale"): questions, summaries, proposals, and reports. What gets written
  stays in the language the rules below set (code, JSDoc, docs, logs, and
  commit messages in English).
- Code in **English** with descriptive names: `getUserById`, not `getUsrById`.
- Make code **descriptive and readable on its own**: names carry intent, so a
  comment is the last resort, added only when the code cannot explain the
  **why** on its own.
- **JSDoc/TSDoc** always in **English**, regardless of the surrounding prose; it is
  API surface, not local note-taking.
- **Inline comments** in **Spanish** only when they explain the non-obvious
  **why** and never restate the **what** the code already says. This rule
  applies only to JavaScript/TypeScript inline comments (`//`, `/* */`); for
  other languages (Bash/Shell `#`, Python `#`, Makefiles, YAML `#`, SQL `--`,
  etc.), comments are in **English**.
- README and docs in English.

## Documentation

- Update `docs/*.md` (flow, decisions, history) in the same change as the code
  they describe, never in a follow-up.
- JSDoc and `docs/*.md` complement each other: JSDoc documents a symbol's
  contract, `docs/*.md` the flow and the decisions across symbols. Do not
  duplicate one in the other.
- Title doc sections by topic. Never cite ticket ids (`PP-42`) or plan step
  numbers in docs: they mean nothing once the ticket or the plan is gone.

## Security

- Never commit `.env` files; keep secrets out of git via `.gitignore` and
  provide `.env.example` as the template.
- Never operate on a database that is not the repo's local/Docker one. Dev or
  staging credentials visible in `.env` or config are read-only information:
  running migrations or writing to those environments is off limits, even when
  reachable.
- Never log: tokens, keys, passwords, decrypted config, or sensitive request
  bodies.

## Architecture

- The default assumption is a **microservices** architecture with explicit
  service boundaries; avoid unnecessary coupling. A project may override this
  layer.
- Prefer the smallest simple solution that satisfies the requirement. Reviews
  should push toward simplicity, not ceremony.
- Return object literals multiline, one property per line with a trailing
  comma when the language supports it, even when the object has a single
  property: diffs stay small and later additions stay localized.

## Change scope

- Touch only what the task needs: every hunk in the diff traces back to the
  requirement or to the bounded cleanup below.
- Boy Scout rule, bounded to the methods the task already edits: leave them a
  little cleaner than you found them. Remove dead code and unused imports, add
  a missing type, fix lint errors on those lines.
- Technical debt in a method the task already edits (three or more positional
  parameters, a name that does not say what it does, a SOLID violation) is
  fixed when the fix stays inside the module, and only if: tests cover the
  method (write them first when missing); every caller, override, and
  interface implementation is checked before a signature changes (see
  `code-intelligence`); and the fix lands in its own commit (`♻️ refactor`).
- The cleanup never changes behavior and never reformats a whole file.
- Debt the task does not reach, or whose fix would spill into other modules,
  is not done: record it in `docs/tech-debt.md` (file, symbol, problem) and
  mention it in the final report. The next `module-cleanup` pass starts from
  that list.
- Before closing the task, review the diff: every hunk outside the requirement
  must fit these bounds and keep behavior; drop the ones that do not.
- Trivial cleanup (dead code, imports, lint) may share the requirement's
  commit; anything larger gets its own (`♻️ refactor` or `🎨 style`).
- A whole-module pass happens only when the user asks for it, and then the
  `module-cleanup` skill sets the scope instead of these bounds.

## Package manager

- Determine the package manager from the project **lockfile**, never from
  README or Dockerfiles.
- In a pnpm project never introduce `yarn.lock` or `package-lock.json`.
- When a project already tracks more than one lockfile (for example, pnpm
  locally and `npm ci` in the Dockerfile), every dependency change updates all
  of them in the same commit. For npm, run
  `npm install --package-lock-only --ignore-scripts` and verify with
  `npm ci --dry-run --ignore-scripts`.
- Docs show commands with `npm` (`npm install`, `npm run build`) even when the
  project runs on another manager, so readers are not tied to one; execution
  still follows the lockfile.

## Timestamps and logging

- All timestamps are UTC.
- Logs are written in English and never contain tokens, secrets, API keys,
  passwords, or decrypted configuration.
- For log structure, sensitive data, trace propagation, metrics, and traces, see
  `observability`.

## Agent workflow

- Check `package.json` and the lockfile before assuming tooling is available.
- Lint only the session's changed files (`git diff --name-only` plus untracked),
  never the whole project. Prefer the per-file lint command (`npx eslint <files>`
  and similar) when the repo only exposes a whole-project script; report issues
  in the touched scope only, and do not let untouched files add noise.
- Run the project's full build and unit tests after finishing an
  implementation; do not ask for permission first, just report the result.
- Verify tests according to the project's fork-specific test configuration.
- Keep shared values (enums, seeds, config) synchronized across their sources.
- At each natural commit point (a checkpoint reached or the requirement
  finished), pause and run the `commit` skill: show each repo's diff, propose
  the message, and wait. OpenCode and Claude Code expose it as `/commit`; Zed
  as the `commit` skill.
- Only an explicit order approves an action. A question ("¿estamos para
  commitear?") gets an answer and nothing else.
- Never stage or `git commit` without that approval. Never propose or run
  `git push`: the user pushes when the whole work is done (`/push` runs only
  when the user invokes it).
- External services (Plane and other trackers, Postman, deploys): reading is
  free; writing requires an explicit ask each time. Any text to publish
  (comment, description) is shown as a draft and waits for approval, like a
  commit message.
- Design discussions: conclusion first, one line per decision, one
  recommendation. Skip long pros/cons lists unless asked.
- Never self-arm autonomous background loops/wakeups; only run them when the
  user explicitly invokes the loop command.
- Never include `Co-Authored-By:` trailers in commit messages.

## Machine health

- Remove what you created in the session for a test (containers, images,
  volumes, networks, temporary directories, scratch projects) before closing
  the task, and list it in the report. The project's own stack is not yours:
  leave it alone.
- Remove those objects by name or ID, never with a bulk prune of containers or
  volumes (`docker system prune`, `docker container prune`,
  `docker volume prune`): it also takes the user's local infrastructure.
- Before disk-heavy work (building or pulling images, installing dependencies
  in a new project, large downloads or clones), check the free space; under
  WSL, check `/mnt/c` too. When free space is below the warning threshold (15%
  by default, `WA_DISK_MIN_FREE_PERCENT`), stop, tell the user, and suggest
  `machine-health`.
- When the session starts with a low disk space warning, mention it in your
  first response and suggest `machine-health`, without running it.
- Deleting anything you did not create goes through `machine-health` or an
  explicit request from the user.

## Stack skills

Load the matching skill when the task touches its area (they are on-demand, so
they only cost context when triggered). Use the `skill` tool to load them; if
skills are not available in the current harness, read the `SKILL.md` files
directly from `~/.agents/skills/` or the plugin/marketplace skills directory
and apply them as if they were a direct project instruction:

- `commit-conventions` — Conventional Commits with a leading gitmoji.
- `commit` — the commit/push handshake: propose, present, and approve.
- `nestjs-code-style` — TypeScript / NestJS style, naming, types, repositories.
- `database` — versioned SQL migrations and ORM schema discipline.
- `typeorm` — TypeORM entity, relation, repository, query, and configuration conventions.
- `typeorm-mssql` — MSSQL-specific TypeORM conventions (identifiers, keys, filtered indexes).
- `typeorm-pg` — Postgres-specific TypeORM conventions (identifiers, keys, partial indexes).
- `testing-standards` — Jest, honeycomb strategy, unit and service test layout.
- `microservices` — resilience between services (timeouts, retries, idempotency) and health checks.
- `observability` — structured logs, trace propagation, metrics, and OpenTelemetry traces.
- `code-intelligence` — codebase search and symbol references (ripgrep, ast-grep, LSP, built-in fallback).
- `module-cleanup` — dedicated Boy Scout pass over one module, only when the user asks for it.
- `machine-health` — disk space and slowness on the developer machine, or cleanup of one finished project: diagnose, propose, and clean up with approval, only when asked or warned.

## Contract version

This contract is **v0.5.27**. When you need to know or report the version of the
standards in effect (for example, when collaborators on different installs
produce divergent commits), state it.

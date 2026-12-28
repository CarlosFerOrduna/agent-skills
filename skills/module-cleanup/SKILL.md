---
name: module-cleanup
version: 0.5.28
description: Dedicated Boy Scout pass over one module - survey first, fixes before the refactor, tests before signature changes, every layer brought to the stack skills without changing behavior, verified and committed apart. Load only when the user explicitly asks to clean up, tidy, or boy-scout a whole module or layer.
---

# Module Cleanup

A deliberate pass that leaves one module cleaner than it was, across all its
layers (controllers, services, repositories, dto, types, constants, utils,
decorators, pipes, guards, filters, interceptors, jobs/processors, mappers,
entities, specs, and docs), **without changing behavior**.

This is the explicit mode of the Boy Scout rule. In everyday tasks the closing
pass of `working-agreements` ("Change scope") checks the files the task touches
against the same stack skills; this skill extends that check to a whole module.
Never start a module pass on your own initiative.

The target state is not defined here: it is `nestjs-code-style`,
`testing-standards`, and the rest of the stack skills. This skill only sets the
order of the pass, how to measure it, and how to land it.

## Before the pass

- An open bug or ticket in the module is closed first, together with every
  instance of its root cause (search the whole repo). Those fixes document any
  behavior change in the same commit (JSDoc and `docs/*.md`) and land in their
  own commits, before the refactor.
- A bug found during the pass stops the pass: report it and do not fix it
  inside the refactor.
- A signature or layer change with no test covering it is not done blind:
  write the tests first, per `testing-standards`.
- Before a signature changes, check every caller, override, and interface
  implementation (see `code-intelligence`).

## 1. Survey (before touching anything)

Run these from the repo root and report the count per category. When the scope
is large, propose what goes now and what goes later, and wait for the user's
choice. When `docs/tech-debt.md` exists, start from its entries for this module
and remove the ones the pass resolves.

The structural checks use `ast-grep` when `ast-grep --version` answers;
`command -v` is not enough, because the launcher can exist and still fail. When
it fails, use the `rg` fallbacks and say in the report that those counts are
approximate.

- Run the commands in bash (see "Windows specifics" in `code-intelligence`).
- Call `ast-grep`, not `sg`, which is deprecated.
- Specs and `test/` are exempt from the `ast-grep` checks and their fallbacks.
- To count per category, add `--json=compact` and count the elements of the
  array.

The checks:

- Lint: `npx eslint <module>`.
- Types, interfaces, and enums outside `types/`:

  ```bash
  ast-grep scan --globs '!**/*.spec.ts' --globs '!**/test/**' --globs '!**/types/**' --inline-rules '
  id: loose-type
  language: TypeScript
  rule:
    any:
      - kind: type_alias_declaration
      - kind: interface_declaration
      - kind: enum_declaration' <module>
  ```

  Fallback:
  `rg -n '^(export )?(type|interface|enum) ' <module> -g '*.ts' -g '!**/types/**' -g '!*.spec.ts' -g '!**/test/**'`

- Top-level constants outside `constants/`:

  ```bash
  ast-grep scan --globs '!**/*.spec.ts' --globs '!**/test/**' --globs '!**/constants/**' --inline-rules '
  id: loose-const
  language: TypeScript
  rule:
    kind: lexical_declaration
    regex: "^const "
    any:
      - inside: { kind: program, stopBy: neighbor }
      - inside: { kind: export_statement, stopBy: neighbor, inside: { kind: program, stopBy: neighbor } }' <module>
  ```

  Fallback:
  `rg -n '^(export )?const [A-Za-z_]+ ?[=:]' <module> -g '*.ts' -g '!**/constants/**' -g '!*.spec.ts' -g '!**/test/**'`

- Loose functions:

  ```bash
  ast-grep scan --globs '!**/*.spec.ts' --globs '!**/test/**' --inline-rules '
  id: loose-function
  language: TypeScript
  rule:
    kind: function_declaration' <module>
  ```

  Fallback:
  `rg -n '^(export )?(async )?function ' <module> -g '*.ts' -g '!*.spec.ts' -g '!**/test/**'`

- More than one class per file (including `test/support` and `constants`).
- Casts (`as const`, `satisfies`, and comments do not match). A chained cast
  (`a as unknown as T`) counts once per `as`:

  ```bash
  ast-grep scan --globs '!**/*.spec.ts' --globs '!**/test/**' --inline-rules '
  id: as-cast
  language: TypeScript
  rule:
    any:
      - pattern: $X as $T
      - kind: type_assertion' <module>
  ```

  Fallback:
  `rg -n '\bas [A-Z]|\bas unknown|\bas never|\bas any' <module> -g '*.ts' -g '!*.spec.ts' -g '!**/test/**' | rg -v '^[^:]+:[0-9]+:\s*(\*|//)' | rg -v 'import .* as '`

- Non-null assertions:

  ```bash
  ast-grep scan --globs '!**/*.spec.ts' --globs '!**/test/**' --inline-rules '
  id: non-null
  language: TypeScript
  rule:
    kind: non_null_expression' <module>
  ```

  Fallback:
  `rg -n '\)!\.|\)!,|\)!\)|[a-z]!\.|[a-z]!\)' <module> -g '*.ts' -g '!*.spec.ts' -g '!**/test/**' | rg -v '!='`

- Methods and functions with three or more positional parameters. Only
  parameters without a decorator count, so `@Body()`, `@Param()`, and the like
  do not add up, and the DI constructor is left out. Discard callbacks,
  `this: void`, and framework-fixed signatures by hand:

  ```bash
  ast-grep scan --globs '!**/*.spec.ts' --globs '!**/test/**' --inline-rules '
  id: three-params
  language: TypeScript
  utils:
    plain-param:
      any: [ { kind: required_parameter }, { kind: optional_parameter } ]
      not: { has: { kind: decorator } }
  rule:
    kind: formal_parameters
    has:
      matches: plain-param
      nthChild:
        position: 3
        ofRule: { matches: plain-param }
    not:
      inside:
        kind: method_definition
        stopBy: neighbor
        has: { field: name, regex: "^constructor$" }' <module>
  ```

  Fallback: none with `rg`; review by hand and mark the count as partial.

- JSDoc written in Spanish (heuristic: `que|los|las|del|para|cuando|porque`
  inside `/** */`).
- Repositories exposing generic ORM methods.
- `Repository` injected directly into a service:

  ```bash
  ast-grep scan --globs '**/*.service.ts' --globs '!**/test/**' --inline-rules '
  id: repo-in-service
  language: TypeScript
  rule:
    pattern: "@InjectRepository($$$ARGS)"' <module>
  ```

  Fallback:
  `rg -n '@InjectRepository\(' <module> -g '*.service.ts' -g '!**/test/**'`

- Inline comments that narrate the _what_ or the history instead of the _why_.

## 2. The pass

Bring every finding to the rules of the stack skills; do not restate them
here. The usual groups:

- **Layers and files:** types, constants, utils, errors, decorators, and
  mappers in their directories; one class per file; file names, imports, and
  barrels per `nestjs-code-style`.
- **Typing:** no `as`, no `!`, raw input as `unknown` and validated, exhaustive
  switches over unions and enums.
- **Signatures and style:** three or more parameters into one named object,
  repositories with business-intent methods, the call separated from its
  interpretation (no calls as arguments), ternaries, repeated logic into
  helpers, arrow bodies, `this: void` on static methods passed unbound.
- **Comments and docs:** JSDoc in English describing the contract, inline
  comments only for the why, no ticket ids or plan step numbers, typos fixed.

## 3. Verification

- While iterating: `npx jest --findRelatedTests <files>` plus one `tsc` per batch.
- Before proposing the commit, once and in series (never two heavy commands at
  the same time): the full unit suite, `test:e2e` when the change touches what
  it covers, the build, eslint on the touched files at zero, and prettier.
- When a test is added or moved, run a mutation check: break the behavior on
  purpose, see the test fail, and restore from a `cp` backup verified with
  `cmp`. Never use `git stash` for this.
- Lint errors that already existed outside the module are reported apart with
  `file:line`, never mixed into the pass.

## 4. Commits

- Refactor commits are separate from fixes: one commit per module, or per layer
  when the module is large. Signature changes always go in their own commit, so
  the review can check them apart. Messages and the handshake follow
  `commit-conventions` and `commit`.
- Branch, push, and local-only files follow the project layer (`AGENTS.md`).

## Expected output

1. The survey report: counts per category and the proposed scope (now and
   later).
2. After the user's OK: the changes, the verification results, and the
   proposed commit message.

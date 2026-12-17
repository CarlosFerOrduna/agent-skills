---
name: module-cleanup
version: 0.5.22
description: Dedicated Boy Scout pass over one module - survey first, fixes before the refactor, tests before signature changes, every layer brought to the stack skills without changing behavior, verified and committed apart. Load only when the user explicitly asks to clean up, tidy, or boy-scout a whole module or layer.
---

# Module Cleanup

A deliberate pass that leaves one module cleaner than it was, across all its
layers (controllers, services, repositories, dto, types, constants, utils,
decorators, pipes, guards, filters, interceptors, jobs/processors, mappers,
entities, specs, and docs), **without changing behavior**.

This is the explicit mode of the Boy Scout rule. In everyday tasks the bounded
cleanup of `working-agreements` ("Change scope") applies instead; never start a
module pass on your own initiative.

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
choice. Use `code-intelligence` for the structural checks. When
`docs/tech-debt.md` exists, start from its entries for this module and remove
the ones the pass resolves.

- Lint: `npx eslint <module>`.
- Types, interfaces, and enums outside `types/`:
  `grep -rnE "^(export )?(type|interface|enum) " <module> | grep -v /types/ | grep -v spec`
- Loose constants outside `constants/`:
  `grep -rnE "^(export )?const [A-Za-z_]+ ?[=:]" <module> | grep -v /constants/ | grep -v spec`
- Loose functions: `grep -rnE "^(export )?(async )?function " <module>`
- More than one class per file (including `test/support` and `constants`).
- `as` casts in source (`as const` and `satisfies` are allowed; specs and
  `test/` are exempt):
  `grep -rnHE "\bas [A-Z]|\bas unknown|\bas never|\bas any" <module> | grep -v spec | grep -vE '^[^:]+:[0-9]+:\s*(\*|//)'`
  (the last filter drops JSDoc and full-line comments; check by hand any match
  left in a trailing comment).
- Non-null assertions:
  `grep -rn ')!\.\|)!,\|)!)\|[a-z]!\.\|[a-z]!)' <module> | grep -v spec | grep -v '!='`
- Methods and functions with three or more positional parameters (structural
  search; DI constructors and framework-fixed signatures do not count).
- JSDoc written in Spanish (heuristic: `que|los|las|del|para|cuando|porque`
  inside `/** */`).
- Repositories exposing generic ORM methods, or a `Repository` injected
  directly into a service.
- Inline comments that narrate the _what_ or the history instead of the _why_.

## 2. The pass

Bring every finding to the rules of the stack skills; do not restate them
here. The usual groups:

- **Layers and files:** types, constants, utils, errors, decorators, and
  mappers in their directories; one class per file; file names and imports per
  `nestjs-code-style`.
- **Typing:** no `as`, no `!`, raw input as `unknown` and validated, exhaustive
  switches over unions and enums.
- **Signatures and style:** three or more parameters into one named object,
  repositories with business-intent methods, the call separated from its
  interpretation, `this: void` on static methods passed unbound.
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

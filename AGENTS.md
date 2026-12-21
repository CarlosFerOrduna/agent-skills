# agent-skills — project layer

Project rules on top of `working-agreements`.

## Pull requests

- PRs are squash-merged: the PR title becomes the commit header on `main`, and
  branch commits are working history.
- The PR title follows `commit-conventions`, at most **65 characters excluding
  the emoji**, leaving room for the ` (#n)` suffix GitHub appends. That suffix
  is GitHub's, not ours: never write it by hand.
- When the work is ready, propose the commit message, the PR title, and the PR
  description together, and wait for approval. That one approval covers the
  commit, the push, and opening the PR: do not ask again for each step. In this
  repo only, this replaces the push rules of `working-agreements` and `commit`.
- The user squash-merges the PR; never merge it yourself.

## After the squash

When the user confirms the squash, check with `gh pr view` that the PR is
merged, and then:

1. Go back to `main` and update it with `git pull --ff-only`.
2. Delete the working branch with `git branch -D` (after a squash git sees it as
   unmerged), once you checked that it has no commits the PR did not include.
   Delete it on the remote too if GitHub did not.
3. Reinstall the standards and report the installed version:
   - `claude plugin marketplace update agent-standards`
   - `claude plugin update working-agreements@agent-standards` (the whole plugin:
     every skill, command, and hook)
   - `python install.py`
4. If the PR bumped the version, check with `gh release view v<version>` that
   the `release` workflow created the release. If it is missing, look at the
   run (`gh run list --workflow release.yml`) and tell the user; do not create
   it by hand.

## Releases

- A change to the contract (any `skills/` rule) bumps the version in the same
  PR: `package.json`, `.claude-plugin/plugin.json`,
  `.claude-plugin/marketplace.json`, every `SKILL.md` frontmatter, and the
  "Contract version" section of `working-agreements`. The PR title ends with
  the version: `(v0.5.14)`.
- Docs, formatting, and tooling changes do not bump the version.
- The tag `v<version>` and its GitHub Release are created by the `release`
  workflow (`.github/workflows/release.yml`) on the push to `main`, from the
  commit that bumped the version: the release title and notes are the PR title
  and description. Never create them by hand.
- Run `npm run check` before proposing the PR title.

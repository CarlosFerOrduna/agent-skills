#!/usr/bin/env node

/**
 * Create the `v<version>` tag and its GitHub Release for a package.json version.
 *
 * Run by `.github/workflows/release.yml` on every push to main, and locally:
 *
 *   node scripts/release.mjs --dry-run                  # what it would create
 *   node scripts/release.mjs --dry-run --version 0.5.16 # same, for an older version
 *   node scripts/release.mjs --version 0.5.16           # create an older release
 *
 *   - runs `scripts/check-skills.mjs` first and creates nothing if it fails;
 *   - does nothing when the tag already exists on origin;
 *   - tags the commit that introduced the version in package.json, not HEAD,
 *     so a later commit without a bump never moves the tag;
 *   - uses the title and description of the PR that merged that commit, or the
 *     commit message when there is no PR;
 *   - marks the release as latest only for the version at HEAD.
 *
 * Requires the full history (`fetch-depth: 0`) and an authenticated `gh`.
 */

import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const versionPattern = /^\d+\.\d+\.\d+$/;

function fail(msg) {
  console.error(`FAIL ${msg}`);
  process.exit(1);
}

/**
 * Run a command without a shell, so PR titles and bodies are never parsed by one.
 *
 * @param {string} command executable name
 * @param {string[]} args arguments, passed verbatim
 * @param {{ input?: string, allowedStatuses?: number[] }} [options]
 * @returns {{ status: number, stdout: string }}
 */
function run(command, args, { input, allowedStatuses = [0] } = {}) {
  const result = spawnSync(command, args, { cwd: root, encoding: 'utf8', input });
  if (result.error) fail(`${command} could not start: ${result.error.message}`);
  if (!allowedStatuses.includes(result.status)) {
    fail(`${command} ${args.join(' ')} exited ${result.status}\n${result.stderr}`);
  }

  return { status: result.status, stdout: result.stdout };
}

function parseArgs(argv) {
  const options = { dryRun: false, version: undefined };

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '--dry-run') {
      options.dryRun = true;
    } else if (arg === '--version') {
      options.version = argv[++index];
    } else {
      fail(`unknown argument '${arg}' (expected --dry-run or --version X.Y.Z)`);
    }
  }

  return options;
}

function readVersionAt(sha) {
  const { stdout } = run('git', ['show', `${sha}:package.json`]);
  return JSON.parse(stdout).version;
}

function findBumpCommit(version) {
  const { stdout } = run('git', ['log', `-S"version": "${version}"`, '--format=%H', '--', 'package.json']);

  // -S también devuelve el commit que después reemplazó la versión: nos
  // quedamos con el más reciente que efectivamente la deja en package.json.
  const bumpCommit = stdout
    .split('\n')
    .filter((sha) => sha)
    .find((sha) => readVersionAt(sha) === version);
  if (!bumpCommit) fail(`no commit sets version ${version} in package.json`);

  return bumpCommit;
}

function findMergedPullRequest(sha) {
  const { stdout } = run('gh', ['api', `repos/{owner}/{repo}/commits/${sha}/pulls`]);
  const pullRequests = JSON.parse(stdout);

  return (
    pullRequests.find((pullRequest) => pullRequest.merge_commit_sha === sha) ??
    pullRequests.find((pullRequest) => pullRequest.merged_at)
  );
}

function buildRelease(sha) {
  const commitSubject = run('git', ['log', '-1', '--format=%s', sha]).stdout.trim();
  const commitBody = run('git', ['log', '-1', '--format=%b', sha]).stdout.trim();
  const pullRequest = findMergedPullRequest(sha);

  return {
    source: pullRequest ? `PR #${pullRequest.number}` : 'commit message (no PR)',
    title: pullRequest?.title.trim() || commitSubject,
    notes: pullRequest?.body?.trim() || commitBody || commitSubject,
  };
}

const options = parseArgs(process.argv.slice(2));
const headVersion = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version;
const version = options.version ?? headVersion;
if (!versionPattern.test(version)) fail(`invalid version '${version}' (expected X.Y.Z)`);

const tag = `v${version}`;

const skillsCheck = spawnSync(process.execPath, [path.join(root, 'scripts', 'check-skills.mjs')], {
  cwd: root,
  stdio: 'inherit',
});
if (skillsCheck.status !== 0) fail('check-skills failed: nothing was created');

if (run('git', ['rev-parse', '--is-shallow-repository']).stdout.trim() !== 'false') {
  fail('shallow clone: fetch the full history (fetch-depth: 0) to find the bump commit');
}

const remoteTag = run('git', ['ls-remote', '--exit-code', '--tags', 'origin', `refs/tags/${tag}`], {
  allowedStatuses: [0, 2],
});
if (remoteTag.status === 0) {
  console.log(`SKIP ${tag} already exists on origin: nothing to do`);
  process.exit(0);
}

const sha = findBumpCommit(version);
const release = buildRelease(sha);
const isLatest = version === headVersion;

console.log(`tag:    ${tag}`);
console.log(`commit: ${sha} ${run('git', ['log', '-1', '--format=%s', sha]).stdout.trim()}`);
console.log(`source: ${release.source}`);
console.log(`title:  ${release.title}`);
console.log(`latest: ${isLatest ? 'yes' : 'no'}`);
console.log(`notes:\n${release.notes}\n`);

if (options.dryRun) {
  console.log(`DRY RUN ${tag} not created`);
  process.exit(0);
}

// --target crea el tag en el remoto junto con el release: no hace falta push
// ni credenciales persistidas en el checkout.
run(
  'gh',
  [
    'release',
    'create',
    tag,
    '--target',
    sha,
    '--title',
    release.title,
    '--notes-file',
    '-',
    `--latest=${isLatest}`,
  ],
  { input: release.notes },
);

console.log(`PASS ${tag} created at ${sha}`);

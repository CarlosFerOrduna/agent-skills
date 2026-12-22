---
name: machine-health
version: 0.5.27
description: Disk space and slowness on the developer machine - read-only diagnosis, a proposal table with what each action frees, its risk and whether it can be undone, one approved action at a time re-checked just before it runs, and restore of the local stacks; also cleans a single finished project. Reference machine is Windows 11 with Docker Desktop on WSL2. Load only when the user asks for it or to answer a low disk space warning.
---

# Machine Health

Recover disk space and speed on the developer machine with the user's approval.
Two modes:

- **Full pass**: diagnosis, proposal, execution, restore, and report (phases
  1 to 5).
- **One project** ("I'm done with X, clean it up"): only that project (see
  "Cleaning one project").

Use it only when the user asks for it, or to answer a low disk space warning
(the session-start hook or the check in `working-agreements`, "Machine
health"). Never start it on your own initiative: suggest it and wait.

The reference machine is Windows 11 with Docker Desktop (WSL2 backend) and WSL2
running Ubuntu 24.04. On Linux or macOS run the same phases with the system
equivalents (see "Linux and macOS").

## Fixed rules

- Nothing is deleted, uninstalled, disabled, stopped, or reconfigured until you
  have shown what it is, how much it frees, the risk, and whether it can be
  undone, and the user approved **that** action. Approving one action does not
  approve the next.
- Nothing in use enters the proposal: running containers, running distros and
  VMs, and the artifacts of a project with a running process (a dev server, a
  watcher). They appear in the diagnosis, marked as in use.
- Docker objects go one by one. Never `docker system prune`,
  `docker volume prune`, or `docker container prune`: they take the user's local
  infrastructure with them. The only bulk commands are `docker builder prune`
  and `docker image prune` without `-a` (dangling images only).
- Stopping a forgotten process or a running container needs the user's explicit
  OK, after warning that whatever it has not saved is lost.
- Never touch OneDrive or synced company folders, software managed by IT
  (antivirus, VPN, management agents), or security settings. They may appear in
  the diagnosis; they never appear in the proposal.
- Never delete `.env*` files, AI agent conversation history, or any tool's
  configuration: only what regenerates.
- Do not install software to do the cleanup, Docker images included. Backups use
  what is already there (`docker cp`, the database's own dump tool through
  `docker exec`).
- Say beforehand when a step needs an admin terminal, Docker closed, or a
  reboot.
- Before proposing to remove anything from a WSL distro, ask which tools the
  user wants to keep (for example `kubectl`, `kind`, `k3d`, `ansible`).

## Definitions

**Regenerable artifacts**, a closed list: `node_modules`, `dist`, `build`,
`coverage`, `.turbo`, `.nx/cache`, `*.tsbuildinfo`, `.eslintcache`. In a repo,
a match counts only when git ignores it (`git check-ignore -q <path>`): a
tracked `build/` holds sources. Nothing else inside a project is deleted as an
artifact.

**Local infrastructure** (databases, brokers, caches, and other containers the
user runs to develop and test) falls into three groups. Propose a group for each
container from what the diagnosis shows (a database or store image, its compose
project and that project's last commit, when it last ran), and let the user
confirm it in the proposal:

1. **Data to keep**: the data matters; any action on it starts with a backup.
2. **Development, disposable data**: the data does not matter, but the container
   must stay available. Remove it only if it can be brought back as it was.
3. **Abandoned**: no project uses it any more.

**Origin of a container**, from its labels:

- `com.docker.compose.project` present: it comes from a compose file
  (`com.docker.compose.project.working_dir` and `.config_files` say which), so
  it can be recreated.
- No compose labels: it was started by hand with `docker run`. Before proposing
  to remove it, offer to save its definition in a compose file built from
  `docker inspect` (image, name, ports, environment, mounts, command, restart
  policy, network). Ask the user where to save it; environment values that look
  like secrets go to an `.env` file next to it, not inline.

**Data inside the container**: the data stays in the container's writable
layer only when its data path (see the Docker section of the diagnosis) is not
declared as `VOLUME` by the image and has no mount. Recreating that container
loses the data. Warn about it before any action that recreates containers:
`docker compose down`, `docker compose up` with a compose file that changed,
`--force-recreate`, `docker rm`, and the Docker Desktop Purge data.

**Anonymous volumes**: a `VOLUME` declared by the image with no explicit mount
always gets an anonymous volume (a 64-character hexadecimal name), so that data
is not in the writable layer. It survives a recreation by compose, which hands
the anonymous volumes to the new container. But `docker rm` and starting the
container again (also `docker compose down` and `up`) creates a new, empty one
and leaves the old one orphaned with the data. Warn about it before those
actions.

## 1. Diagnosis (read-only)

Read `diagnosis.md` in this skill's folder and run its sections. Report sizes in
GB, mark what is in use, and warn before the scans that take minutes.

## 2. Proposal

One table, ordered from most benefit and least risk to least:

| Action | Frees | Risk | Reversible | Needs |
| ------ | ----- | ---- | ---------- | ----- |

`Needs` says admin terminal, Docker closed, a reboot, or a step the user does
in a window. Group together the actions that need Docker closed, so it closes
once. Stop after the table and wait for the user to choose.

What the proposal covers when the diagnosis finds it:

- **Docker, low risk**: `docker builder prune` and `docker image prune` (dangling
  only). They free space inside `docker_data.vhdx`, not on C:; C: gets it back
  only after the compaction below.
- **Docker volumes**: listed with the compose project that owns them and the
  container that uses them. Each one is removed on its own with
  `docker volume rm <name>`, after the user confirms that volume. Orphaned
  anonymous volumes with data are not common orphans: they go apart as
  "possible data of a recreated container", treated as data until the user has
  looked at them.
- **Stopped containers**: listed with their project, origin, and group before
  proposing to remove them: they may be something the user starts often. A
  container started with `docker run` gets the compose offer first.
- **Docker Desktop Purge data**: empties all of `docker_data.vhdx`: volumes,
  containers, and images. List the volumes of group 1 and offer a backup of each
  (`docker cp`, or a dump through `docker exec`), list the containers with data
  inside, and say which stacks Restore will bring back with `up -d`. For each of
  those stacks, list what it needs besides `up -d` to be useful again: images
  built locally (rebuilt), images from private registries (need
  `docker login`), and data preparation (backups to restore, migrations, seeds,
  users or clients created by hand). Look for it in the project's README and
  scripts; when it is not there, ask. That cost goes in the Purge row.
- **Compacting a `.vhdx`** (admin terminal, Docker closed): quit Docker Desktop
  from the tray, run `wsl --shutdown`, and check that `wsl -l -v` shows every
  distro as `Stopped`. Then `Optimize-VHD -Path <vhdx> -Mode Full` when
  `Get-Command Optimize-VHD` answers; otherwise `diskpart`:

  ```
  select vdisk file="<vhdx>"
  attach vdisk readonly
  compact vdisk
  detach vdisk
  exit
  ```

- **Docker Desktop leftovers**: `%TEMP%\DockerDesktop` holds update installers;
  remove it while no update is running.
- **Package and tool caches**: `npm cache clean --force`, `pnpm store prune`,
  `yarn cache clean`, `dotnet nuget locals all --clear`, `pip cache purge`,
  `uv cache clean`, and any other tool cache found among the largest folders,
  with the tool's own clean command when it has one. Low risk; the cost is
  downloading again.
- **IDE caches**: only the folders the diagnosis lists as cache. Low risk; the
  IDE rebuilds its indexes on the next start.
- **AI agent caches**, in their own group: old plugin versions (never the one
  installed now) are medium risk, "recovered by reinstalling"; the rest is low
  risk.
- **Old tool versions** (Node, .NET SDKs): the list, with the versions a project
  pins marked, for the user to choose. Remove them with the version manager
  (`nvm uninstall`, `fnm uninstall`) or Settings → Apps.
- **Stale projects** (no commit in more than 60 days): their regenerable
  artifacts, with what each frees for real (see pnpm in "Cleaning one project").
  Reversible with an install and a build.
- **Forgotten processes**: dev servers and watchers nobody uses, and running
  containers without use; stopping them follows the fixed rule.
- **Hyper-V**: checkpoints are removed with `Remove-VMSnapshot`, which merges
  them; never delete an `.avhdx` by hand. A `.vhdx` or `.vhd` is proposed only
  when it is in no VM's parent chain. An `.avhdx` in no chain is reported, not
  proposed: it may be an unfinished merge.
- **Windows**: temporary files, the Recycle Bin (not reversible), and the
  Windows Update cache through Settings → System → Storage → Temporary files.
- **Startup programs**: disable them in Task Manager → Startup apps
  (reversible), except the ones managed by IT. Mark the ones that came back:
  disabling them again will probably not last; point to the app's own "start
  with Windows" setting instead.
- **WSL**: `sudo apt clean`, `sudo journalctl --vacuum-time=7d`, parts of
  `~/.cache`, and software installed by hand, only after the question about
  which tools to keep.
- **Keeping it from happening again**:
  - Under `[wsl2]` in `.wslconfig`, a `memory=` limit for slowness from `vmmem`;
    under `[experimental]`, `autoMemoryReclaim=gradual` so WSL hands back
    memory it no longer uses. Both need `wsl --shutdown`.
  - Sparse virtual disks give space back on their own: `sparseVhd=true` under
    `[experimental]` applies to new distros, and
    `wsl --manage <distro> --set-sparse true` (after `wsl --shutdown`) converts
    an existing one.
  - Docker's disk does not shrink on its own: compact it after every Docker
    Desktop update, and prune regularly with the commands above.
- **Hibernation** (`powercfg /hibernate off`, admin, frees `hiberfil.sys`): only
  when the user asks for it. The pagefile is never touched.

Before the first action that stops Docker or WSL, or removes containers, record
what is up: `docker compose ls` (with its config files) and `docker ps` with the
compose labels. Restore uses that record.

## 3. Execution

- One approved action at a time. Measure the free space before and after each
  one (`[math]::Round((Get-PSDrive C).Free / 1GB, 1)`) and report what it
  freed.
- Just before each action, check that every object is still in the state the
  diagnosis showed: the container still stopped, the volume still unused, the
  project with no new commit and no process, the VM off, the file or folder the
  same size. If something changed, leave it alone and tell the user.
- When the user has to do something (a step in a window, closing Docker,
  rebooting), give the exact steps and wait until they confirm they did **that
  action**. Closing Docker is not the Purge: for the Purge the steps are Docker
  Desktop → Troubleshoot (the bug icon) → Clean / Purge data → select WSL 2 →
  Delete, and the confirmation is that this step was done.
- Report each object of the action as **done**, **skipped**, **failed**, or
  **needs admin**, with the reason when it was not done.
- If an action fails, or frees much less than expected, stop and tell the user
  before the next one.

## 4. Restore

Bring back what was up before the cleanup, from the record, and confirm it
answers:

- Containers that still exist (compacting or shutting WSL down does not remove
  them): `docker compose -p <project> -f <file> [-f <file>...] start` from the
  `working_dir`, or `docker start <name>` for the ones started by hand. Never
  `up -d` on them: if the compose file changed since, it recreates the
  container and the data stored inside is lost.
- `docker compose -p <project> -f <file> [-f <file>...] up -d` only for the
  stacks whose containers no longer exist. Then come the steps listed before
  the Purge (rebuild, login, data preparation): give them, and run each one
  only with the user's OK.
- Always pass every file of the `com.docker.compose.project.config_files` label
  with `-f`: the compose file may not have the default name.
- A container answers when its health is `healthy`; without a healthcheck, when
  its published port accepts a connection (`Test-NetConnection localhost -Port
  <port>`) or the image's own client answers through `docker exec` (for example
  `pg_isready`, `redis-cli ping`). What does not answer is reported as
  **failed**.

## 5. Report

- The free space before and after the whole pass.
- Every object of every action with its result (done, skipped, failed, needs
  admin) and the reason when it was not done, and the Restore result per stack.
- Suggestions, not applied:
  - A `keep` label on the volumes with data, so a later
    `docker volume prune --all --filter "label!=keep"` leaves them alone. A
    volume's labels are set when it is created: declare them under the volume
    in the compose file (`labels: { keep: "true" }`); an existing volume has to
    be recreated, copying its data, to get the label.
  - The prevention items the user did not choose.

## Cleaning one project

When the user asks to clean a single project, work only on it:

1. If the project has a running process (dev server, watcher) or running
   containers, stop and tell the user; nothing is proposed while it runs.
2. Propose only its regenerable artifacts, with what each frees. Under pnpm,
   `node_modules` shares files with the store through hard links: report what
   is freed for real (`diagnosis.md`, "Projects"), not the apparent size. The
   store is not touched.
3. List the rest of what git ignores with `git clean -ndX` and show it as "also
   ignored, is it yours?". It is not touched. `.env*` files are never deleted.
4. Optionally, the project's Docker objects: the containers of its compose
   project (by the `com.docker.compose.project` label), the images they use or
   that compose built for it (`<project>-<service>` by default), and its
   volumes one by one under the volume rule.
5. Execute and report as in phases 3 and 5: check each object again just before
   acting, and give each one its result.

## Linux and macOS

The same phases and rules, with the system's tools: `df -h`, `du -xh -d 1`
from `/` and `$HOME`, `~/.cache` (macOS: `~/Library/Caches`), `journalctl` on
Linux, `ss -ltnp` (macOS: `lsof -iTCP -sTCP:LISTEN`) for listening processes,
and the same `docker` commands. On macOS, Docker Desktop keeps its disk in
`Docker.raw` under `~/Library/Containers/com.docker.docker/Data/vms/0/data/`;
compare its size on disk (`du -h`) with `docker system df`.

## Expected output

1. The diagnosis report, by section, with what is in use marked.
2. The proposal table, and a stop until the user chooses.
3. Per approved action: each object's result and what it freed.
4. The Restore result per stack.
5. The final report: free space before and after, results, and suggestions.

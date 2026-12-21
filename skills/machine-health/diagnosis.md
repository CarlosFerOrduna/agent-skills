# Machine Health — diagnosis commands

Phase 1 of `machine-health`: read-only. Run the PowerShell commands in
PowerShell and the rest in bash (Git Bash, or inside the distro). Run only the
parts whose tool exists. Report sizes in GB and mark what is in use.

## Disk and largest folders

- Free space per disk: `Get-Volume | Where-Object DriveLetter`.
- The 20 largest folders of C: (takes minutes; warn first): measure the
  top-level folders, then go down into the largest ones (usually the user
  profile and `AppData\Local`) until 20 are listed. Skip reparse points so
  junctions are not counted twice:

  ```powershell
  Get-ChildItem C:\ -Directory -Force -Attributes !ReparsePoint -ErrorAction SilentlyContinue |
    ForEach-Object {
      $bytes = (Get-ChildItem $_.FullName -Recurse -File -Force -ErrorAction SilentlyContinue |
        Measure-Object Length -Sum).Sum
      [pscustomobject]@{ Path = $_.FullName; GB = [math]::Round($bytes / 1GB, 1) }
    } | Sort-Object GB -Descending
  ```

- The 20 largest files of C: (takes minutes):

  ```powershell
  Get-ChildItem C:\ -Recurse -File -Force -ErrorAction SilentlyContinue |
    Sort-Object Length -Descending | Select-Object -First 20 FullName,
      @{ n = 'GB'; e = { [math]::Round($_.Length / 1GB, 2) } }
  ```

- Any tool cache among the largest folders (a `cache` folder of a tool under
  `AppData\Local`, `~/.cache`, or the tool's own folder) enters the proposal
  even when this file does not name it. Find its own clean command
  (`<tool> cache --help`) before proposing to delete the folder.
- Known places: temporary files (`$env:TEMP`, `C:\Windows\Temp`), Docker
  Desktop update leftovers (`$env:TEMP\DockerDesktop`), the Recycle Bin
  (`C:\$Recycle.Bin`), the Windows Update cache
  (`C:\Windows\SoftwareDistribution\Download`), and `Downloads`.
- `hiberfil.sys` and `pagefile.sys`: `Get-ChildItem C:\ -Force -Filter *.sys`.
- `%USERPROFILE%\.wslconfig`, if it exists.

## Package and tool caches

Locate them with `npm config get cache`, `pnpm store path`, `yarn cache dir`,
`dotnet nuget locals all --list`, `pip cache dir`, and `uv cache dir`, and
measure each folder.

## IDE caches

Only folders that regenerate; never settings, keybindings, workspace state, or
local history.

- JetBrains: `%LOCALAPPDATA%\JetBrains\<Product><version>` (caches, indexes,
  logs), one folder per version, including versions no longer installed.
  Exclude `LocalHistory` inside each one: it is the IDE's local history. The
  settings live in `%APPDATA%\JetBrains` and are not touched.
- VS Code: `Cache`, `CachedData`, `CachedExtensionVSIXs`, `Code Cache`,
  `GPUCache`, and `logs` under `%APPDATA%\Code`. Not `User` nor
  `User\workspaceStorage`.
- Zed: the downloaded language servers (`languages`) and `logs` under
  `%LOCALAPPDATA%\Zed`. Not `db`, `extensions`, nor the settings in
  `%APPDATA%\Zed`. Check the folder names on the machine before listing them.

## AI agent caches

Listed in their own group. Only what regenerates: never conversation history,
sessions, memory, or configuration (for example `~/.claude/projects`,
`~/.claude/history.jsonl`, `settings.json`, or opencode's
`~/.local/share/opencode`).

- Claude Code plugins: `~/.claude/plugins/cache/<marketplace>/<plugin>/<version>`.
  This folder holds the installed plugins: the current version of each one is
  the `installPath` in `~/.claude/plugins/installed_plugins.json`. List every
  version with its size and mark the current one; only the others are
  candidates.
- opencode: `~/.cache/opencode` (the packages of its plugins, downloaded again
  on the next start).
- Other agents: their cache folder, when the largest folders show one.

## Old tool versions

- Node: `nvm list` (nvm-windows), `fnm list`, or `volta list all`.
- .NET: `dotnet --list-sdks` and `dotnet --list-runtimes`.
- Mark the versions a project pins (`.nvmrc`, `.node-version`, `engines` in
  `package.json`, `global.json`) and the one in use (`node -v`,
  `dotnet --version`).

## Projects

Search where the projects live (ask when unknown), not the whole disk. For each
project: its regenerable artifacts with their size, and the date of its last
commit (or the folder date when it is not a repo). Mark the projects with no
commit in more than 60 days, and the ones with a running process (see
"Forgotten processes") as in use.

```bash
find <projects-root> \( -name node_modules -o -name dist -o -name build \
  -o -name coverage -o -name .turbo -o -path '*/.nx/cache' \) -type d -prune \
  -exec du -sh {} +
find <projects-root> \( -name '*.tsbuildinfo' -o -name .eslintcache \) \
  -not -path '*/node_modules/*' -exec du -ch {} + | tail -1
git -C <project> log -1 --format=%cs
```

**pnpm**: `node_modules` shares files with the store through hard links, so its
apparent size is not what deleting it frees. GNU `du` counts each hard link once
per run, in the order of its arguments: with the store first, the second line is
what the project's `node_modules` frees for real:

```bash
du -sh "$(pnpm store path)" <project>/node_modules
```

This works in Git Bash (MSYS2) on NTFS and inside WSL. It walks the whole store,
so it takes minutes: warn first. When `du --version` is not GNU coreutils, or the
second line equals the apparent size while the store is on the same volume as
the project, report the figure as an estimate.

## Forgotten processes

- Listening ports with their process, command line, and start time:

  ```powershell
  Get-NetTCPConnection -State Listen | Select-Object LocalPort, OwningProcess -Unique |
    ForEach-Object {
      $process = Get-CimInstance Win32_Process -Filter "ProcessId = $($_.OwningProcess)"
      [pscustomobject]@{ Port = $_.LocalPort; Id = $process.ProcessId; Name = $process.Name
        Started = $process.CreationDate; Command = $process.CommandLine }
    } | Sort-Object Port
  ```

- Development processes that do not listen (watchers, `tsc -w`, test
  runners):
  `Get-CimInstance Win32_Process -Filter "Name = 'node.exe'" | Select-Object ProcessId, CreationDate, CommandLine`
  (and the same for `dotnet.exe` or `python.exe` when they apply). The paths in
  the command line tie each process to its project.
- Ports owned by `com.docker.backend` or `wslrelay` belong to containers or
  WSL: match them with `docker ps`.
- Running containers and what they use:
  `docker stats --no-stream --format '{{.Name}}\t{{.CPUPerc}}\t{{.MemUsage}}'`
  and their uptime in `docker ps`.

## Docker

- `docker system df -v`.
- Compose stacks with their config files: `docker compose ls -a --format json`.
- Every container with its compose project, origin, state, and writable layer
  size:

  ```bash
  docker ps -a -s --format \
    '{{.Names}}\t{{.Image}}\t{{.Status}}\t{{.Size}}\t{{.Label "com.docker.compose.project"}}'
  docker inspect -f \
    '{{.Name}} {{index .Config.Labels "com.docker.compose.project.working_dir"}} {{index .Config.Labels "com.docker.compose.project.config_files"}} {{.State.StartedAt}} {{.State.FinishedAt}}' \
    $(docker ps -aq)
  ```

  A container with no compose labels was started by hand with `docker run`.
- Every volume with its compose project and the container that uses it:

  ```bash
  docker volume ls --format '{{.Name}}\t{{.Label "com.docker.compose.project"}}'
  docker ps -aq | xargs -r docker inspect -f \
    '{{.Name}} {{.Config.Image}} {{range .Mounts}}{{if .Name}}{{.Name}}->{{.Destination}} {{end}}{{end}}'
  ```

  A volume that appears in `docker volume ls` and in no container is orphaned.
  Tag a volume as **data** when it holds data: a database or store image, or a
  data path such as `/var/lib/postgresql/data`, `/var/lib/mysql`,
  `/var/opt/mssql`, `/data/db`, `/data`, or a broker's log directory.
- Anonymous volumes have a 64-character hexadecimal name. An orphaned anonymous
  volume that is not empty (its size in `docker system df -v`) is marked
  **possible data of a recreated container**, not a common orphan: report its
  creation date (`docker volume inspect -f '{{.CreatedAt}}' <name>`) next to the
  containers of the same image, so the user can tell where it came from. To look
  inside, use an image already present (never pull one):
  `docker run --rm -v <name>:/v:ro <local image> ls -la /v`.
- Data inside the container: compare the data paths with the image's declared
  volumes (`docker image inspect -f '{{json .Config.Volumes}}' <image>`) and the
  container's mounts. A declared `VOLUME` always gets a volume (anonymous when
  nothing is mounted), so the data lives in the writable layer only when its
  data path is neither declared nor mounted; a writable layer much larger than
  the image's own files confirms it.
- When the Purge may be proposed, what each stack needs besides `up -d`: a
  `build:` key in its compose files (image built locally), an image whose
  reference starts with a registry host other than Docker Hub (needs
  `docker login`), and data preparation: init scripts mounted on
  `/docker-entrypoint-initdb.d`, migration or seed scripts in `package.json`
  or a `Makefile`, and the steps in the project's README. Ask about what is
  not written down (users or clients created by hand, backups to restore).

## Virtual disks

A `.vhdx` grows when something is written inside it but never shrinks on its
own, even after the files inside are deleted. Compare each file's size on C:
with the space used inside it:

- Docker Desktop: `Get-ChildItem "$env:LOCALAPPDATA\Docker\wsl" -Recurse -Filter *.vhdx`
  (`disk\docker_data.vhdx`; older versions use `data\ext4.vhdx`), against the
  totals of `docker system df`.
- Each distro's `ext4.vhdx`, under the `BasePath` of its registry entry, against
  `wsl -d <distro> -- df -h /`; `wsl -l -v` says which distros are running:

  ```powershell
  Get-ChildItem HKCU:\Software\Microsoft\Windows\CurrentVersion\Lxss |
    ForEach-Object { '{0}: {1}' -f $_.GetValue('DistributionName'), $_.GetValue('BasePath') }
  ```

## Hyper-V

Needs an admin terminal or membership in Hyper-V Administrators; skip the
section when `Get-Command Get-VM` does not answer.

- VMs with their state, and their checkpoints:
  `Get-VM | Select-Object Name, State` and `Get-VMSnapshot -VMName *`.
- Every disk some VM depends on, following each parent chain to its root
  (current disks and the disks of every checkpoint):

  ```powershell
  $disks = @(Get-VM | Get-VMHardDiskDrive) + @(Get-VMSnapshot -VMName * | Get-VMHardDiskDrive)
  $inUse = foreach ($disk in $disks) {
    $path = $disk.Path
    while ($path) { $path; $path = (Get-VHD -Path $path).ParentPath }
  }
  $inUse | Sort-Object -Unique
  ```

  A `Get-VHD` error on a parent means a broken chain: report it, propose
  nothing on that chain.
- Candidate images and disks: the `.vhdx` and `.vhd` files under
  `(Get-VMHost).VirtualHardDiskPath` and the folders found among the largest,
  minus `$inUse`. The WSL and Docker disks of the previous section are not
  candidates here.
- An `.avhdx` in no chain is reported, never a candidate: it may be an
  unfinished merge.

## Inside each distro

- apt cache: `du -sh /var/cache/apt`.
- Journal: `journalctl --disk-usage`.
- User cache: `du -sh ~/.cache`.
- Software installed by hand: `apt-mark showmanual`,
  `ls -l /usr/local/bin ~/.local/bin`.

## Slowness

- Startup programs: `Get-CimInstance Win32_StartupCommand | Select-Object Name, Command, Location`,
  and the scheduled tasks that run at logon:

  ```powershell
  Get-ScheduledTask | Where-Object { $_.State -ne 'Disabled' -and
    ($_.Triggers.CimClass.CimClassName -contains 'MSFT_TaskLogonTrigger') } |
    Select-Object TaskName, TaskPath
  ```

- Which startup entries are disabled: the values under
  `HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run`
  (and `StartupFolder`, and the same under `HKLM:`): a first byte of `02` or
  `06` means enabled, `03` or `07` disabled; for any other value, check Task
  Manager → Startup apps.
- A program **came back** when it has a disabled entry and a new enabled one
  (another name, or another place: Run, the Startup folder, a logon task), or
  when the user or a previous report says it had been removed. Mark it.
- Processes using the most CPU and RAM:
  `Get-Process | Sort-Object WorkingSet64 -Descending | Select-Object -First 10 Name, CPU, @{ n = 'MB'; e = { [math]::Round($_.WorkingSet64 / 1MB) } }`,
  and the same sorted by `CPU`. `vmmem` (or `vmmemWSL`) is WSL and Docker.
- RAM: `Get-CimInstance Win32_OperatingSystem | Select-Object TotalVisibleMemorySize, FreePhysicalMemory`.
- Disk type: `Get-PhysicalDisk | Select-Object FriendlyName, MediaType, Size`
  (SSD or HDD).

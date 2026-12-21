---
name: machine-health
version: 0.5.25
description: Disk space and slowness on the developer machine - read-only diagnosis, a proposal table with what each action frees, its risk and whether it can be undone, and execution of one approved action at a time. Reference machine is Windows 11 with Docker Desktop on WSL2. Load only when the user asks for it or to answer a low disk space warning.
---

# Machine Health

Recover disk space and speed on the developer machine in three phases:
diagnosis, proposal, and execution with the user's approval.

Use it only when the user asks for it, or to answer a low disk space warning
(the session-start hook or the check in `working-agreements`, "Machine
health"). Never start it on your own initiative: suggest it and wait.

The reference machine is Windows 11 with Docker Desktop (WSL2 backend) and WSL2
running Ubuntu 24.04. On Linux or macOS run the same phases with the system
equivalents (see "Linux and macOS").

## Fixed rules

- Nothing is deleted, uninstalled, disabled, or reconfigured until you have
  shown what it is, how much it frees, the risk, and whether it can be undone,
  and the user approved **that** action. Approving one action does not approve
  the next.
- Never touch OneDrive or synced company folders, software managed by IT
  (antivirus, VPN, management agents), or security settings. They may appear in
  the diagnosis; they never appear in the proposal.
- Do not install software to do the cleanup, Docker images included. Backups use
  what is already there (`docker cp`, the database's own dump tool through
  `docker exec`).
- Say beforehand when a step needs an admin terminal, Docker closed, or a
  reboot.
- Before proposing to remove anything from a WSL distro, ask which tools the
  user wants to keep (for example `kubectl`, `kind`, `k3d`, `ansible`).

## 1. Diagnosis (read-only)

Run the PowerShell commands in PowerShell and the rest in bash or inside the
distro. Warn before the scans that take minutes (the top folders and files of
C:). Report sizes in GB.

**Windows**

- Free space per disk: `Get-Volume | Where-Object DriveLetter`.
- The 20 largest folders of C:: measure the top-level folders, then go down into
  the largest ones (usually the user profile and `AppData\Local`) until 20 are
  listed. Skip reparse points so junctions are not counted twice:

  ```powershell
  Get-ChildItem C:\ -Directory -Force -Attributes !ReparsePoint -ErrorAction SilentlyContinue |
    ForEach-Object {
      $bytes = (Get-ChildItem $_.FullName -Recurse -File -Force -ErrorAction SilentlyContinue |
        Measure-Object Length -Sum).Sum
      [pscustomobject]@{ Path = $_.FullName; GB = [math]::Round($bytes / 1GB, 1) }
    } | Sort-Object GB -Descending
  ```

- The 20 largest files of C::

  ```powershell
  Get-ChildItem C:\ -Recurse -File -Force -ErrorAction SilentlyContinue |
    Sort-Object Length -Descending | Select-Object -First 20 FullName,
      @{ n = 'GB'; e = { [math]::Round($_.Length / 1GB, 2) } }
  ```

- Temporary files (`$env:TEMP`, `C:\Windows\Temp`), the Recycle Bin
  (`C:\$Recycle.Bin`), the Windows Update cache
  (`C:\Windows\SoftwareDistribution\Download`), and `Downloads`.
- Package caches, located with `npm config get cache`, `pnpm store path`,
  `yarn cache dir`, `dotnet nuget locals all --list`, and `pip cache dir`; only
  for the tools that exist.
- `node_modules` per project, with the date of the project's last change (last
  commit, or the folder date when it is not a repo). Search where the projects
  live (ask when unknown), not the whole disk:

  ```bash
  find <projects-root> -type d -name node_modules -prune -exec du -sh {} +
  git -C <project> log -1 --format=%cs
  ```

- `hiberfil.sys` and `pagefile.sys`: `Get-ChildItem C:\ -Force -Filter *.sys`.
- `%USERPROFILE%\.wslconfig`, if it exists.

**Docker**

- `docker system df -v`.
- Every volume with the container that uses it. Tag a volume as **data** when
  it holds data: a database or store image, or a data path such as
  `/var/lib/postgresql/data`, `/var/lib/mysql`, `/var/opt/mssql`, `/data/db`, or
  `/data`:

  ```bash
  docker ps -aq | xargs -r docker inspect -f \
    '{{.Name}} {{.Config.Image}} {{range .Mounts}}{{if .Name}}{{.Name}}->{{.Destination}} {{end}}{{end}}'
  ```

  A volume that appears in `docker volume ls` and in no container is orphaned.

**Virtual disks**

A `.vhdx` grows when something is written inside it but never shrinks on its
own, even after the files inside are deleted. Compare each file's size on C:
with the space used inside it:

- Docker Desktop: `Get-ChildItem "$env:LOCALAPPDATA\Docker\wsl" -Recurse -Filter *.vhdx`
  (`disk\docker_data.vhdx`; older versions use `data\ext4.vhdx`), against the
  totals of `docker system df`.
- Each distro's `ext4.vhdx`, under the `BasePath` of its registry entry, against
  `wsl -d <distro> -- df -h /`:

  ```powershell
  Get-ChildItem HKCU:\Software\Microsoft\Windows\CurrentVersion\Lxss |
    ForEach-Object { '{0}: {1}' -f $_.GetValue('DistributionName'), $_.GetValue('BasePath') }
  ```

**Inside each distro**

- apt cache: `du -sh /var/cache/apt`.
- Journal: `journalctl --disk-usage`.
- User cache: `du -sh ~/.cache`.
- Software installed by hand: `apt-mark showmanual`,
  `ls -l /usr/local/bin ~/.local/bin`.

**Slowness**

- Startup programs: `Get-CimInstance Win32_StartupCommand | Select-Object Name, Command, Location`
  (Task Manager → Startup apps shows which are enabled).
- Processes using the most CPU and RAM:
  `Get-Process | Sort-Object WorkingSet64 -Descending | Select-Object -First 10 Name, CPU, @{ n = 'MB'; e = { [math]::Round($_.WorkingSet64 / 1MB) } }`,
  and the same sorted by `CPU`. `vmmem` (or `vmmemWSL`) is WSL and Docker.
- RAM: `Get-CimInstance Win32_OperatingSystem | Select-Object TotalVisibleMemorySize, FreePhysicalMemory`.
- Disk type: `Get-PhysicalDisk | Select-Object FriendlyName, MediaType, Size`
  (SSD or HDD).

## 2. Proposal

One table, ordered from most benefit and least risk to least:

| Action | Frees | Risk | Reversible | Needs |
| ------ | ----- | ---- | ---------- | ----- |

`Needs` says admin terminal, Docker closed, a reboot, or a step the user does
in a window. Group together the actions that need Docker closed, so it closes
once. Stop after the table and wait for the user to choose.

What the proposal covers when the diagnosis finds it:

- **Docker prunes** (`docker builder prune`, `docker image prune`,
  `docker container prune`, `docker volume prune` for orphaned volumes): they
  free space inside `docker_data.vhdx`, not on C:. C: gets it back only after the
  compaction below.
- **Docker Desktop Purge data**: empties all of `docker_data.vhdx`, volumes with
  data included (local databases too). List the **data** volumes first and offer
  a backup of each (`docker cp`, or a dump through `docker exec`) before
  proposing it.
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

- **Keeping it from happening again**: sparse virtual disks give the space back
  on their own. `sparseVhd=true` under `[experimental]` in `.wslconfig` applies
  to new distros; `wsl --manage <distro> --set-sparse true` (after
  `wsl --shutdown`) converts an existing one. They apply to registered distros; for
  Docker's disk, prune regularly and compact.
- **Package caches**: `npm cache clean --force`, `pnpm store prune`,
  `yarn cache clean`, `dotnet nuget locals all --clear`, `pip cache purge`. Low risk; the
  cost is downloading again.
- **`node_modules` of stale projects**: reversible with an install.
- **Windows**: temporary files, the Recycle Bin (not reversible), and the
  Windows Update cache through Settings → System → Storage → Temporary files.
- **Startup programs**: disable them in Task Manager → Startup apps
  (reversible), except the ones managed by IT.
- **WSL**: `sudo apt clean`, `sudo journalctl --vacuum-time=7d`, parts of
  `~/.cache`, and software installed by hand, only after the question about
  which tools to keep.
- **Slowness from `vmmem`**: a `memory=` limit under `[wsl2]` in `.wslconfig`
  (reversible, needs `wsl --shutdown`).
- **Hibernation** (`powercfg /hibernate off`, admin, frees `hiberfil.sys`): only
  when the user asks for it. The pagefile is never touched.

## 3. Execution

- One approved action at a time. Measure the free space before and after each
  one (`[math]::Round((Get-PSDrive C).Free / 1GB, 1)`) and report what it
  freed.
- When the user has to do something (a step in a window, closing Docker,
  rebooting), give the exact steps and wait until they confirm they did **that
  action**. Closing Docker is not the Purge: for the Purge the steps are Docker
  Desktop → Troubleshoot (the bug icon) → Clean / Purge data → select WSL 2 →
  Delete, and the confirmation is that this step was done.
- If an action fails, or frees much less than expected, stop and tell the user
  before the next one.
- At the end, the free space before and after the whole pass.

## Linux and macOS

The same phases and rules, with the system's tools: `df -h`, `du -xh -d 1`
from `/` and `$HOME`, `~/.cache` (macOS: `~/Library/Caches`), `journalctl` on
Linux, and the same `docker` commands. On macOS, Docker Desktop keeps its disk
in `Docker.raw` under `~/Library/Containers/com.docker.docker/Data/vms/0/data/`;
compare its size on disk (`du -h`) with `docker system df`.

## Expected output

1. The diagnosis report, by section.
2. The proposal table, and a stop until the user chooses.
3. Per approved action: what was done and how much it freed; at the end, the
   free space before and after.

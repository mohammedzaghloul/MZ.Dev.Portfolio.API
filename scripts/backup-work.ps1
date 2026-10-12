<#
.SYNOPSIS
    Backs up the CV Builder worktree: a git bundle plus a source zip.

.DESCRIPTION
    Writes both artefacts into H:\All-Project\_backup with a timestamp in the
    name. Nothing is ever deleted, moved or overwritten - each run produces new
    files and leaves every previous backup in place. Restoring is always a
    deliberate act the developer performs by hand.

    The zip excludes the build output folders (node_modules, bin, obj, .angular,
    dist) because they are large and fully reproducible from the bundle.

.PARAMETER Path
    Worktree to back up. Defaults to the repository this script lives in.

.PARAMETER Destination
    Where to write the backup. Created if missing. Never emptied.

.EXAMPLE
    .\scripts\backup-work.ps1
    .\scripts\backup-work.ps1 -Destination D:\Backups
#>
[CmdletBinding()]
param(
    [string]$Path,
    [string]$Destination = 'H:\All-Project\_backup'
)

$ErrorActionPreference = 'Stop'

# Resolved in the body rather than as a parameter default: $PSScriptRoot is not
# reliably populated while the param block itself is being evaluated.
if (-not $Path) {
    $scriptDir = if ($PSScriptRoot) { $PSScriptRoot } else { Split-Path -Parent $MyInvocation.MyCommand.Path }
    $Path = Split-Path -Parent $scriptDir
}

if (-not (Test-Path -LiteralPath $Path)) {
    throw "Worktree not found: $Path"
}

if (-not (Test-Path -LiteralPath $Destination)) {
    New-Item -ItemType Directory -Path $Destination -Force | Out-Null
    Write-Host "Created backup folder: $Destination"
}

$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$repoName = Split-Path -Leaf $Path

Write-Host "Backing up: $Path"
Write-Host "Into:       $Destination"
Write-Host ''

$results = @()

# ---------------------------------------------------------------- bundle ----
# The bundle carries the full history of every ref, so a clone from it can
# recover any commit even if the working tree is lost.
$bundlePath = Join-Path $Destination "cv-builder-$stamp.bundle"

Write-Host "[1/2] git bundle (full history, all refs)"
try {
    Push-Location $Path
    & git bundle create $bundlePath --all 2>&1 | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "git bundle exited with $LASTEXITCODE" }
    Pop-Location

    $sizeMb = [math]::Round((Get-Item $bundlePath).Length / 1MB, 1)
    Write-Host "      OK  $bundlePath ($sizeMb MB)"
    $results += [pscustomobject]@{ Artifact = 'bundle'; Path = $bundlePath; Ok = $true }
}
catch {
    if ((Get-Location).Path -eq $Path) { Pop-Location }
    Write-Host "      FAILED: $($_.Exception.Message)"
    $results += [pscustomobject]@{ Artifact = 'bundle'; Path = $bundlePath; Ok = $false }
}

# ------------------------------------------------------------------- zip ----
# A plain source snapshot, readable without git.
#
# Compress-Archive cannot exclude folders, so the exclusion list is applied to
# the file selection instead. Build output is reproducible, so skipping it costs
# nothing but keeps the archive small enough to actually be usable.
$zipPath = Join-Path $Destination "cv-builder-$stamp.zip"

Write-Host "[2/2] source zip (no build output)"
try {
    $excluded = @(
        'node_modules', '.angular', 'dist', 'bin', 'obj',
        '.git', 'test-results', 'playwright-report'
    )

    $files = Get-ChildItem -LiteralPath $Path -Recurse -File -Force -ErrorAction SilentlyContinue |
        Where-Object {
            $relative = $_.FullName.Substring($Path.Length).TrimStart('\')
            $segments = $relative -split '\\'

            # Excluded when ANY path segment matches, so a nested
            # src/foo/node_modules is caught as well as a top-level one.
            -not ($segments | Where-Object { $excluded -contains $_ })
        }

    Write-Host "      $($files.Count) files selected"

    if (Test-Path -LiteralPath $zipPath) {
        # Timestamp collision: keep the earlier backup, write a suffixed one.
        $zipPath = Join-Path $Destination "cv-builder-$stamp-2.zip"
    }

    $files | Compress-Archive -DestinationPath $zipPath -CompressionLevel Optimal

    $sizeMb = [math]::Round((Get-Item $zipPath).Length / 1MB, 1)
    Write-Host "      OK  $zipPath ($sizeMb MB)"
    $results += [pscustomobject]@{ Artifact = 'zip'; Path = $zipPath; Ok = $true }
}
catch {
    Write-Host "      FAILED: $($_.Exception.Message)"
    $results += [pscustomobject]@{ Artifact = 'zip'; Path = $zipPath; Ok = $false }
}

# ---------------------------------------------------------------- report ----
Write-Host ''
Write-Host 'Backups in' $Destination ':'
Get-ChildItem -LiteralPath $Destination -Filter 'cv-builder-*' |
    Sort-Object LastWriteTime -Descending |
    Select-Object -First 6 |
    ForEach-Object { Write-Host ("  {0}  {1,8} MB" -f $_.Name, [math]::Round($_.Length / 1MB, 1)) }

$failed = $results | Where-Object { -not $_.Ok }
if ($failed) {
    Write-Host ''
    Write-Warning 'One or more backup artefacts failed. Nothing was deleted.'
    exit 1
}

Write-Host ''
Write-Host 'Done. Nothing was deleted.'
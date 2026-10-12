[CmdletBinding()]
param(
    [string]$ApiConnectionName = 'MyDatabase_cvtest',
    [string]$FrontendUrl = 'http://localhost:4301',
    [string]$ApiUrl = 'http://localhost:5290/api',
    [switch]$SkipE2E
)

$ErrorActionPreference = 'Continue'
$ProgressPreference = 'SilentlyContinue'
$repoRoot = Split-Path -Parent $PSScriptRoot
$frontend = Join-Path $repoRoot 'Frontend'
$backend = Join-Path $repoRoot 'backend'
$testResults = Join-Path $frontend 'e2e\test-results'
$shots = Join-Path $frontend 'e2e\screenshots'
$results = [System.Collections.Generic.List[object]]::new()

function Add-Step([string]$Name, [string]$Result, [string]$Detail) {
    $results.Add([pscustomobject]@{ Step = $Name; Result = $Result; Detail = $Detail })
    Write-Host ("  [{0}] {1} - {2}" -f $Result, $Name, $Detail) -ForegroundColor $(if ($Result -eq 'PASS') { 'Green' } elseif ($Result -eq 'SKIP') { 'Yellow' } else { 'Red' })
}

# The test database is derived from the configured development database name.
# These checks happen before builds, SQL, server startup, or any cleanup.
if ($ApiConnectionName -notmatch '^[A-Za-z0-9_]+_cvtest$') { throw 'API connection name must end in _cvtest.' }
if ($FrontendUrl -cne 'http://localhost:4301' -or $ApiUrl -cne 'http://localhost:5290/api') {
    throw 'verify-cv refuses URLs other than the isolated frontend :4301 and API :5290 test instances.'
}
$settings = Get-Content -LiteralPath (Join-Path $backend 'Link.Dev.Portfolio.Api\appsettings.Development.json') -Raw | ConvertFrom-Json
$dbBase = [regex]::Match($settings.ConnectionStrings.DefaultConnection, 'Database=([^;]+)').Groups[1].Value
if ($ApiConnectionName -cne ($dbBase + '_cvtest')) {
    throw 'Test database must be the configured development database name with _cvtest appended.'
}

$email = $env:E2E_EMAIL
$password = $env:E2E_PASSWORD
if (-not $email) { $email = 'e2e+' + (Get-Date -Format 'yyyyMMddHHmmss') + '-' + [guid]::NewGuid().ToString('N').Substring(0,8) + '@example.test' }
if (-not $password) {
    $bytes = New-Object byte[] 24
    $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    $rng.GetBytes($bytes)
    $rng.Dispose()
    $password = 'E2e!' + [Convert]::ToBase64String($bytes).Replace('+','A').Replace('/','B').TrimEnd('=') + '9a'
}
if ($email -notmatch '^e2e\+[A-Za-z0-9-]+@example\.test$' -or $password.Length -lt 12) {
    throw 'E2E_EMAIL must be e2e+<timestamp>@example.test and E2E_PASSWORD must contain at least 12 characters.'
}
$env:E2E_EMAIL = $email
$env:E2E_PASSWORD = $password

$buildRoot = Join-Path $env:TEMP ('cv-verify-build-' + [guid]::NewGuid().ToString('N') + '\')
New-Item -ItemType Directory -Path $buildRoot -Force | Out-Null

Write-Host '1. Backend build (isolated output folder)'
$buildOut = & dotnet build (Join-Path $backend 'Link.Dev.Portfolio.Api.slnx') --nologo --no-restore "-p:BaseOutputPath=$buildRoot" 2>&1
$buildExit = $LASTEXITCODE
Add-Step 'backend build' $(if ($buildExit -eq 0) { 'PASS' } else { 'FAIL' }) $(if ($buildExit -eq 0) { 'separate Temp output; running APIs untouched' } else { ($buildOut | Select-Object -Last 3) -join ' | ' })

Write-Host '2. Backend unit tests'
$backendTestOut = & dotnet test (Join-Path $backend 'Link.Dev.Portfolio.Api.slnx') --no-build --no-restore --nologo "-p:BaseOutputPath=$buildRoot" 2>&1
$backendTestExit = $LASTEXITCODE
$backendTestSummary = [regex]::Match(($backendTestOut -join "`n"), 'Passed:\s*(\d+),\s*Failed:\s*(\d+),\s*Skipped:\s*(\d+)')
$backendTestDetail = if ($backendTestSummary.Success) { "$($backendTestSummary.Groups[1].Value) passed, $($backendTestSummary.Groups[2].Value) failed, $($backendTestSummary.Groups[3].Value) skipped" } else { ($backendTestOut | Select-Object -Last 3) -join ' | ' }
Add-Step 'backend tests' $(if ($backendTestExit -eq 0) { 'PASS' } else { 'FAIL' }) $backendTestDetail

Push-Location $frontend
try {
    Write-Host '3. Frontend unit tests'
    $unitOut = & npx ng test --watch=false 2>&1
    $unitExit = $LASTEXITCODE
    Add-Step 'frontend tests' $(if ($unitExit -eq 0) { 'PASS' } else { 'FAIL' }) $(if ($unitExit -eq 0) { 'ng test --watch=false' } else { ($unitOut | Select-Object -Last 4) -join ' | ' })

    Write-Host '4. Frontend E2E-configured build'
    $buildFrontOut = & npx ng build --configuration e2e 2>&1
    $buildFrontExit = $LASTEXITCODE
    Add-Step 'frontend build' $(if ($buildFrontExit -eq 0) { 'PASS' } else { 'FAIL' }) $(if ($buildFrontExit -eq 0) { 'ng build --configuration e2e' } else { ($buildFrontOut | Select-Object -Last 4) -join ' | ' })
} finally { Pop-Location }

$apiPid = 0
$frontendPid = 0
$cleanupStatus = 'NOT RUN'
$e2eResult = 'FAIL'
$e2eDetail = 'Provisioning did not complete.'
if ($SkipE2E) {
    $e2eResult = 'SKIP'
    $e2eDetail = 'skipped by -SkipE2E'
} elseif ($buildExit -ne 0 -or $backendTestExit -ne 0 -or $unitExit -ne 0 -or $buildFrontExit -ne 0) {
    $e2eResult = 'SKIP'
    $e2eDetail = 'not run because a build or unit-test step failed'
} else {
    Write-Host '5. Isolated API, database and browser end-to-end run'
    $provisionOutput = [System.Collections.Generic.List[object]]::new()
    $provisionExit = 0
    try {
        & (Join-Path $PSScriptRoot 'cv-e2e-provision.ps1') `
            -ConnectionName $ApiConnectionName -FrontendUrl $FrontendUrl -ApiUrl $ApiUrl 2>&1 |
            ForEach-Object { $provisionOutput.Add($_) }
    } catch {
        $provisionExit = 1
        $provisionOutput.Add($_.Exception.Message)
    }
    $provisionText = $provisionOutput -join "`n"
    if ($provisionText -match 'E2E_USER_ID=(\S+)') { $userId = $Matches[1] }
    if ($provisionText -match 'API_PID=(\d+)') { $apiPid = [int]$Matches[1] }
    if ($provisionText -match 'FRONTEND_PID=(\d+)') { $frontendPid = [int]$Matches[1] }

    if ($provisionExit -ne 0 -or -not $userId) {
        $e2eResult = 'FAIL'
        $e2eDetail = 'Isolated environment provisioning or real test-user login failed.'
        Write-Host ($provisionOutput | Select-Object -Last 12)
    } else {
        $env:E2E_BASE_URL = $FrontendUrl
        $env:E2E_API_URL = $ApiUrl
        $env:E2E_DB_NAME = $ApiConnectionName
        $env:E2E_USER_ID = $userId
        Push-Location $frontend
        try {
            $pwOut = & npx playwright test --reporter=list 2>&1
            $pwExit = $LASTEXITCODE
        } finally { Pop-Location }
        $summary = [regex]::Match(($pwOut -join "`n"), '(\d+)\s+passed')
        $failed = [regex]::Match(($pwOut -join "`n"), '(\d+)\s+failed')
        $e2eResult = if ($pwExit -eq 0) { 'PASS' } else { 'FAIL' }
        $e2eDetail = "$($summary.Value) $($failed.Value)"
        if ($pwExit -ne 0) { Write-Host ($pwOut | Select-Object -Last 20) }
    }

    # Destructive cleanup is allowed only after the helper verifies both the live
    # API safety endpoint and SELECT DB_NAME() against the exact *_cvtest target.
    if ($userId -and $email) {
        $env:E2E_EMAIL = $email
        $cleanupOutput = & powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $PSScriptRoot 'cv-e2e-provision.ps1') `
            -ConnectionName $ApiConnectionName -FrontendUrl $FrontendUrl -ApiUrl $ApiUrl -CleanupOnly -E2EEmail $email 2>&1
        $cleanupExit = $LASTEXITCODE
        $cleanupStatus = if ($cleanupExit -eq 0) { 'PASS' } else { 'FAIL' }
        Write-Host ($cleanupOutput | Select-Object -Last 4)
    } else { $cleanupStatus = 'SKIP - no verified test-user provisioned' }

    foreach ($entry in @(@{ Id = $apiPid; Kind = 'api' }, @{ Id = $frontendPid; Kind = 'frontend' })) {
        if ($entry.Id -le 0) { continue }
        $proc = Get-CimInstance Win32_Process -Filter "ProcessId = $($entry.Id)" -ErrorAction SilentlyContinue
        $isOwned = if ($entry.Kind -eq 'api') {
            $proc -and $proc.Name -eq 'dotnet.exe' -and $proc.CommandLine -match 'cv-e2e-publish-' -and $proc.CommandLine -match 'Link.Dev.Portfolio.Api.dll'
        } else {
            $proc -and $proc.Name -eq 'node.exe' -and $proc.CommandLine -match 'node_modules\\@angular\\cli\\bin\\ng.js' -and $proc.CommandLine -match '4301'
        }
        if ($isOwned) { Stop-Process -Id $entry.Id -Force -ErrorAction SilentlyContinue }
    }
}
Add-Step 'playwright e2e' $e2eResult $e2eDetail
Add-Step 'isolated test data cleanup' $(if ($cleanupStatus -eq 'PASS') { 'PASS' } elseif ($cleanupStatus -eq 'NOT RUN') { 'SKIP' } else { 'FAIL' }) $cleanupStatus

Write-Host "`nScreenshots: $shots"
$results | Format-Table -AutoSize
if (@($results | Where-Object Result -eq 'FAIL').Count -gt 0 -or @($results | Where-Object Result -eq 'SKIP').Count -gt 0) { exit 1 }
exit 0

[CmdletBinding()]
param(
    [string]$ConnectionName = 'MyDatabase_cvtest',
    [string]$FrontendUrl = 'http://localhost:4301',
    [string]$ApiUrl = 'http://localhost:5290/api',
    [string]$E2EEmail,
    [string]$E2EPassword,
    [switch]$CleanupOnly
)

$ErrorActionPreference = 'Stop'
$repoRoot = Split-Path -Parent $PSScriptRoot
$backend = Join-Path $repoRoot 'backend'
$frontend = Join-Path $repoRoot 'Frontend'
$apiOrigin = 'http://localhost:5290'
$E2EEmail = if ($E2EEmail) { $E2EEmail } else { $env:E2E_EMAIL }
$E2EPassword = if ($E2EPassword) { $E2EPassword } else { $env:E2E_PASSWORD }
$testConnection = "Server=.;Database=$ConnectionName;Trusted_Connection=True;TrustServerCertificate=True;Encrypt=False;MultipleActiveResultSets=True"

function Assert-TestTarget {
    if ($ConnectionName -notmatch '^[A-Za-z0-9_]+_cvtest$') {
        throw 'Refusing any database name that does not end in _cvtest.'
    }
    if ($FrontendUrl -cne 'http://localhost:4301' -or $ApiUrl -cne 'http://localhost:5290/api') {
        throw 'Refusing any frontend or API URL other than the dedicated localhost test instances.'
    }
}

function Assert-ApiSafety {
    Assert-TestTarget
    $identity = Invoke-RestMethod -Method Get -Uri "$ApiUrl/e2e/safety" -TimeoutSec 5
    if ($identity.testMode -ne $true -or $identity.database -cne $ConnectionName -or
        [int]$identity.apiPort -ne 5290 -or $identity.demoDataEnabled -ne $false) {
        throw 'The active API did not prove it is the expected isolated test instance.'
    }
    $sql = New-Object System.Data.SqlClient.SqlConnection $testConnection
    try {
        $sql.Open()
        $cmd = $sql.CreateCommand()
        $cmd.CommandText = 'SELECT DB_NAME()'
        $actual = [string]$cmd.ExecuteScalar()
        if ($actual -cne $ConnectionName -or $actual -notmatch '_cvtest$') {
            throw 'SQL connection did not resolve to the requested _cvtest database.'
        }
    } finally {
        $sql.Dispose()
    }
}

Assert-TestTarget

if ($CleanupOnly) {
    Assert-ApiSafety
    if ($E2EEmail -notmatch '^e2e\+[A-Za-z0-9-]+@example\.test$') {
        throw 'Cleanup requires the unique e2e+...@example.test marker email.'
    }

    Add-Type -AssemblyName System.Data
    $sql = New-Object System.Data.SqlClient.SqlConnection $testConnection
    $sql.Open()
    $transaction = $sql.BeginTransaction()
    try {
        $find = $sql.CreateCommand()
        $find.Transaction = $transaction
        $find.CommandText = 'SELECT Id FROM dbo.AspNetUsers WHERE Email = @email'
        $null = $find.Parameters.AddWithValue('@email', $E2EEmail.ToLowerInvariant())
        $userId = $find.ExecuteScalar()
        if ($null -ne $userId -and $userId -ne [DBNull]::Value) {
            foreach ($table in @('CvExperiences', 'CvEducations', 'CvSkills', 'CvProjects', 'CvLanguages',
                                 'CvCertificates', 'CvInternships', 'CvCourses', 'CvSoftSkills', 'CvOrganisations',
                                 'CvPublications', 'CvReferences', 'CvCustomItems')) {
                $delete = $sql.CreateCommand()
                $delete.Transaction = $transaction
                $delete.CommandText = "DELETE FROM dbo.[$table] WHERE CvProfileId IN (SELECT Id FROM dbo.CvProfiles WHERE UserId = @userId)"
                $null = $delete.Parameters.AddWithValue('@userId', [string]$userId)
                $null = $delete.ExecuteNonQuery()
            }

            $deleteCvs = $sql.CreateCommand()
            $deleteCvs.Transaction = $transaction
            $deleteCvs.CommandText = 'DELETE FROM dbo.CvProfiles WHERE UserId = @userId'
            $null = $deleteCvs.Parameters.AddWithValue('@userId', [string]$userId)
            $cvCount = $deleteCvs.ExecuteNonQuery()

            foreach ($table in @('AspNetUserClaims', 'AspNetUserLogins', 'AspNetUserRoles', 'AspNetUserTokens')) {
                $delete = $sql.CreateCommand()
                $delete.Transaction = $transaction
                $delete.CommandText = "DELETE FROM dbo.[$table] WHERE UserId = @userId"
                $null = $delete.Parameters.AddWithValue('@userId', [string]$userId)
                $null = $delete.ExecuteNonQuery()
            }

            $deleteUser = $sql.CreateCommand()
            $deleteUser.Transaction = $transaction
            $deleteUser.CommandText = 'DELETE FROM dbo.AspNetUsers WHERE Id = @userId AND Email = @email'
            $null = $deleteUser.Parameters.AddWithValue('@userId', [string]$userId)
            $null = $deleteUser.Parameters.AddWithValue('@email', $E2EEmail.ToLowerInvariant())
            $userCount = $deleteUser.ExecuteNonQuery()
            if ($userCount -ne 1) { throw 'Expected to remove exactly the uniquely marked E2E user.' }
        } else {
            $cvCount = 0
            $userCount = 0
        }
        $transaction.Commit()
        Write-Host "Cleanup PASS: removed $cvCount CV row(s) and $userCount uniquely marked E2E user row(s) from $ConnectionName."
    } catch {
        $transaction.Rollback()
        throw
    } finally {
        $transaction.Dispose()
        $sql.Dispose()
    }
    exit 0
}

if ($E2EEmail -notmatch '^e2e\+[A-Za-z0-9-]+@example\.test$' -or -not $E2EPassword) {
    throw 'Provisioning requires E2E_EMAIL=e2e+<timestamp>@example.test and E2E_PASSWORD in process memory.'
}
if ((Get-NetTCPConnection -LocalPort 5290,4301 -State Listen -ErrorAction SilentlyContinue).Count -gt 0) {
    throw 'Port 5290 or 4301 is already in use; refusing to reuse or stop an existing service.'
}

# Only create the validated test database; never connect to the default database here.
$createSql = "IF DB_ID(N'$ConnectionName') IS NULL CREATE DATABASE [$ConnectionName];"
& sqlcmd -S . -d master -b -Q $createSql | Out-Null
if ($LASTEXITCODE -ne 0) { throw 'Could not create the isolated test database.' }

$sql = New-Object System.Data.SqlClient.SqlConnection $testConnection
try {
    $sql.Open()
    $cmd = $sql.CreateCommand()
    $cmd.CommandText = 'SELECT DB_NAME()'
    if ([string]$cmd.ExecuteScalar() -cne $ConnectionName) { throw 'SQL target preflight failed.' }
} finally { $sql.Dispose() }

$buildRoot = Join-Path $env:TEMP ('cv-e2e-build-' + [guid]::NewGuid().ToString('N') + '\')
$publishRoot = Join-Path $env:TEMP ('cv-e2e-publish-' + [guid]::NewGuid().ToString('N'))
$apiLog = Join-Path $env:TEMP 'portfolio-cvtest-api.log'
$apiErr = Join-Path $env:TEMP 'portfolio-cvtest-api.err'
$frontendLog = Join-Path $env:TEMP 'portfolio-cvtest-angular.log'
$frontendErr = Join-Path $env:TEMP 'portfolio-cvtest-angular.err'

# Migration connection is explicit and revalidated against this script's allow-list.
$oldConnection = $env:ConnectionStrings__DefaultConnection
try {
    $env:ConnectionStrings__DefaultConnection = $testConnection
    Push-Location $backend
    $migrationOutput = & dotnet ef database update `
        --project 'Link.Dev.Portfolio.DAL\Link.Dev.Portfolio.DAL.csproj' `
        --startup-project 'Link.Dev.Portfolio.Api\Link.Dev.Portfolio.Api.csproj' `
        --context ApplicationDbContext --connection $testConnection `
        --no-build 2>&1
    $migrationExit = $LASTEXITCODE
    Pop-Location
    if ($migrationExit -ne 0) {
        Write-Host ($migrationOutput | Select-Object -Last 20)
        throw 'Migration failed for the isolated test database.'
    }
} finally {
    if ($null -eq $oldConnection) { Remove-Item Env:ConnectionStrings__DefaultConnection -ErrorAction SilentlyContinue }
    else { $env:ConnectionStrings__DefaultConnection = $oldConnection }
}

$apiProject = Join-Path $backend 'Link.Dev.Portfolio.Api\Link.Dev.Portfolio.Api.csproj'
$playwrightCache = Join-Path $env:LOCALAPPDATA 'ms-playwright'
$pdfChrome = Get-ChildItem -Path $playwrightCache -Filter 'chrome.exe' -File -Recurse -ErrorAction SilentlyContinue |
    Sort-Object LastWriteTime -Descending | Select-Object -First 1
if (-not $pdfChrome) {
    throw 'Could not find the installed Playwright Chromium executable for isolated PDF verification.'
}
& dotnet publish $apiProject --configuration Debug --no-restore --output $publishRoot `
    "-p:BaseOutputPath=$buildRoot" --nologo | Out-Null
if ($LASTEXITCODE -ne 0) { throw 'Publishing API to a separate output folder failed.' }
$apiDll = Join-Path $publishRoot 'Link.Dev.Portfolio.Api.dll'
if (-not (Test-Path -LiteralPath $apiDll)) { throw 'The isolated API output was not produced.' }

$saved = @{}
$envNames = @('ASPNETCORE_ENVIRONMENT', 'ASPNETCORE_URLS', 'ConnectionStrings__DefaultConnection',
    'PORTFOLIO_ENABLE_DEMO_DATA', 'E2E_TEST_MODE', 'E2E_TEST_DB_NAME', 'E2E_API_PORT', 'Cors__Origins__5',
    'Pdf__AppBaseUrl', 'Pdf__ExecutablePath', 'RateLimit__AuthPermitLimit',
    'RateLimit__UploadPermitLimit', 'RateLimit__WritePermitLimit',
    'Twilio__AccountSID', 'Twilio__AuthToken', 'Twilio__WhatsAppFrom', 'Twilio__ContentSid',
    'EmailSettings__Host', 'EmailSettings__Username', 'EmailSettings__Password')
foreach ($name in $envNames) { $saved[$name] = [Environment]::GetEnvironmentVariable($name, 'Process') }
try {
    $env:ASPNETCORE_ENVIRONMENT = 'Development'
    $env:ASPNETCORE_URLS = $apiOrigin
    $env:ConnectionStrings__DefaultConnection = $testConnection
    $env:PORTFOLIO_ENABLE_DEMO_DATA = 'false'
    $env:E2E_TEST_MODE = 'true'
    $env:E2E_TEST_DB_NAME = $ConnectionName
    $env:E2E_API_PORT = '5290'
    $env:Cors__Origins__5 = 'http://localhost:4301'
    $env:Pdf__AppBaseUrl = $FrontendUrl.TrimEnd('/')
    $env:Pdf__ExecutablePath = $pdfChrome.FullName
    # Every browser request in this harness arrives from 127.0.0.1, so the
    # per-IP buckets are one shared bucket for a single synthetic visitor
    # rather than the spread of real callers the shipped ceilings assume.
    # The suite walks every test through a real form login, so the auth
    # ceiling has to cover the whole run. Only this isolated API sees these
    # values; the shipped defaults stay in effect everywhere else.
    $env:RateLimit__AuthPermitLimit = '1000'
    $env:RateLimit__UploadPermitLimit = '1000'
    $env:RateLimit__WritePermitLimit = '1000'
    # Keep the test account login local; never send a real OTP or email.
    $env:Twilio__AccountSID = ''
    $env:Twilio__AuthToken = ''
    $env:Twilio__WhatsAppFrom = ''
    $env:Twilio__ContentSid = ''
    $env:EmailSettings__Host = ''
    $env:EmailSettings__Username = ''
    $env:EmailSettings__Password = ''
    $apiProc = Start-Process -FilePath (Get-Command dotnet).Source `
        -ArgumentList @("`"$apiDll`"", '--urls', $apiOrigin) -WorkingDirectory (Split-Path -Parent $apiProject) `
        -PassThru -WindowStyle Hidden -RedirectStandardOutput $apiLog -RedirectStandardError $apiErr
    Write-Output "API_PID=$($apiProc.Id)"

    $ng = Join-Path $frontend 'node_modules\@angular\cli\bin\ng.js'
    if (-not (Test-Path -LiteralPath $ng)) { throw 'Angular CLI is not installed in Frontend/node_modules.' }
    $node = (Get-Command node).Source
    $ngProc = Start-Process -FilePath $node -ArgumentList @("`"$ng`"", 'serve', '--configuration=e2e', '--host=localhost', '--port=4301') `
        -WorkingDirectory $frontend -PassThru -WindowStyle Hidden `
        -RedirectStandardOutput $frontendLog -RedirectStandardError $frontendErr
    Write-Output "FRONTEND_PID=$($ngProc.Id)"
} finally {
    foreach ($name in $envNames) {
        if ($null -eq $saved[$name]) { Remove-Item "Env:$name" -ErrorAction SilentlyContinue }
        else { [Environment]::SetEnvironmentVariable($name, $saved[$name], 'Process') }
    }
}

function Wait-ForUrl([string]$Url, [int]$TimeoutSeconds, [switch]$Safety) {
    $deadline = (Get-Date).AddSeconds($TimeoutSeconds)
    while ((Get-Date) -lt $deadline) {
        if ($apiProc.HasExited -or $ngProc.HasExited) { throw 'A test server exited during startup.' }
        try {
            if ($Safety) { Assert-ApiSafety; return }
            $response = Invoke-WebRequest -Uri $Url -TimeoutSec 3 -UseBasicParsing
            if ($response.StatusCode -eq 200) { return }
        } catch { Start-Sleep -Milliseconds 500 }
        Start-Sleep -Milliseconds 300
    }
    throw "Timed out waiting for $Url. See logs: $apiLog and $frontendLog"
}

Write-Output '[E2E] Waiting for the isolated API safety endpoint.'
Wait-ForUrl "$ApiUrl/e2e/safety" 120 -Safety
Write-Output '[E2E] API safety endpoint confirmed the test database and port.'
Write-Output '[E2E] Waiting for the isolated Angular test server.'
Wait-ForUrl $FrontendUrl 120
Write-Output '[E2E] Angular test server is ready.'

# Create a confirmed test-only identity through the API; no external email or OTP is sent.
Write-Output '[E2E] Provisioning the uniquely marked test user through the isolated API.'
$provisioned = Invoke-RestMethod -Method Post -Uri "$ApiUrl/e2e/provision-user" -ContentType 'application/json' `
    -Body (@{ email = $E2EEmail; password = $E2EPassword } | ConvertTo-Json -Compress) -TimeoutSec 15
Write-Output "E2E_USER_ID=$($provisioned.userId)"
Write-Output "API_LOG=$apiLog"
Write-Output "FRONTEND_LOG=$frontendLog"

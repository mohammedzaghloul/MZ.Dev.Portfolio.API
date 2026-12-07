# Patches the PUBLISHED appsettings.json (deploy/Backend) for the MonsterASP
# production site. The repo copy is never touched.
#
# What it does:
#   1. Copies Jwt:Secret from the local appsettings.Secrets.json — Program.cs
#      only loads that file outside production, so the published appsettings
#      must carry the real secret or token signing breaks.
#   2. Sets ConnectionStrings:DefaultConnection from the DB_CONNECTION_STRING
#      environment variable (or -ConnectionString). Warns loudly when missing.
#   3. Adds the production origin to Cors:Origins.
#   4. Points every FrontendBaseUrl / BaseUrl at the production site so share
#      links, QR codes and e-mail links use the live domain.

param(
    [Parameter(Mandatory = $true)]
    [string]$PublishDir,
    [string]$ConnectionString = $env:DB_CONNECTION_STRING,
    [string]$SiteUrl = $env:SITE_URL
)

$ErrorActionPreference = "Stop"

$appSettingsPath = Join-Path $PublishDir "appsettings.json"
if (-not (Test-Path -LiteralPath $appSettingsPath)) {
    Write-Error "Published appsettings.json not found: $appSettingsPath"
    exit 1
}

$repoRoot = Split-Path -Parent $PSScriptRoot
$secretsPath = Join-Path $repoRoot "backend\Link.Dev.Portfolio.Api\appsettings.Secrets.json"

$config = Get-Content -LiteralPath $appSettingsPath -Raw | ConvertFrom-Json

# --- 1. JWT secret -------------------------------------------------------
if (Test-Path -LiteralPath $secretsPath) {
    $secrets = Get-Content -LiteralPath $secretsPath -Raw | ConvertFrom-Json
    if ($secrets.Jwt -and $secrets.Jwt.Secret) {
        $config.Jwt.Secret = $secrets.Jwt.Secret
        Write-Host "  Jwt:Secret copied from appsettings.Secrets.json"
    } else {
        Write-Warning "appsettings.Secrets.json has no Jwt:Secret; published appsettings keeps its placeholder."
    }
    if ($secrets.EmailSettings -and $secrets.EmailSettings.Password) {
        $config.EmailSettings.Password = $secrets.EmailSettings.Password
        Write-Host "  EmailSettings:Password copied from appsettings.Secrets.json"
    }
} else {
    Write-Warning "appsettings.Secrets.json not found; published appsettings keeps its placeholder JWT secret."
}

# --- 2. Database connection string ---------------------------------------
if ($ConnectionString) {
    $config.ConnectionStrings.DefaultConnection = $ConnectionString
    Write-Host "  ConnectionStrings:DefaultConnection set from DB_CONNECTION_STRING"
} else {
    Write-Warning ""
    Write-Warning "DB_CONNECTION_STRING is NOT set - the published appsettings.json still has"
    Write-Warning "the local dev connection string. The API will start, but every database"
    Write-Warning "request will fail until the MonsterASP MSSQL connection string is set."
    Write-Warning ""
}

# --- 3. CORS origin ------------------------------------------------------
if ([string]::IsNullOrWhiteSpace($SiteUrl)) {
    Write-Warning "SITE_URL is not set; skipping Cors:Origins and Frontend base URL patching."
} else {
    if (-not $config.Cors -or -not $config.Cors.Origins) {
        Write-Warning "Cors:Origins section missing in appsettings.json; CORS not patched."
    } else {
        $origins = @($config.Cors.Origins | Where-Object { $_ })
        if ($origins -notcontains $SiteUrl) {
            $origins = @($origins + $SiteUrl)
        }
        $config.Cors.Origins = $origins
        Write-Host "  Cors:Origins now includes $SiteUrl"
    }

    # --- 4. Frontend base URLs ------------------------------------------------
    if ($config.Seo) { $config.Seo.FrontendBaseUrl = $SiteUrl }
    if ($config.Frontend) { $config.Frontend.BaseUrl = $SiteUrl }
    if ($config.EmailSettings) { $config.EmailSettings.FrontendBaseUrl = $SiteUrl }
    Write-Host "  Frontend base URLs pointed at $SiteUrl"
}

# --- Write back (UTF-8 without BOM, 2-space indent like the source file) ---
$json = $config | ConvertTo-Json -Depth 64
$utf8NoBom = New-Object System.Text.UTF8Encoding($false)
[System.IO.File]::WriteAllText($appSettingsPath, $json, $utf8NoBom)
Write-Host "  Patched $appSettingsPath"
exit 0

param(
  [Parameter(Mandatory = $true)]
  [string]$InstallerPath
)

$ErrorActionPreference = "Stop"
$serviceName = "ICPSPostgreSQL"
$installRoot = Join-Path $env:ProgramFiles "ICPS\PostgreSQL\16"
$dataRoot = Join-Path $env:ProgramData "ICPS\SmartCard Production Manager"
$dataDirectory = Join-Path $dataRoot "PostgreSQLData"
$configPath = Join-Path $dataRoot "database.json"
$binDirectory = Join-Path $installRoot "bin"

New-Item -ItemType Directory -Force -Path $dataRoot | Out-Null
$existingService = Get-Service -Name $serviceName -ErrorAction SilentlyContinue

if ($existingService) {
  if (-not (Test-Path $configPath)) {
    throw "The local PostgreSQL service exists, but its app configuration is missing. Keep the existing database and contact your administrator before repairing it."
  }
  $localConfig = Get-Content -Raw -Path $configPath | ConvertFrom-Json
  $dbPassword = $localConfig.databasePassword
  $binDirectory = $localConfig.pgBinDir
  $dataDirectory = $localConfig.dataDirectory
  if (-not $dbPassword -or -not $binDirectory -or -not $dataDirectory) {
    throw "The local PostgreSQL configuration is incomplete. Existing data was left untouched."
  }
  if ($existingService.Status -ne "Running") { Start-Service -Name $serviceName }
} else {
  if (-not (Test-Path $InstallerPath)) {
    throw "The offline PostgreSQL installer is missing: $InstallerPath"
  }
  $portInUse = Get-NetTCPConnection -State Listen -LocalPort 5432 -ErrorAction SilentlyContinue
  if ($portInUse) {
    throw "Port 5432 is already in use by another program. Stop or reconfigure it before installing this app's local database."
  }

  $randomBytes = New-Object byte[] 32
  $random = [System.Security.Cryptography.RandomNumberGenerator]::Create()
  $random.GetBytes($randomBytes)
  $dbPassword = "Aa9!" + (-join ($randomBytes | ForEach-Object { $_.ToString("x2") }))
  $encodedPassword = [System.Uri]::EscapeDataString($dbPassword)
  $databaseUrl = "postgresql://scpm:$encodedPassword@127.0.0.1:5432/scpm"
  $configJson = @{ databaseUrl = $databaseUrl; databasePassword = $dbPassword; pgBinDir = $binDirectory; dataDirectory = $dataDirectory } | ConvertTo-Json -Compress
  [System.IO.File]::WriteAllText($configPath, $configJson, [System.Text.UTF8Encoding]::new($false))

  $installerArgs = @(
    "--mode", "unattended",
    "--unattendedmodeui", "none",
    "--prefix", $installRoot,
    "--datadir", $dataDirectory,
    "--serverport", "5432",
    "--servicename", $serviceName,
    "--superaccount", "scpm",
    "--superpassword", $dbPassword,
    "--servicepassword", $dbPassword,
    "--enable-components", "server,commandlinetools",
    "--disable-components", "pgAdmin,stackbuilder",
    "--enable_acledit", "1",
    "--install_runtimes", "1"
  )
  & $InstallerPath @installerArgs
  if ($LASTEXITCODE -ne 0) { throw "PostgreSQL installation failed with exit code $LASTEXITCODE." }

  $service = Get-Service -Name $serviceName -ErrorAction Stop
  if ($service.Status -ne "Running") { Start-Service -Name $serviceName }
}

$env:PGPASSWORD = $dbPassword
$ready = Join-Path $binDirectory "pg_isready.exe"
$createdb = Join-Path $binDirectory "createdb.exe"
$psql = Join-Path $binDirectory "psql.exe"
$deadline = (Get-Date).AddSeconds(60)
do {
  & $ready -h 127.0.0.1 -p 5432 -U scpm | Out-Null
  if ($LASTEXITCODE -eq 0) { break }
  Start-Sleep -Seconds 1
} while ((Get-Date) -lt $deadline)
if ($LASTEXITCODE -ne 0) { throw "The local PostgreSQL service did not become ready." }

$databaseExists = & $psql -h 127.0.0.1 -p 5432 -U scpm -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname = 'scpm'"
if ("$databaseExists".Trim() -ne "1") {
  & $createdb -h 127.0.0.1 -p 5432 -U scpm --owner=scpm scpm
  if ($LASTEXITCODE -ne 0) { throw "Could not create the local SmartCard database." }
}

$encodedPassword = [System.Uri]::EscapeDataString($dbPassword)
$databaseUrl = "postgresql://scpm:$encodedPassword@127.0.0.1:5432/scpm"
$configJson = @{ databaseUrl = $databaseUrl; databasePassword = $dbPassword; pgBinDir = $binDirectory; dataDirectory = $dataDirectory } | ConvertTo-Json -Compress
[System.IO.File]::WriteAllText($configPath, $configJson, [System.Text.UTF8Encoding]::new($false))
& icacls.exe $configPath /inheritance:r /grant "*S-1-5-18:(R)" "*S-1-5-32-544:(R)" "*S-1-5-32-545:(R)" | Out-Null
if ($LASTEXITCODE -ne 0) { throw "Could not secure the local database configuration file." }

Write-Output "Local PostgreSQL is installed and ready. Database files are stored under $dataDirectory."

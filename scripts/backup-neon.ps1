param(
    [Parameter(Mandatory = $true)]
    [ValidatePattern('^test$')]
    [string]$Branch,
    [Parameter(Mandatory = $true)]
    [string]$ProjectId,
    [Parameter(Mandatory = $true)]
    [string]$Database,
    [string]$OutputDirectory = (Join-Path $PSScriptRoot '..\backups')
)

$ErrorActionPreference = 'Stop'

if (-not (Get-Command pg_dump -ErrorAction SilentlyContinue)) {
    throw 'pg_dump is required but is not installed or is not on PATH.'
}

New-Item -ItemType Directory -Force -Path $OutputDirectory | Out-Null
$timestamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$output = Join-Path $OutputDirectory ("marketflow-$Branch-$timestamp.dump")

Write-Host "Backup target branch: $Branch"
Write-Host "Output file: $output"
& pg_dump --format=custom --dbname="neon://$ProjectId/$Branch/$Database" --file="$output"
if ($LASTEXITCODE -ne 0) { throw "pg_dump failed with exit code $LASTEXITCODE" }

Write-Host "Backup completed."

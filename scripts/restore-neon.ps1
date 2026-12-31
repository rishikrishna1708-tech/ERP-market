param(
    [Parameter(Mandatory = $true)]
    [ValidatePattern('^test$')]
    [string]$Branch,
    [Parameter(Mandatory = $true)]
    [string]$ConnectionString,
    [Parameter(Mandatory = $true)]
    [string]$DumpFile
)

$ErrorActionPreference = 'Stop'

if (-not (Test-Path -LiteralPath $DumpFile)) { throw 'Dump file was not found.' }
if (-not (Get-Command pg_restore -ErrorAction SilentlyContinue)) {
    throw 'pg_restore is required but is not installed or is not on PATH.'
}

Write-Host "Restore target branch: $Branch"
Write-Warning "This command can replace or conflict with data in the target database. It is restricted to the test branch by script parameter."

& pg_restore --clean --if-exists --no-owner --dbname="$ConnectionString" "$DumpFile"
if ($LASTEXITCODE -ne 0) { throw "pg_restore failed with exit code $LASTEXITCODE" }

Write-Host "Restore completed."

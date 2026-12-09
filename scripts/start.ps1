$ErrorActionPreference = "Stop"
Set-Location (Join-Path $PSScriptRoot "..")
docker build -t kanban .
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
docker rm -f kanban 2>$null | Out-Null
docker run -d --name kanban -p 8000:8000 --env-file .env -v kanban-data:/app/data kanban | Out-Null
Write-Host "Kanban running at http://localhost:8000"

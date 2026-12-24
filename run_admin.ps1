# ==============================================================================
# Script Windows (PowerShell) para Executar o BAA_Admin (Corpo de Alunos)
# ==============================================================================

$ErrorActionPreference = "Stop"

$ProjectDir = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $ProjectDir

if (Test-Path "C:\Program Files\nodejs") {
    $env:PATH = "C:\Program Files\nodejs;$env:PATH"
}

$NodeExe = Get-Command node -ErrorAction SilentlyContinue
if (-not $NodeExe) {
    Write-Error "Node.js não encontrado em C:\Program Files\nodejs"
    exit 1
}

$Port = 3000
$Url = "http://localhost:$Port"

Write-Host "==============================================================" -ForegroundColor Cyan
Write-Host "  [BAA - Osório] Iniciando Painel Web do Corpo de Alunos (BAA_Admin)" -ForegroundColor Cyan
Write-Host "  URL: $Url" -ForegroundColor Yellow
Write-Host "==============================================================" -ForegroundColor Cyan

Start-Process $Url
& $NodeExe.Source "$ProjectDir\server.mjs"

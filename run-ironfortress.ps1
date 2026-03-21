# Lance le backend avec le champion IronFortress

$scriptPath = Split-Path -Parent -Path $MyInvocation.MyCommand.Definition
Set-Location "$scriptPath\backend"

Write-Host "🤖 Lancement du Backend avec IronFortress Champion..." -ForegroundColor Cyan
Write-Host "   Stats: [9, 5, 3, 8] (HP=9, Attack=5, Speed=3, Radar=8)" -ForegroundColor Green
Write-Host "   FSM: PATROLLING → HUNTING → KITING → RESOURCE_RUN → LAST_STAND" -ForegroundColor Green
Write-Host ""

$env:CHAMPION_AI = "ironfortress"
npm run dev

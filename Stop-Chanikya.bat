@echo off
setlocal
title Stop Chanikya Servers
powershell -NoProfile -Command "foreach ($port in 8420, 5173, 5174) { Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue } }; try { $spec = Invoke-RestMethod -Uri 'http://127.0.0.1:8000/openapi.json' -TimeoutSec 1; if ($spec.info.title -eq 'Chanikya API') { Get-NetTCPConnection -LocalPort 8000 -State Listen -ErrorAction SilentlyContinue | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue } } } catch {}; Write-Host 'Stopped Chanikya backend and live UI servers.' -ForegroundColor Yellow; Start-Sleep -Milliseconds 600"

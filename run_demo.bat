@echo off
title SVHM Digital Twin Diagnostics System Startup
echo =========================================================================
echo  SMART VEHICLE HEALTH MONITORING & PRE-DRIVE SAFETY INSPECTION SYSTEM
echo =========================================================================
echo.
echo Starting WebSocket relay service...
start /B node scripts\websocket_server.js
echo.
echo Starting Next.js Dev Server...
cd frontend
start /B npm run dev
echo.
echo Waiting for servers to initialize...
timeout /t 5 /nobreak > null
echo.
echo Launching default web browser...
start http://localhost:3000
echo.
echo =========================================================================
echo  SVHM Diagnostics Platform is active.
echo  Console: http://localhost:3000
echo  WebSocket: ws://localhost:4000
echo =========================================================================
echo.
pause

#!/bin/bash
echo "========================================================================="
echo " SMART VEHICLE HEALTH MONITORING & PRE-DRIVE SAFETY INSPECTION SYSTEM"
echo "========================================================================="
echo ""
echo "Starting WebSocket relay service..."
node scripts/websocket_server.js &
WS_PID=$!

echo "Starting Next.js Dev Server..."
cd frontend
npm run dev &
FRONTEND_PID=$!

echo ""
echo "Waiting for servers to initialize..."
sleep 5

echo ""
echo "Launching default web browser..."
if [ -x "$(command -v xdg-open)" ]; then
  xdg-open http://localhost:3000
elif [ -x "$(command -v open)" ]; then
  open http://localhost:3000
else
  echo "Please open http://localhost:3000 in your browser manually."
fi

echo ""
echo "========================================================================="
echo " SVHM Diagnostics Platform is active."
echo " Console: http://localhost:3000"
echo " WebSocket: ws://localhost:4000"
echo "========================================================================="
echo ""

# Wait for children
trap "kill $WS_PID $FRONTEND_PID" EXIT
wait

#!/bin/bash

BUILD_DIR="build"
if [ ! -d "$BUILD_DIR" ]; then
    BUILD_DIR="../build"
fi

echo "[LAUNCHER] Starting all 6 ECUs in the background..."

PIDS=()
ECUS=("brake_ecu" "abs_ecu" "airbag_ecu" "engine_ecu" "fuel_ecu" "battery_ecu")
PATHS=(
    "$BUILD_DIR/ecus/brake_ecu/brake_ecu"
    "$BUILD_DIR/ecus/abs_ecu/abs_ecu"
    "$BUILD_DIR/ecus/airbag_ecu/airbag_ecu"
    "$BUILD_DIR/ecus/engine_ecu/engine_ecu"
    "$BUILD_DIR/ecus/fuel_ecu/fuel_ecu"
    "$BUILD_DIR/ecus/battery_ecu/battery_ecu"
)

cleanup() {
    echo -e "\n[LAUNCHER] Terminating all ECUs..."
    for pid in "${PIDS[@]}"; do
        if kill -0 "$pid" 2>/dev/null; then
            kill -15 "$pid" 2>/dev/null
        fi
    done
    exit 0;
}
trap cleanup SIGINT SIGTERM EXIT

for i in "${!ECUS[@]}"; do
    name="${ECUS[$i]}"
    path="${PATHS[$i]}"
    if [ -f "$path" ]; then
        "$path" > "/tmp/${name}.log" 2>&1 &
        pid=$!
        PIDS+=("$pid")
        echo "  -> Started $name (PID: $pid). Logs: /tmp/${name}.log"
    else
        echo "  Error: Binary not found at $path"
    fi
done

wait

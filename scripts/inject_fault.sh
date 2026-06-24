#!/bin/bash

BUILD_DIR="build"
if [ ! -d "$BUILD_DIR" ]; then
    BUILD_DIR="../build"
fi

if [ -z "$1" ]; then
    echo "Usage: $0 <scenario> [options]"
    echo "Example: $0 brake_pressure_loss --duration 3000"
    exit 1
fi

"$BUILD_DIR/fault_injector/fault_injector" --scenario "$1" "${@:2}"

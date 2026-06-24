#!/bin/bash
echo "Monitoring CAN traffic on vcan0... (Press Ctrl+C to stop)"
candump vcan0 -a | awk '
{
    split($3, parts, "#");
    id = parts[1];
    
    name = "UNKNOWN";
    if (id ~ /100/) name = "BRAKE_STATUS";
    else if (id ~ /101/) name = "BRAKE_HEARTBEAT";
    else if (id ~ /200/) name = "ABS_STATUS";
    else if (id ~ /201/) name = "ABS_HEARTBEAT";
    else if (id ~ /300/) name = "AIRBAG_STATUS";
    else if (id ~ /400/) name = "ENGINE_STATUS";
    else if (id ~ /500/) name = "FUEL_STATUS";
    else if (id ~ /600/) name = "BATTERY_STATUS";
    else if (id ~ /700/) name = "DASHBOARD_STATUS";
    else if (id ~ /7DF/) name = "HEALTH_REQUEST";
    else if (id ~ /7E0/) name = "UDS_REQUEST";
    else if (id ~ /7E8/) name = "UDS_RESPONSE";
    else if (id ~ /7FF/) name = "WATCHDOG_BROADCAST";
    
    print $0 " -> " name;
    fflush();
}'

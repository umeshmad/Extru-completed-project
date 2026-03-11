#!/usr/bin/env pwsh

# Simple script to run virtual devices with custom names
# Usage: ./run-virtual-device.ps1 <device-name> [load-profile]
# Examples:
#   ./run-virtual-device.ps1 Device_01
#   ./run-virtual-device.ps1 Device_02 realistic
#   ./run-virtual-device.ps1 Device_03 idle

param(
    [Parameter(Mandatory=$true, Position=0, HelpMessage="Device name/serial (e.g., Device_01)")]
    [string]$DeviceName,
    
    [Parameter(Mandatory=$false, Position=1, HelpMessage="Load profile: idle, constant, varying, realistic")]
    [ValidateSet("idle", "constant", "varying", "realistic")]
    [string]$LoadProfile = "realistic"
)

# Set environment variables
$env:VD_SERIAL = $DeviceName
$env:VD_LOAD_PROFILE = $LoadProfile

Write-Host "🚀 Starting Virtual Device: $DeviceName (Profile: $LoadProfile)" -ForegroundColor Green
Write-Host "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━" -ForegroundColor Cyan

# Run the device
bun run --cwd vertual-device dev

# WiFi Persistence Issue - Analysis and Fix

## Problem Description

You experienced an issue where WiFi credentials were being stored in the ESP32's flash memory, but when you accessed the device's web interface, it would show "WiFi connecting" with a red dot. The device wouldn't automatically reconnect to the saved WiFi network, requiring manual setup again each time.

## Root Cause Analysis

The issue wasn't that credentials weren't being stored—they were. The problem was in the connection recovery mechanism:

### 1. **Insufficient Connection Timeout (20 seconds)**
   - The `connectWiFi()` function had a 20-second timeout (40 attempts × 500ms)
   - On busy networks or after power loss, the WiFi radio needs more time to fully stabilize
   - If connection didn't succeed in 20 seconds, device went to `MODE_ERROR`

### 2. **Slow Error Recovery (10-second retry)**
   - When in `MODE_ERROR`, the device would only retry every 10 seconds
   - This creates a long period where the device appears "stuck" with a red dot
   - User thinks setup failed and re-configures manually

### 3. **Misleading Web Interface**
   - The status page showed "Connecting..." for any non-connected state
   - It didn't distinguish between actively connecting vs retrying after failure
   - Users couldn't tell if the device was actually working or stuck

### 4. **No WiFi Monitoring in Connected States**
   - `MODE_AWAITING_AUTH` didn't check for WiFi disconnection
   - If WiFi dropped (network restart, interference, etc.), device wouldn't recover
   - Only `MODE_OPERATIONAL` monitored WiFi status

## Changes Made

### 1. **Extended Connection Timeout** ✅
```cpp
// BEFORE: while (WiFi.status() != WL_CONNECTED && attempts < 40)  // 20 seconds
// AFTER:  while (WiFi.status() != WL_CONNECTED && attempts < 80)  // 40 seconds
```
- Doubled from 20 seconds to 40 seconds
- Gives WiFi radio more time to stabilize and connect
- Better for networks with slow DHCP or interference

### 2. **Faster Error Recovery** ✅
```cpp
// BEFORE: if (now - lastWiFiCheckMs >= 10000)  // 10 second retry
// AFTER:  if (now - lastWiFiCheckMs >= 5000)   // 5 second retry
```
- Device recovers from failed connection attempts faster
- Reduces user-visible delay when retrying

### 3. **Enhanced Web Interface Status** ✅
Now shows different messages based on actual device state:
- `MODE_ERROR`: "Connection Failed (Retrying...)" with orange color
- `MODE_CONNECTING`: "Connecting..." with yellow color
- Connected: Green dot with "Connected"

Includes helpful diagnostics explaining possible causes:
- WiFi network not available
- Incorrect password
- Poor signal strength

### 4. **WiFi Monitoring in Intermediate Modes** ✅
```cpp
// Added to MODE_AWAITING_AUTH case:
if (WiFi.status() != WL_CONNECTED) {
    Serial.println("[WiFi] Lost connection! Returning to setup...");
    setDeviceMode(MODE_INIT);
    break;
}
```
- Device now detects WiFi loss even while waiting for MQTT
- Automatically tries to reconnect instead of getting stuck

## Device Mode Flow (Improved)

```
STARTUP
  ↓
MODE_INIT (load credentials from flash)
  ├─→ Has credentials? Call connectWiFi()
  │   ├─→ Success (40s achieved) → MODE_AWAITING_AUTH ✓
  │   └─→ Failure (40s timeout) → MODE_ERROR ✓
  │
  └─→ No credentials → MODE_SCANNING

MODE_ERROR (retry every 5 seconds) ✓
  ↓
Back to MODE_INIT

MODE_AWAITING_AUTH
  ├─→ WiFi still connected? (now checking!) ✓
  │   └─→ Connect to MQTT broker
  │
  └─→ WiFi lost? Return to MODE_INIT ✓
     (recovery) → Connection retry

MODE_OPERATIONAL
  ├─→ WiFi check (existing)
  └─→ Send telemetry
```

## Testing Recommendations

1. **Power Cycle Test**: Power off device, wait 5 seconds, power on
   - Device should reconnect within 40 seconds instead of failing

2. **Poor Signal Test**: Move device away from router
   - Extended timeout allows connection even with weak signal
   - If it fails, 5-second retry is faster recovery

3. **Network Restart Test**: Restart your WiFi router
   - Device should detect disconnection and automatically reconnect
   - No manual setup needed

4. **Web Interface Test**: Check status page
   - Should show "Connection Failed (Retrying...)" if in error state
   - Shows specific diagnostics instead of generic "Connecting..."

## Technical Details

| Metric | Before | After | Impact |
|--------|--------|-------|--------|
| Connection Timeout | 20s | 40s | Better reliability |
| Error Retry Interval | 10s | 5s | Faster recovery |
| MODE_AWAITING_AUTH WiFi Check | ❌ No | ✅ Yes | Auto-reconnect |
| Status Page Clarity | Generic | Detailed | Better UX |

## Serial Debug Output

When device is working correctly, you'll see:
```
[MODE] Switching to: INIT
[STORAGE] WiFi loaded from flash: YOUR_SSID
[WiFi] Connecting to: 'YOUR_SSID'
[WiFi] Starting connection attempt...
[WiFi] Status: IDLE
[WiFi] Status: CONNECTED
[WiFi] ====================================
[WiFi] CONNECTION SUCCESSFUL!
[WiFi] Connected to: YOUR_SSID
[WiFi] IP Address: 192.168.x.x
```

If connection fails and recovers:
```
[WiFi] CONNECTION FAILED!
[MODE] Switching to: ERROR
[ERROR] Attempting recovery (5s retry interval)...
[MODE] Switching to: INIT
[WiFi] Connecting to: 'YOUR_SSID'
[WiFi] Status: IDLE
[WiFi] Status: CONNECTED
[WiFi] ====================================
[WiFi] CONNECTION SUCCESSFUL!
```

## Firmware Files Modified

- `d:\programs\extru-final\firmware\esp32\extru_esp32_wifi_auth.ino`
  - Extended connection timeout: Line ~1154 (attempts < 80)
  - Faster error recovery: Line ~1648 (5000ms retry)
  - WiFi monitoring in AUTH mode: Line ~1617
  - Enhanced web interface: Line ~683-742

## Notes

- WiFi credentials are still safely stored in flash
- No credential corruption - issue was timing/recovery
- All changes are backward compatible
- Device will automatically apply fixes on next upload

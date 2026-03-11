# ESP32 Performance Monitoring & Debugging

## How to Monitor Performance

### 1. **Serial Monitor Output**
Connect to the ESP32 via USB and monitor Serial output (115200 baud).

Look for these indicators:
```
[MQTT] Connected
[WiFi] Connected
[DATA] Telemetry from ESP32_SECURE_PROTO_50
```

If these messages appear regularly (every 2 seconds for telemetry), the system is working well.

### 2. **Visual LED Feedback**
- **MODE_OPERATIONAL**: Heartbeat pattern (quick 50ms pulse every 2 seconds)
  - If LED looks smooth and regular = **Good performance**
  - If LED flickers or appears stuck = **Performance issue**

- **MODE_SCANNING**: Smooth breathing effect
  - Should complete a full breath cycle every 1.8 seconds
  - If jerky or pauses = **Performance issue**

### 3. **Button Responsiveness Test**
```
1. Press button briefly (< 1 second)
2. Relay should toggle instantly
3. If there's delay (> 200ms) = **Performance issue**
```

### 4. **MQTT Message Frequency**
Monitor your MQTT broker for telemetry messages:
```
# From Linux/WSL:
mosquitto_sub -h 192.168.10.110 -t "device/+/telemetry"

# You should see messages appearing every 2 seconds consistently
device/ESP32_SECURE_PROTO_50/telemetry {"voltage":230.5,"current":2.3,"power":530,"energy":1234}
device/ESP32_SECURE_PROTO_50/telemetry {"voltage":230.4,"current":2.2,"power":507,"energy":1235}
```

If messages have gaps or delays > 500ms = **Performance issue**

---

## Diagnostic Serial Commands

Add this to your firmware to enable real-time performance monitoring:

```cpp
#define ENABLE_PERFORMANCE_STATS 1

#if ENABLE_PERFORMANCE_STATS
unsigned long loopStartTime = 0;
unsigned long maxLoopTime = 0;
unsigned long loopIterations = 0;

void printPerformanceStats() {
  if (loopIterations % 1000 == 0) {
    Serial.print("[PERF] Max loop time: ");
    Serial.print(maxLoopTime);
    Serial.println(" µs");
    maxLoopTime = 0;
  }
}
#endif

void loop() {
  #if ENABLE_PERFORMANCE_STATS
    loopStartTime = micros();
  #endif
  
  // ... existing loop code ...
  
  #if ENABLE_PERFORMANCE_STATS
    unsigned long loopTime = micros() - loopStartTime;
    if (loopTime > maxLoopTime) {
      maxLoopTime = loopTime;
    }
    loopIterations++;
    printPerformanceStats();
  #endif
}
```

**Expected Results After Optimization**:
- Max loop time: < 5000 µs (5 milliseconds)
- Typical loop time: 100-500 µs

---

## Performance Metrics During Different Modes

| Mode | CPU Load | LED Updates/sec | Description |
|------|----------|-----------------|-------------|
| MODE_INIT | Low (< 10%) | 33 | Idle, checking WiFi |
| MODE_SCANNING | Low (< 10%) | 33 | Waiting for user, breathing LED |
| MODE_AP_CONFIG | Medium (30-40%) | 33 | Web server active, configuring |
| MODE_CONNECTING | Low (< 10%) | 33 | WiFi negotiation |
| MODE_AWAITING_AUTH | Low (5-10%) | 33 | MQTT idle, waiting auth |
| MODE_OPERATIONAL | Medium (20-30%) | 33 | Active MQTT every 2 seconds |
| MODE_ERROR | Low (< 10%) | 33 | Recovery attempts |

**Note**: Before optimization, MODE_OPERATIONAL would be 50-70% due to LED overhead

---

## Troubleshooting Performance Issues

### Symptom: LED appears to stutter/flicker

**Possible Causes**:
1. WiFi interference during connection attempt
   - **Fix**: Move ESP32 closer to router
   
2. MQTT broker unresponsive
   - **Fix**: Check broker IP address in code
   - **Check**: `ping 192.168.10.110`

3. ADC sampling still too slow
   - **Try**: Further reduce sample counts:
     ```cpp
     #define VOLTAGE_SAMPLE_COUNT 250  // From 500
     #define CURRENT_SAMPLE_COUNT 250  // From 500
     ```

### Symptom: Button press not registering sometimes

**Possible Causes**:
1. Pin might be floating
   - **Fix**: Add pull-up resistor or enable internal pull-up
   
2. Button electrical noise
   - **Try**: Increase debounce time:
     ```cpp
     const unsigned long BUTTON_DEBOUNCE_MS = 100;  // From 50
     ```

### Symptom: Telemetry messages delayed or dropped

**Possible Causes**:
1. WiFi connection unstable
   - **Check**: WiFi signal strength (RSSI)
   - **Fix**: Move closer to router or improve antenna

2. MQTT buffer full
   - **Check**: If messages are large
   - **Try**: Reduce reading precision (fewer decimal places)

3. ADC sampling too slow
   - **Try**: Reduce to 250 samples
   - **Note**: Trade-off between accuracy and speed

---

## Memory Usage

ESP32 has limited RAM. Monitor usage with:

```cpp
void setup() {
  Serial.print("Free heap: ");
  Serial.print(ESP.getFreeHeap());
  Serial.println(" bytes");
}

void loop() {
  if (millis() % 10000 == 0) {  // Every 10 seconds
    Serial.print("Free heap: ");
    Serial.println(ESP.getFreeHeap());
  }
}
```

**Healthy Indicator**: Free heap always > 50000 bytes
**Warning**: Free heap drops below 50000 bytes
**Critical**: Free heap < 20000 bytes (likely to crash)

---

## Recommended Serial Monitor Settings

```
Baud Rate: 115200
Line Ending: LF
```

If garbage characters appear, check baud rate setting.

---

## Performance Optimization Checklist

After uploading optimized firmware, verify:

- [ ] LED displays smoothly in all modes
- [ ] Button press toggles relay instantly
- [ ] WiFi connects without issues  
- [ ] MQTT telemetry received every ~2 seconds
- [ ] No unexpected disconnects or errors
- [ ] Device runs continuously without crashes

---

## Advanced: Real-time Oscilloscope Monitoring

If you have an oscilloscope/logic analyzer, you can verify PWM:

**Expected PWM Signal** (MODE_OPERATIONAL):
- Frequency: 5000 Hz
- Duty cycle: 78% (200/255) when ON
- Duty cycle: 0% when OFF
- Update rate: Every 30 milliseconds per optimization

**How to check**:
```
1. Connect oscilloscope to LED_PIN (GPIO 8)
2. Set oscilloscope to:
   - Time scale: 1 ms/div
   - Voltage scale: 1V/div
3. You should see:
   - PWM frequency of 5 kHz (5000 Hz)
   - Amplitude of 3.3V (ESP32 output level)
   - Clean edges with no noise
```

---

## Revert to Debugging Mode

If you want detailed logging during development:

```cpp
#define DEBUG_LED  1       // Log every LED update
#define DEBUG_BUTTON 1     // Log every button check
#define DEBUG_MQTT   1     // Log MQTT operations

#ifdef DEBUG_LED
void updateLED(unsigned long now) {
  Serial.println("[LED] Update called");
  // ... rest of function
}
#endif
```

**Warning**: Debug logging will significantly impact performance!
Only use for troubleshooting, not production.

---

## Next Steps

1. **Upload optimized firmware** to ESP32
2. **Monitor Serial output** for 5 minutes
3. **Test button responsiveness**
4. **Check MQTT broker** for continuous telemetry
5. **Observe LED patterns** - should be smooth

If everything looks good, you're done! 🎉

If issues persist, refer to troubleshooting section above or check OPTIMIZATION_SUMMARY.md for detailed changes made.

# ⚠️ MOVED: MQTT Setup Documentation

**📚 This document has been replaced!**

The MQTT server architecture has been **unified** and the documentation has moved to:

## ➡️ [UNIFIED_MQTT_BROKER.md](./UNIFIED_MQTT_BROKER.md)

---

## What Changed?

### Old Architecture (Deprecated)
- Separate MQTT client application (`apps/mqtt-server`)
- External Mosquitto broker requirement
- Multiple processes to manage
- Complex configuration

### New Architecture ✨
- **Unified Application**: `apps/mqtt-broker` with Elysia + Aedes
- **No External Dependencies**: Built-in MQTT broker
- **Single Process**: HTTP API + MQTT in one app
- **Simplified Setup**: One configuration, one startup command

---

## Quick Migration Guide

### If you were using the old setup:

1. **Stop old services**:
   ```bash
   # Stop external Mosquitto (if running)
   # Stop separate mqtt-server app
   ```

2. **Use new unified broker**:
   ```bash
   cd apps/mqtt-broker
   bun --env-file=../../.env run src/index.ts
   ```

3. **Update ESP32 connection**:
   ```cpp
   // Change from port 1883 to 1884
   client.setServer("192.168.10.110", 1884);
   ```

4. **Verify connectivity**:
   ```bash
   # Check broker is running
   netstat -an | findstr ":1884"
   
   # Test HTTP API
   curl http://localhost:3002/health
   ```

---

## 📖 For Complete Documentation

**Please refer to**: [UNIFIED_MQTT_BROKER.md](./UNIFIED_MQTT_BROKER.md)

This includes:
- Complete setup instructions
- Architecture overview  
- Code examples
- Troubleshooting guide
- Performance benchmarks
- Migration benefits

---

**Legacy Documentation**: Available in [MQTT_SERVER_SETUP_LEGACY.md](./MQTT_SERVER_SETUP_LEGACY.md) for reference only.
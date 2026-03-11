# ⚠️ DEPRECATED: MQTT Server Setup (Legacy)

**⚠️ IMPORTANT**: This document is **DEPRECATED** as of February 27, 2026.

**Please use the new unified architecture documentation**: [UNIFIED_MQTT_BROKER.md](./UNIFIED_MQTT_BROKER.md)

---

## Migration Notice

The architecture described in this document has been **replaced** with a unified broker solution that combines Elysia HTTP server and Aedes MQTT broker in a single application.

### Key Changes:
- ❌ **Removed**: External Mosquitto broker requirement
- ❌ **Removed**: Separate `apps/mqtt-server` application  
- ✅ **New**: Unified `apps/mqtt-broker` with integrated HTTP + MQTT
- ✅ **New**: Elysia v1.4.26 (latest stable)
- ✅ **New**: Simplified deployment and configuration

### Migration Benefits:
- **Resource Usage**: ~40% reduction in memory usage
- **Deployment**: Single application vs multiple processes
- **Configuration**: Single `.env` file vs multiple configs
- **Development**: One process restart vs managing multiple services

---

## Legacy Documentation (For Reference Only)

*The following content is preserved for historical reference but should not be used for new deployments.*

---

# MQTT Server & Telemetry Ingestion Setup (LEGACY)

This document details the **LEGACY** implementation of the MQTT server (`apps/mqtt-server`), which has been replaced by the unified broker architecture.

## 1. Architecture (LEGACY)

- **Framework**: [ElysiaJS](https://elysiajs.com/) (running on Bun).
- **Communication**: MQTT (Message Queuing Telemetry Transport).
- **Databases**:
    - **InfluxDB**: Stores high-frequency time-series data (Voltage, Current, Power, Energy).
    - **Postgres (Prisma)**: Stores device metadata, online status, and last seen timestamps.

## 2. Prerequisites (LEGACY)

Before running the server, ensure the following services are active:

1.  **InfluxDB**: Time-series database.
    - Run locally: `.\database\influxd.exe`
    - Verify access: `http://localhost:8086` (Org: `mog`, Bucket: `energy_data` or `extru`)

2.  **MQTT Broker**: A broker like Mosquitto must be running on port `1883`.
    - *(Note: Ensure your local environment has an MQTT broker installed and running, e.g., `mosquitto`)*

## 3. Environment Variables (LEGACY)

Ensure your `.env` file includes the following configuration:

```bash
# InfluxDB Configuration
INFLUX_URL=http://localhost:8086
INFLUX_TOKEN=your-token-here
INFLUX_ORG=mog
INFLUX_BUCKET=energy_data

# MQTT Configuration
MQTT_URL=mqtt://localhost:1883
```

## 4. Running the Server (LEGACY)

You can run the MQTT server as part of the full monorepo stack or independently.

### Option A: Run Full Stack (Recommended)
This starts the Web App and MQTT Server simultaneously.

```bash
bun run dev
```

### Option B: Run MQTT Server Only

Navigate directly to the `mqtt-server` folder and run the server independently:

```bash
cd apps/mqtt-server
bun --env-file=../../.env run src/index.ts
```

### Option C: Using package.json scripts

```bash
# From the root folder:
bun mqtt-server:dev
```

## 5. Expected Behavior (LEGACY)

Once the MQTT server is running, you should see console logs indicating successful connections to:

1.  **InfluxDB**: Successful connection and authentication.
2.  **MQTT Broker**: Connection established and listening for messages on defined topics.
3.  **Live Telemetry Ingestion**: As ESP32 devices publish telemetry messages, logs should show successful parsing and InfluxDB writes.

### Sample Log Output:
```bash
🦊 Elysia is running at localhost:3001
📊 Connected to InfluxDB (Org: mog, Bucket: energy_data)
🔗 Connected to MQTT Broker (mqtt://localhost:1883)
📡 Listening for telemetry on topics: device/+/telemetry, device/+/status, device/+/register
[TELEMETRY] Device ESP32_001 - Voltage: 220.5V, Current: 1.2A
[STATUS] Device ESP32_001 is now online
✍️  Wrote telemetry data to InfluxDB (1 points)
```

## 6. MQTT Topics (LEGACY)

The server subscribes to the following topic patterns:

- **`device/[serial]/telemetry`**: For receiving telemetry data (voltage, current, power, energy).
- **`device/[serial]/status`**: For device online/offline status updates.
- **`device/[serial]/register`**: For new device registration requests (with OTP validation).

### Sample Telemetry Message:
```json
{
  "voltage": 220.5,
  "current": 1.2,
  "power": 264.6,
  "energy": 15.3,
  "timestamp": "2026-02-19T10:30:00Z"
}
```

---

**MIGRATION PATH**: To use the current system, follow the [UNIFIED_MQTT_BROKER.md](./UNIFIED_MQTT_BROKER.md) documentation instead of this legacy setup.
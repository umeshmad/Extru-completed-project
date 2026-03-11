# vertual-device

Realistic OpenSSL ESP32 Virtual Device Simulator for extrusion monitoring system.

## Features

- **Realistic Load Profiles**: Simulate idle, constant, varying, and realistic workload patterns
- **Thermal Simulation**: Device temperature tracking based on load
- **Energy Tracking**: Accurate Wh calculation with load-aware power consumption
- **Authentication Flow**: OTP registration handshake
- **Relay Control**: Toggle power output
- **Terminal Commands**: Full interactive CLI for testing and simulation
- **MQTT Integration**: Pub/sub to registration, telemetry, relay, and control topics

## Setup

```bash
cd vertual-device
bun install
```

## Environment Variables

The simulator loads env vars from:
1. `vertual-device/.env` (if present)
2. project root `.env`

**Required:**
- `MQTT_URL` - Example: `mqtt://localhost:1883`

**Optional:**
- `VD_SERIAL` - Device serial number (default: random `ESP32_VIRTUAL_<N>`)
- `VD_DEVICE_NAME` - Human-readable name (default: `Virtual Device`)
- `VD_OTP` - Auto-submit this 6-digit OTP when needed
- `VD_INTERVAL_MS` - Telemetry publish interval in ms (default: `1000`)
- `VD_BASE_VOLTAGE` - Starting voltage in volts (default: `230`)
- `VD_BASE_CURRENT` - Starting current in amps (default: `0.8`)
- `VD_LOAD_PROFILE` - Load profile: `idle|constant|varying|realistic` (default: `realistic`)

## Run

```bash
bun run dev
```

## Terminal Commands

### Status & Control
```
help                  Show all available commands
status               Publish online handshake
state                Display current device state
otp <6-digit>        Submit OTP for registration
```

### Power Management
```
relay on|off         Toggle relay (turn power on/off)
telemetry on|off     Start/stop telemetry publishing
pause                Pause telemetry (simulate offline/sleep)
resume               Resume telemetry
```

### Load Simulation
```
load <profile>       Set load profile:
                     - idle: 10% baseline power (sleep/standby)
                     - constant: Steady current draw
                     - varying: ±20% random fluctuations
                     - realistic: Cycles through 4 load patterns

load status          Show current load profile
voltage <0-300>      Set base voltage in V (affects power draw)
current <0-16>       Set base current in A (max: 16A)
```

## Examples

### Basic Testing
```bash
# Start virtual device with realistic load
bun run dev

# In another terminal, watch MQTT messages
mosquitto_sub -u admin -P password -h localhost -t "device/+/telemetry"
```

### Simulation Scenarios
```typescript
# Terminal commands:

// Scenario 1: Device startup
relay on                  // Turn on power
load idle                 // Start at idle
load realistic           // Switch to realistic load cycling

// Scenario 2: High load test
relay on
load constant
current 5.0              // Set 5A current

// Scenario 3: Power fault simulation
pause                     // Simulate power loss/offline
resume                    // Recover

// Scenario 4: Custom load testing
relay on
load varying             // Random variations
voltage 220              // Set to 220V
```

## Load Profiles Explained

### Idle Profile
- Power: ~10% of baseline
- Simulates device in standby/sleep mode
- Voltage/current stable at low levels
- Use case: Night/off-peak testing

### Constant Profile
- Power: 100% baseline (steady)
- Fixed voltage and current values
- Use case: Baseline/control measurements

### Varying Profile
- Power: ±20% random fluctuations around baseline
- Simulates minor load variations
- Use case: Testing stability under normal operation

### Realistic Profile (Default)
- Cycles through 4 load phases (10s each):
  1. **Idle** (20%) - Low power draw
  2. **Low** (40%) - Light operation
  3. **Medium** (70%) - Normal operation
  4. **High** (100%) - Full power draw
- ±10% random variation per phase
- Temperature tracks load (35°C idle → 60°C full load)
- Use case: Production testing, realistic device behavior

## Architecture

```
Virtual Device (ESP32 Firmware Simulator)
    ├── MQTT Client (Bun)
    ├── Telemetry Engine
    │   ├── Load Profile Selector
    │   ├── Power Calculator (V × I)
    │   ├── Energy Accumulator (Wh tracking)
    │   └── Thermal Simulator
    ├── Relay State Machine
    ├── Authentication Handler (OTP)
    └── Interactive CLI
```

## MQTT Topics

| Topic | Direction | Purpose |
|-------|-----------|---------|
| `device/{serial}/status` | Publish | Online/offline handshake |
| `device/{serial}/register` | Publish | OTP registration |
| `device/{serial}/telemetry` | Publish | Live power data (V, I, W, Wh) |
| `device/{serial}/relay` | Publish | Relay state (on/off) |
| `device/{serial}/control` | Subscribe | Commands from dashboard |

## Payload Examples

**Telemetry:**
```json
{
  "voltage": 229.45,
  "current": 2.34,
  "power": 537.13,
  "energy": 1234.56,
  "temperature": 42.3
}
```

**Relay:**
```json
{
  "state": "on"
}
```

**OTP Registration:**
```json
{
  "otp": "123456"
}
```

## Development Notes

- Thermal response uses `0.05` time constant for realistic lag
- Energy calculated as `(W × hours)` accumulated over telemetry intervals
- Power varies based on load profile and small random noise
- Compatible with real ESP32 firmware telemetry format

- `status` → publish online status handshake
- `relay on` / `relay off` → publish relay state
- `telemetry on` / `telemetry off` → force telemetry
- `help` → show commands

## Message contract

- Publishes:
  - `device/<serial>/status` -> `online` / `offline`
  - `device/<serial>/register` -> `{ "otp": "123456" }`
  - `device/<serial>/telemetry` -> `{ voltage, current, power, energy }`
  - `device/<serial>/relay` -> `{ "state": "on" | "off" }`
- Subscribes:
  - `device/<serial>/control`
    - `{ "action": "start", "relay": "on" | "off" }`
    - `{ "action": "stop", "reason": "unregistered" }`
    - `{ "action": "error", "message": "..." }`
    - `{ "action": "relay", "state": "on" | "off" }`

# Dashboard Plan

Date: 2026-02-19

## Goals
- Show a dashboard for authenticated users with:
  - Current voltage (average of all working devices).
  - Current wattage (total of all working devices).
  - Status of all devices (working or not).
  - Energy usage graph (kWh) for monthly, weekly, daily.
  - Voltage variation graph (average across devices).
  - Per-device view for currently working devices.
  - Per-device relay switch with persistent state.
- Data must flow from devices -> mqtt-server -> backend -> web UI.
- Only show data for the authenticated user's devices.

## Current State Summary
- MQTT ingestion: apps/mqtt-server subscribes to
  - device/+/telemetry (voltage/current/power/energy)
  - device/+/status (online/offline)
  - device/+/register
- Telemetry is stored in InfluxDB with measurement energy_usage and tag serialNumber.
- Device status is stored in Postgres (Device.isOnline, Device.lastSeen).
- Auth is handled by Better Auth and Next.js.
- TRPC only has ping router; no device/telemetry endpoints yet.

## Plan Overview
1. Data model updates (relay state + optional cached metrics)
2. MQTT server: relay control ingest + status updates
3. Backend API (TRPC + Next route) for dashboard and control
4. Dashboard UI: summary, device list, graphs, per-device panel
5. Auth and access control for all data

## Diagram Alignment
The data flow follows the provided diagram:
- MQTT Server <-> Time Series DB (InfluxDB)
- Backend <-> Prisma <-> PostgreSQL
- Backend <-> MQTT Server (control + status)
- UI/UX <- Backend

Implications:
- Telemetry ingestion remains in MQTT server and writes to InfluxDB.
- Dashboard data reads go through Backend, which queries InfluxDB and Postgres.
- Relay control flows UI -> Backend -> MQTT server -> device, with persistence in Postgres.

---

## 1) Data Model Updates
Add fields to the Device model in Prisma:
- relayState: Boolean (default true) // last known relay state
- relayUpdatedAt: DateTime? // last time backend updated relay state
- lastVoltage: Float? // optional cache for latest voltage
- lastPower: Float? // optional cache for latest power

Rationale:
- relayState must persist across restarts.
- lastVoltage/lastPower can reduce read load for current values, but InfluxDB can also be queried directly. Decide after perf review.

Migration:
- Prisma migration via @extru/db.
- Update any uses of Device to include new fields as needed.

---

## 2) MQTT Server Updates
Add MQTT topics and behavior for relay control and status:
- Subscribe to device/+/relay
  - Payload: { state: "on" | "off" } or { relay: true/false }
  - Persist state in Postgres.
  - Update Device.isOnline if device reports relay state while online.
- Continue current telemetry ingestion to InfluxDB.

Add HTTP endpoints for backend to command relay:
- POST /device/:serial/relay
  - Body: { state: "on" | "off" }
  - Server publishes to MQTT topic device/{serial}/control or device/{serial}/relay
  - Persist relayState in Postgres immediately for durability

Why HTTP endpoint?
- Keeps MQTT write capability in mqtt-server (as requested).
- Backend can authenticate users and then call mqtt-server.

---

## 3) Backend API (TRPC + Next Route)
Create new TRPC routers in packages/api (protected procedures):
- device.list
  - Returns all devices for session.user.id with status, relayState, lastSeen
- device.summary
  - Current voltage avg + wattage total across online devices
  - Uses InfluxDB for last N minutes or cached values
- device.energyChart
  - Params: range (daily | weekly | monthly)
  - Query InfluxDB with aggregateWindow to compute kWh
- device.voltageChart
  - Params: range (daily | weekly | monthly)
  - Query InfluxDB with aggregateWindow mean(voltage)
- device.detail
  - Params: serialNumber
  - Returns status, relayState, and latest telemetry
- device.relay.set
  - Params: serialNumber, state
  - Validates device belongs to user
  - Calls mqtt-server relay endpoint (HTTP)
  - Updates relayState in Postgres

Data isolation:
- All TRPC endpoints filter by session.user.id.
- For InfluxDB queries, filter by serialNumber tags limited to user devices.

---

## 4) Dashboard UI (apps/web)
Create dashboard UI on the home page or a new route:
- Summary cards: average voltage, total wattage, working devices count
- Device status table/grid:
  - Device name, serial, online/offline, last seen, relay switch
  - Toggle calls device.relay.set
- Charts:
  - Energy usage (kWh) with range tabs (daily/weekly/monthly)
  - Voltage variation average
  - Use a chart lib (e.g., Recharts) or existing UI components
- Per-device panel (modal or details page):
  - Latest telemetry
  - Relay switch
  - Device-specific charts

Auth behavior:
- Redirect to /login if no session (already in place)

---

## 5) Data Computation Details
Energy usage (kWh):
- If telemetry energy field is cumulative (kWh), use difference between window endpoints.
- If energy is per-sample, sum values per window.
- Use Influx query:
  - range -> filter measurement energy_usage
  - filter serialNumber in allowed list
  - aggregateWindow(every: 1h or 1d) + sum or difference

Current voltage/wattage:
- Use last() or mean() over last 1-5 minutes for each device
- Average voltage across online devices
- Sum power across online devices

Device status:
- Use Device.isOnline and lastSeen from Postgres
- Optionally mark offline if lastSeen is older than N minutes

---

## 6) Security and Ownership
- All reads/writes require session.
- Any device action must validate Device.userId == session.user.id.
- mqtt-server HTTP endpoints should be internal-only, called by backend with a shared secret or allowlist.

---

## 7) Implementation Steps (Order)
1. Add Prisma fields and run migration.
2. Update mqtt-server to handle relay control and persist state.
3. Add TRPC routers for devices, summary, charts, and relay control.
4. Add InfluxDB query helpers in packages/api (or a new server-only module).
5. Build dashboard UI with cards, device list, and charts.
6. Add per-device detail view.
7. Validate with sample telemetry and switching.

---

## Open Questions
- Should relay control topic be device/{serial}/control or a new device/{serial}/relay topic?
- Should current voltage/wattage be computed live from Influx or cached in Postgres?
- Do we need a device-specific time zone for charts?
- What is the expected chart library (Recharts, Chart.js, or custom)?

---

## Deliverables
- MQTT server relay API and topic handling
- TRPC endpoints for dashboard data
- Dashboard UI and per-device view
- Persisted relay state across restarts

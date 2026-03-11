# IoT Energy Monitoring System - Implementation Plan

## 1. System Architecture Overview

The system is designed as a **Monorepo** using Turborepo. It connects IoT devices (ESP32) to a cloud system that processes real-time energy data, manages device access, and provides a user dashboard.

### Core Technologies
- **Runtime**: Bun (Package Manager & Runtime)
- **Monorepo**: Turborepo  
- **IoT/MQTT Handling**: Unified Elysia + Aedes Broker (running in `apps/mqtt-broker`)
- **Frontend/Backend**: Next.js (running in `apps/web`)
- **API Communication**: tRPC (Type-safe API between web and backend)
- **Authentication**: Better-Auth (User auth) & Custom OTP (Device auth)
- **Databases**:
  - **Relational**: Postgres (via Prisma) for Users, Device Metadata, and Relations.
  - **Time-Series**: InfluxDB for high-volume sensor data (Voltage, Amperage, Wattage).
- **UI**: Shadcn UI + Recharts (for data visualization).

---

## 2. Monorepo Structure

```text
/
├── apps/
│   ├── web/             # Next.js Application (Dashboard, User Mgmt)
│   └── mqtt-broker/     # Unified Elysia + Aedes Broker (MQTT + HTTP API)
├── packages/
│   ├── db/              # Prisma Client & Schema (Postgres)
│   ├── api/             # tRPC Router Definition (Shared)
│   ├── auth/            # Better-Auth Configuration
│   ├── env/             # Env variable validation
│   └── ui/              # Shadcn Components
└── docker-compose.yml   # For local Dev (Postgres, InfluxDB)
```

---

## 3. Database Design

### A. Relational Schema (PostgreSQL via Prisma)
Used for structured data: Users, Devices, Permissions.

```prisma
model User {
  id        String   @id @default(cuid())
  email     String   @unique
  name      String?
  devices   Device[]
  // ... better-auth fields
}

model Device {
  id             String   @id @default(cuid())
  serialNumber   String   @unique // Hardcoded in ESP32
  name           String?
  isOnline       Boolean  @default(false)
  isRegistered   Boolean  @default(false) // Can it send data?
  lastSeen       DateTime @updatedAt
  
  // Configuration
  cutOffVoltage  Float?   // For power cut feature
  
  // Relations
  userId         String?
  user           User?    @relation(fields: [userId], references: [id])
  
  otps           DeviceOTP[]
}

model DeviceOTP {
  id        String   @id @default(cuid())
  code      String
  deviceId  String
  expiresAt DateTime
  device    Device   @relation(fields: [deviceId], references: [id])
}
```

### B. Time-Series Schema (InfluxDB)
Used for high-frequency telemetry.

- **Bucket**: `energy_data`
- **Measurement**: `telemetry`
- **Tags**: 
  - `device_id`: (The Prisma Device ID)
- **Fields**:
  - `voltage` (float)
  - `amperage` (float)
  - `wattage` (float)

---

## 4. Workflows & Data Flow

### A. Device Registration Flow (OTP)
1. **Device Config Mode**: ESP32 creates a WiFi AP. User connects and enters WiFi Creds + Server URL.
2. **Handshake**: Device connects to `mqtt-server`.
3. **Verification**: 
   - Device sends `serial_number`.
   - Server checks `Prisma`. If device exists but has `userId: null`, it initiates pairing.
   - Device requests OTP. Server generates OTP, saves to Postgres, sends to Device (via MQTT/Response).
   - User enters OTP in `apps/web` Dashboard to claim the device.
4. **Completion**: Server updates `Device` record sets `userId` = Current User.

### B. Telemetry Data Flow
1. **Source**: ESP32 reads sensors.
2. **Check**: ESP32 pings `mqtt-server` "Can I send?".
3. **Auth**: `mqtt-server` checks Postgres (`Device.isRegistered` && `Device.userId != null`).
   - *If Blocked*: Returns 403/Block command.
   - *If Allowed*: Returns OK.
4. **Transmission**: ESP32 sends JSON payload `{ v: 220, a: 5.2 }` via MQTT/HTTP.
5. **Ingestion**: `mqtt-server` receives data -> writes point to **InfluxDB**.
6. **Real-time**: `mqtt-server` can emit updates via WebSocket (Elysia) to the frontend for live view.

### C. User Dashboard Flow
1. **Login**: User logs in via Better-Auth (Next.js).
2. **View Devices**: tRPC queries Prisma for `User.devices`.
3. **Historical Data**: 
   - User requests "Weekly Graph".
   - tRPC queries **InfluxDB** (via a helper in `apps/web` or proxying through `mqtt-server`).
   - Returns aggregated array `[{ time, value }]`.
4. **Control**: 
   - User clicks "Cut Off Power".
   - tRPC calls `mqtt-server` API -> sends command to ESP32.

---

## 5. Implementation Roadmap

### Phase 1: Infrastructure Setup
- [x] Add `apps/mqtt-server` (Elysia) to monorepo.
- [x] Update `docker-compose` to include InfluxDB.
- [x] Update Prisma Schema with `Device` models.
- [x] Add `@extru/email` package with Resend integration.
- [x] Configure Environment Variables with validation (Zod).

### Phase 2: MQTT Service (Elysia)
- [x] Implement InfluxDB write client.
- [x] Implement Device Auth Logic (Check Prisma status + Cache).
- [x] Implement **Handshake Protocol**: Devices wait for AUTHORIZED status before streaming.
- [x] Implement **Secure Registration**: OTP validation over MQTT.

### Phase 3: Frontend & Dashboard (Next.js)
- [x] Create Premium "Add Device" page (`/devices/add`).
- [x] Implement OTP Trigger API (Emails user code via Resend).
- [ ] Implement Graphs/Charts using `recharts` + Influx Data.
- [ ] Add Real-time status indicators on main Dashboard.

### Phase 4: Hardware & Integration
- [ ] Define precise JSON protocol for ESP32 <-> Server communication.
- [ ] Port Simulation logic to C++/Arduino for ESP32.
- [ ] Implement TLS/SSL for secure production MQTT communication.

---
## 6. Recent Progress Log (February 2026)
- **Handshake Protocol**: Shifted from pervasive DB checks to an "Online Handshake". Devices announce presence; Server checks registration status once and caches it.
- **Resend Service**: Initialized dedicated email package to handle OTPs and system notifications.
- **Provisioning UI**: Built a high-fidelity glassmorphic UI for device pairing.
- **Simulator Suite**: Created automated scripts to test both registered, unregistered, and registration-pending devices in parallel.

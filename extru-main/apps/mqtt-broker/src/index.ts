import { Elysia, t } from "elysia";
import { cors } from "@elysiajs/cors";
import Aedes from "aedes";
import { createServer } from "node:net";
import { prisma } from "@extru/db";
import { env } from "@extru/env";
import { InfluxDB, Point } from "@influxdata/influxdb-client";

// Initialize InfluxDB Client
const influxDB = new InfluxDB({
  url: env.INFLUX_URL,
  token: env.INFLUX_TOKEN,
});
const writeApi = influxDB.getWriteApi(env.INFLUX_ORG, env.INFLUX_BUCKET);
const INFLUX_FLUSH_INTERVAL_MS = 2000;

setInterval(() => {
  writeApi.flush().catch((err) => {
    console.warn("[INFLUX_WARN] Periodic flush failed:", (err as Error).message);
  });
}, INFLUX_FLUSH_INTERVAL_MS);

// ========== CUSTOM MQTT BROKER ==========
const broker = new Aedes({
  id: "EXTRU_MQTT_BROKER",
});

// Local cache for device registration status
const registrationCache = new Map<string, boolean>();
const presenceThrottler = new Map<string, number>();
const DB_UPDATE_INTERVAL_MS = 60000; // Update lastSeen only once every minute

// --- Authentication Logic ---
broker.authenticate = async (client, username, password, callback) => {
  const clientId = client?.id || "unknown";
  console.log(`[AUTH] Client ${clientId} attempting to connect`);

  // Allow anonymous connections for ESP32 devices and internal mqtt-server
  // In production, you might want stricter authentication
  callback(null, true);
};

// --- Authorization Logic ---
broker.authorizePublish = async (client, packet, callback) => {
  const topic = packet.topic;
  const clientId = client?.id || "unknown";

  // ESP32 devices can publish to their own device topics
  // mqtt-server can publish control commands
  console.log(`[PUBLISH] ${clientId} → ${topic}`);
  callback(null);
};

broker.authorizeSubscribe = async (client, sub, callback) => {
  const topic = sub.topic;
  const clientId = client?.id || "unknown";

  console.log(`[SUBSCRIBE] ${clientId} → ${topic}`);
  callback(null, sub);
};

// --- Connection Events ---
broker.on("client", (client) => {
  console.log(`[CONNECT] ✅ Client connected: ${client.id}`);
  // Broadcast Online status if it looks like an ESP32 (serial number format)
  if (client.id.includes("_") || client.id.length > 10) {
    app.server?.publish("telemetry", JSON.stringify({
      type: "status",
      serialNumber: client.id,
      isOnline: true,
      timestamp: new Date().toISOString()
    }));
  }
});

broker.on("clientDisconnect", async (client) => {
  console.log(`[DISCONNECT] ❌ Client disconnected: ${client.id}`);

  const serialNumber = client.id;
  if (serialNumber.includes("_") || serialNumber.length > 10) {
    // Broadcast Offline status
    app.server?.publish("telemetry", JSON.stringify({
      type: "status",
      serialNumber,
      isOnline: false,
      timestamp: new Date().toISOString()
    }));

    // Update DB
    try {
      await prisma.device.update({
        where: { serialNumber },
        data: { isOnline: false },
      });
    } catch (err) {
      console.warn(`[DB_WARN] Could not update offline status for ${serialNumber}:`, (err as Error).message);
    }
  }
});

// --- Message Processing (Same logic as mqtt-server) ---
broker.on("publish", async (packet, client) => {
  if (!client) return;

  const topic = packet.topic.toString();
  const payload = packet.payload.toString();
  const parts = topic.split("/");
  const serialNumber = parts[1];
  const type = parts[2];

  if (!serialNumber || !type) return;

  console.log(`[MESSAGE] ${client.id} published to ${topic}`);

  // --- 1. REGISTRATION HANDSHAKE (On Status/Online) ---
  if (type === "status") {
    const isOnline = payload === "online";

    // Fetch registration status and last known relay state from DB
    let device;
    try {
      device = await prisma.device.findUnique({
        where: { serialNumber },
        select: { isRegistered: true, relayState: true },
      });
    } catch (err) {
      console.error(`[DB_ERROR] Failed to fetch device ${serialNumber} during handshake:`, (err as Error).message);
      return; // Stop processing this status packet
    }

    const isRegistered = !!device?.isRegistered;
    registrationCache.set(serialNumber, isRegistered);

    if (isRegistered) {
      broker.publish(
        {
          cmd: "publish",
          qos: 0,
          dup: false,
          retain: false,
          topic: `device/${serialNumber}/control`,
          payload: Buffer.from(JSON.stringify({
            action: "start",
            relay: device?.relayState ? "on" : "off"
          })),
        },
        () => { },
      );
    } else {
      broker.publish(
        {
          cmd: "publish",
          qos: 0,
          dup: false,
          retain: false,
          topic: `device/${serialNumber}/control`,
          payload: Buffer.from(JSON.stringify({ action: "stop", reason: "unregistered" })),
        },
        () => { },
      );
    }

    // Broadcast Real-time Status to Web Interface
    app.server?.publish("telemetry", JSON.stringify({
      type: "status",
      serialNumber,
      isOnline,
      timestamp: new Date().toISOString()
    }));

    // Update Postgres Status (Resilient)
    try {
      await prisma.device.update({
        where: { serialNumber },
        data: { isOnline, lastSeen: new Date() },
      });
    } catch (err) {
      console.warn(`[DB_WARN] Could not update status for ${serialNumber}:`, (err as Error).message);
    }

    return;
  }

  // --- 2. SECURE OTP REGISTRATION ---
  if (type === "register") {
    try {
      const { otp } = JSON.parse(payload);
      console.log(
        `[AUTH] Registration attempt for ${serialNumber} with OTP: ${otp}`,
      );

      // Find valid OTP in DB
      const validOtp = await prisma.deviceOTP.findFirst({
        where: {
          code: otp,
          expiresAt: { gt: new Date() },
          device: { serialNumber },
        },
        include: { device: true },
      });

      if (validOtp) {
        console.log(`[AUTH] Success! Registering device ${serialNumber}`);

        // 1. Update Device
        await prisma.device.update({
          where: { serialNumber },
          data: { isRegistered: true },
        });

        // 2. Delete used OTP
        await prisma.deviceOTP.delete({ where: { id: validOtp.id } });

        // 3. Update Cache & Notify
        registrationCache.set(serialNumber, true);
        broker.publish(
          {
            cmd: "publish",
            qos: 0,
            dup: false,
            retain: false,
            topic: `device/${serialNumber}/control`,
            payload: Buffer.from(JSON.stringify({
              action: "start",
              message: "Registration Successful",
            })),
          },
          () => { },
        );
      } else {
        console.warn(`[AUTH] Invalid or expired OTP for ${serialNumber}`);
        broker.publish(
          {
            cmd: "publish",
            qos: 0,
            dup: false,
            retain: false,
            topic: `device/${serialNumber}/control`,
            payload: Buffer.from(JSON.stringify({
              action: "error",
              message: "Invalid or expired code",
            })),
          },
          () => { },
        );
      }
    } catch (e) {
      console.error(`[ERROR] Registration failed for ${serialNumber}:`, e);
    }
    return;
  }

  // --- 3. TELEMETRY PROCESSING ---
  if (type === "telemetry") {
    // Check cache first
    let isRegistered = registrationCache.get(serialNumber);

    // Fallback: If not in cache (e.g. server restart), check DB once
    if (isRegistered === undefined) {
      try {
        const device = await prisma.device.findUnique({
          where: { serialNumber },
          select: { isRegistered: true },
        });
        isRegistered = !!device?.isRegistered;
        registrationCache.set(serialNumber, isRegistered);
      } catch (err) {
        console.error(`[DB_ERROR] Failed to check registration for ${serialNumber}:`, (err as Error).message);
        // Default to false but don't cache to allow retry
        return;
      }
    }

    if (!isRegistered) {
      // Silently ignore telemetry if not registered
      return;
    }

    try {
      const data = JSON.parse(payload);

      // Drop fake readings — voltage under 10 is ADC noise, not real mains
      if (typeof data.voltage === "number" && data.voltage < 10) {
        return;
      }

      console.log(`[DATA] Telemetry from ${serialNumber}`);

      const point = new Point("energy_usage")
        .tag("serialNumber", serialNumber)
        .floatField("voltage", data.voltage)
        .floatField("current", data.current)
        .floatField("power", data.power)
        .floatField("energy", data.energy);

      writeApi.writePoint(point);

      // Broadcast to Web Interface
      app.server?.publish("telemetry", JSON.stringify({
        type: "telemetry",
        serialNumber,
        data: {
          voltage: data.voltage,
          current: data.current,
          power: data.power,
          energy: data.energy,
          timestamp: new Date().toISOString()
        }
      }));

      // Throttled Postgres Update (Resilient)
      const lastUpdate = presenceThrottler.get(serialNumber) || 0;
      const now = Date.now();
      if (now - lastUpdate > DB_UPDATE_INTERVAL_MS) {
        presenceThrottler.set(serialNumber, now);
        try {
          await prisma.device.update({
            where: { serialNumber },
            data: { lastSeen: new Date(), isOnline: true },
          });
        } catch (err) {
          const msg = (err as Error).message;
          console.warn(`[DB_WARN] Could not update presence for ${serialNumber}:`, msg);
          // If the device record no longer exists, it was unregistered
          if (msg.includes("not found")) {
            console.log(`[CACHE] Device ${serialNumber} no longer in DB — clearing cache and sending stop`);
            registrationCache.set(serialNumber, false);
            presenceThrottler.delete(serialNumber);
            broker.publish(
              {
                cmd: "publish",
                qos: 0,
                dup: false,
                retain: false,
                topic: `device/${serialNumber}/control`,
                payload: Buffer.from(JSON.stringify({ action: "stop", reason: "unregistered" })),
              },
              () => { },
            );
          }
        }
      }
    } catch (e) {
      console.error(`[ERROR] Processing telemetry for ${serialNumber}:`, e);
    }
  }

  // --- 4. RELAY STATE UPDATES (DEVICE -> SERVER) ---
  if (type === "relay") {
    try {
      const data = JSON.parse(payload) as { state?: string; relay?: boolean };
      const relayState =
        typeof data.relay === "boolean"
          ? data.relay
          : data.state === "on"
            ? true
            : data.state === "off"
              ? false
              : undefined;

      if (relayState === undefined) return;

      // Log to InfluxDB for History
      const relayPoint = new Point("relay_events")
        .tag("serialNumber", serialNumber)
        .booleanField("state", relayState);
      writeApi.writePoint(relayPoint);

      // Broadcast to Web Interface
      app.server?.publish("telemetry", JSON.stringify({
        type: "relay",
        serialNumber,
        state: relayState,
        timestamp: new Date().toISOString()
      }));

      try {
        await prisma.device.update({
          where: { serialNumber },
          data: { relayState, relayUpdatedAt: new Date(), isOnline: true },
        });
      } catch (err) {
        console.warn(`[DB_WARN] Could not update relay state for ${serialNumber}:`, (err as Error).message);
      }
    } catch (e) {
      console.error(`[ERROR] Processing relay for ${serialNumber}:`, e);
    }
  }
});

// --- Error Handling ---
broker.on("clientError", (client, err) => {
  console.error(`[ERROR] Client ${client?.id}:`, err.message);
});

broker.on("connectionError", (client, err) => {
  console.error(`[ERROR] Connection ${client?.id}:`, err.message);
});

// ========== ELYSIA HTTP SERVER ==========
const app = new Elysia()
  .use(cors())
  .get("/", () => "EXTRU MQTT Broker with Elysia.js")
  .get("/health", () => ({
    status: "ok",
    broker: "running",
    clients: broker.connectedClients
  }))
  .post("/devices/:serial/kick", async ({ params, headers, set }) => {
    if (env.MQTT_BROKER_API_KEY) {
      const key = headers["x-broker-key"];
      if (key !== env.MQTT_BROKER_API_KEY) {
        set.status = 401;
        return { success: false, message: "Unauthorized" };
      }
    }

    const serialNumber = params.serial;

    // Clear registration cache so broker stops accepting telemetry
    registrationCache.set(serialNumber, false);
    presenceThrottler.delete(serialNumber);

    // Send "stop" control message so the ESP32 sets isAuthenticated = false
    broker.publish(
      {
        cmd: "publish",
        qos: 0,
        dup: false,
        retain: false,
        topic: `device/${serialNumber}/control`,
        payload: Buffer.from(JSON.stringify({ action: "stop", reason: "unregistered" })),
      },
      () => { },
    );

    console.log(`[KICK] Device ${serialNumber} deregistered and notified`);
    return { success: true };
  }, {
    params: t.Object({ serial: t.String() }),
    response: {
      200: t.Object({ success: t.Literal(true) }),
      401: t.Object({ success: t.Literal(false), message: t.String() }),
    },
  })
  .post("/devices/:serial/relay", async ({ params, body, headers, set }) => {
    if (env.MQTT_BROKER_API_KEY) {
      const key = headers["x-broker-key"];
      if (key !== env.MQTT_BROKER_API_KEY) {
        set.status = 401;
        return { success: false, message: "Unauthorized" };
      }
    }

    const serialNumber = params.serial;
    const relayState =
      typeof body.relay === "boolean"
        ? body.relay
        : body.state === "on"
          ? true
          : body.state === "off"
            ? false
            : undefined;

    if (relayState === undefined) {
      set.status = 400;
      return { success: false, message: "Invalid relay state" };
    }

    // Publish control command via broker
    broker.publish(
      {
        cmd: "publish",
        qos: 0,
        dup: false,
        retain: false,
        topic: `device/${serialNumber}/control`,
        payload: Buffer.from(JSON.stringify({ action: "relay", state: relayState ? "on" : "off" })),
      },
      () => { },
    );

    // Broadcast immediate feedback to Web Interface
    app.server?.publish("telemetry", JSON.stringify({
      type: "relay",
      serialNumber,
      state: relayState,
      timestamp: new Date().toISOString(),
      note: "command_sent"
    }));

    try {
      await prisma.device.update({
        where: { serialNumber },
        data: { relayState, relayUpdatedAt: new Date() },
      });
    } catch (err) {
      console.warn(`[DB_WARN] Could not update relay state via HTTP for ${serialNumber}:`, (err as Error).message);
    }

    return { success: true, relayState };
  }, {
    params: t.Object({
      serial: t.String(),
    }),
    body: t.Object({
      state: t.Optional(t.Union([t.Literal("on"), t.Literal("off")])),
      relay: t.Optional(t.Boolean()),
    }),
    response: {
      200: t.Object({
        success: t.Literal(true),
        relayState: t.Boolean(),
      }),
      400: t.Object({
        success: t.Literal(false),
        message: t.String(),
      }),
      401: t.Object({
        success: t.Literal(false),
        message: t.String(),
      }),
    },
  })
  .ws("/ws", {
    open(ws) {
      ws.subscribe("telemetry");
      console.log(`[WS] Dashboard client connected: ${ws.id}`);
    },
    message(ws, message) {
      console.log(`[WS] Message from ${ws.id}:`, message);
    },
    close(ws) {
      ws.unsubscribe("telemetry");
      console.log(`[WS] Dashboard client disconnected: ${ws.id}`);
    }
  })
  .listen({
    port: 3002,
    hostname: "0.0.0.0"
  });

// ========== TCP MQTT SERVER ==========
const mqttPort = parseInt(env.MQTT_BROKER_PORT);
const tcpServer = createServer(broker.handle);

tcpServer.on("error", (err: NodeJS.ErrnoException) => {
  if (err.code === "EADDRINUSE") {
    console.error(`❌ Port ${mqttPort} is already in use. Try:`, [
      `  netstat -ano | findstr :${mqttPort}  (to find the process)`,
      `  Kill the process or change MQTT_BROKER_PORT in .env`,
    ].join("\n"));
    process.exit(1);
  } else if (err.code === "EACCES") {
    console.error(`❌ Permission denied to bind to port ${mqttPort}`);
    process.exit(1);
  } else {
    console.error(`❌ Server error:`, err.message);
    process.exit(1);
  }
});

tcpServer.listen(mqttPort, "0.0.0.0", () => {
  console.log(`🚀 MQTT Broker running on port ${mqttPort}`);
  console.log(`📡 Ready to accept connections from ESP32 devices`);
});

console.log(
  `🦊 Elysia HTTP Server running at ${app.server?.hostname}:${app.server?.port}`,
);

// Graceful shutdown
process.on("SIGINT", () => {
  console.log("\n🛑 Shutting down MQTT Broker...");
  writeApi.close().catch((err) => {
    console.warn("[INFLUX_WARN] Failed to close write API:", (err as Error).message);
  }).finally(() => {
    broker.close(() => {
      tcpServer.close(() => {
        process.exit(0);
      });
    });
  });
});
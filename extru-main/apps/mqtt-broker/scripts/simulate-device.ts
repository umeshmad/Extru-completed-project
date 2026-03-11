import mqtt from "mqtt";
import { env } from "@extru/env";

const SERIAL = process.argv[2] || "ESP32_MOCK_DEVICE";
const _DEVICE_NAME = "Living Room Outlet";

console.log(`[SIM] Using serial: ${SERIAL}`);

let isLocallyRegistered = false; // Start unauthorized, wait for server handshake
let telemetryInterval: ReturnType<typeof setInterval> | null = null;

async function main() {
  console.log(
    `[${SERIAL}] Initialized. Waiting for server registration check...`,
  );

  const client = mqtt.connect(env.MQTT_URL);

  client.on("connect", () => {
    console.log(`[${SERIAL}] Connected to MQTT broker.`);

    // Subscribe to control topic to receive registration status / commands
    client.subscribe(`device/${SERIAL}/control`, (err: Error | null) => {
      if (!err) console.log(`[${SERIAL}] Subscribed to control topic`);
    });

    // Announce online - this triggers the server-side registration check (handshake)
    client.publish(`device/${SERIAL}/status`, "online");
  });

  client.on("message", (topic: string, message: Buffer) => {
    if (topic === `device/${SERIAL}/control`) {
      try {
        const cmd = JSON.parse(message.toString());
        console.log(`[${SERIAL}] [CONTROL] Received command:`, cmd);

        if (cmd.action === "stop" && cmd.reason === "unregistered") {
          console.error(
            `[${SERIAL}] !!! Server rejected telemetry: Device is not registered !!!`,
          );
          isLocallyRegistered = false;
          stopTelemetry();
        } else if (cmd.action === "start") {
          console.log(
            `[${SERIAL}] Registration confirmed. Relay set to: ${cmd.relay || "unchanged"}. Resuming telemetry.`,
          );
          isLocallyRegistered = true;
          startTelemetry(client);
        }
      } catch (e) {
        console.error(`[${SERIAL}] Error parsing control message`, e);
      }
    }
  });

  client.on("error", (err: Error) => {
    console.error(`[${SERIAL}] MQTT Error:`, err);
  });
}

function startTelemetry(client: mqtt.MqttClient) {
  if (telemetryInterval || !isLocallyRegistered) return;

  console.log(`[${SERIAL}] Starting telemetry stream...`);
  telemetryInterval = setInterval(() => {
    const voltage = 220 + (Math.random() * 5 - 2.5);
    const current = 5 + (Math.random() * 2 - 1);
    const power = voltage * current;
    const energy = 100 + Math.random();

    const payload = JSON.stringify({
      voltage: parseFloat(voltage.toFixed(2)),
      current: parseFloat(current.toFixed(2)),
      power: parseFloat(power.toFixed(2)),
      energy: parseFloat(energy.toFixed(2)),
    });

    console.log(`[${SERIAL}] [TELEMETRY] Sending:`, payload);
    client.publish(`device/${SERIAL}/telemetry`, payload);
  }, 2000);
}

function stopTelemetry() {
  if (telemetryInterval) {
    clearInterval(telemetryInterval);
    telemetryInterval = null;
    console.log(`[${SERIAL}] Telemetry stream stopped.`);
  }
}

main().catch((err) => {
  console.error("Simulation error:", err);
  process.exit(1);
});

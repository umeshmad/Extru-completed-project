import mqtt from "mqtt";
import { env } from "@extru/env";

const SERIAL = "UNREGISTERED_DEVICE_999";

let isLocallyRegistered = false;
let telemetryInterval: ReturnType<typeof setInterval> | null = null;

async function main() {
  console.log(
    `[${SERIAL}] Initialized. Waiting for server registration check...`,
  );

  const client = mqtt.connect(env.MQTT_URL);

  client.on("connect", () => {
    console.log(`[${SERIAL}] Connected to MQTT broker.`);

    // Subscribe to control topic to see server rejections
    client.subscribe(`device/${SERIAL}/control`, (err: Error | null) => {
      if (!err) console.log(`[${SERIAL}] Subscribed to control topic`);
    });

    // Announce online - triggers handshake
    client.publish(`device/${SERIAL}/status`, "online");
  });

  client.on("message", (topic: string, message: Buffer) => {
    if (topic === `device/${SERIAL}/control`) {
      try {
        const cmd = JSON.parse(message.toString());
        console.log(`[${SERIAL}] [CONTROL] Received command:`, cmd);

        if (cmd.action === "stop") {
          console.error(
            `[${SERIAL}] !!! Server rejected our handshake: ${cmd.reason} !!!`,
          );
          isLocallyRegistered = false;
          stopTelemetry();
        } else if (cmd.action === "start") {
          console.log(`[${SERIAL}] Handshake successful. Device authorized.`);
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
    const payload = JSON.stringify({
      voltage: 230,
      current: 1.5,
      power: 345,
      energy: 50.2,
    });

    console.log(`[${SERIAL}] [TELEMETRY] Sending:`, payload);
    client.publish(`device/${SERIAL}/telemetry`, payload);
  }, 5000);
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

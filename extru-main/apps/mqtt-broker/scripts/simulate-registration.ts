import mqtt from "mqtt";
import { env } from "@extru/env";

// Use a new serial for this test
const SERIAL = `ESP32_SECURE_PROTO_${Math.floor(Math.random() * 1000)}`;
const _DEVICE_NAME = "Smart Inverter";

let _isLocallyRegistered = false;
let telemetryInterval: ReturnType<typeof setInterval> | null = null;

async function main() {
  console.log(`[${SERIAL}] --- SECURE REGISTRATION SIMULATOR ---`);
  console.log(`[${SERIAL}] Serial Number: ${SERIAL}`);

  // In a real device, this would be hardcoded or set via BLE/WiFi Config mode
  const client = mqtt.connect(env.MQTT_URL);

  client.on("connect", () => {
    console.log(`[${SERIAL}] Connected to MQTT broker.`);

    client.subscribe(`device/${SERIAL}/control`, (err: Error | null) => {
      if (!err) console.log(`[${SERIAL}] Listening for commands...`);
    });

    // Step 1: Tell server we are here
    console.log(`[${SERIAL}] Sending status: online...`);
    client.publish(`device/${SERIAL}/status`, "online");
  });

  client.on("message", async (topic: string, message: Buffer) => {
    if (topic === `device/${SERIAL}/control`) {
      try {
        const cmd = JSON.parse(message.toString());

        if (cmd.action === "stop" && cmd.reason === "unregistered") {
          console.log(`\n[${SERIAL}] !!! SERVER: DEVICE NOT REGISTERED !!!`);
          console.log(
            `[${SERIAL}] Flow: Please go to the Web Dashboard and add device ${SERIAL}`,
          );
          console.log(
            `[${SERIAL}] Once you receive an email code, enter it below.`,
          );

          await askForOTP(client);
        } else if (cmd.action === "start") {
          console.log(
            `\n[${SERIAL}] >>> SUCCESS: ${cmd.message || "Authorized"} <<<`,
          );
          _isLocallyRegistered = true;
          startTelemetry(client);
        } else if (cmd.action === "error") {
          console.error(`\n[${SERIAL}] XXX ERROR: ${cmd.message} XXX`);
          await askForOTP(client);
        }
      } catch (e) {
        console.error("Error parsing message", e);
      }
    }
  });
}

async function askForOTP(client: mqtt.MqttClient) {
  const readline = await import("node:readline/promises");
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  console.log(`\n[${SERIAL}] ------------------------------------------`);
  console.log(`[${SERIAL}] Waiting for secure handshake code...`);
  const otp = await rl.question(`[${SERIAL}] Enter 6-digit OTP from Email: `);

  if (otp.trim().length === 6) {
    console.log(`[${SERIAL}] Submitting OTP: ${otp.trim()}...`);
    client.publish(
      `device/${SERIAL}/register`,
      JSON.stringify({ otp: otp.trim() }),
    );
  } else {
    console.error(`[${SERIAL}] Invalid format. Please run simulation again.`);
  }

  rl.close();
}

function startTelemetry(client: mqtt.MqttClient) {
  if (telemetryInterval) return;

  console.log(`[${SERIAL}] Starting telemetry stream...`);
  telemetryInterval = setInterval(() => {
    const payload = JSON.stringify({
      voltage: 231,
      current: 0.5,
      power: 115.5,
      energy: 12.4,
    });
    console.log(`[${SERIAL}] [TELEMETRY] Sending:`, payload);
    client.publish(`device/${SERIAL}/telemetry`, payload);
  }, 5000);
}

main().catch((err) => {
  console.error("Simulation error:", err);
  process.exit(1);
});

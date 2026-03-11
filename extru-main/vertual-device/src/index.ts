import { config as loadEnv } from "dotenv";
import mqtt from "mqtt";
import readline from "node:readline";
import { z } from "zod";

loadEnv();
loadEnv({ path: "../.env", override: false });

const EnvSchema = z.object({
  MQTT_URL: z.url(),
  VD_SERIAL: z.string().optional(),
  VD_DEVICE_NAME: z.string().optional(),
  VD_OTP: z.string().optional(),
  VD_INTERVAL_MS: z.coerce.number().int().positive().optional(),
  VD_BASE_VOLTAGE: z.coerce.number().positive().optional(),
  VD_BASE_CURRENT: z.coerce.number().positive().optional(),
  VD_LOAD_PROFILE: z.enum(["idle", "constant", "varying", "realistic"]).optional(),
});

const env = EnvSchema.parse(process.env);

const serial = env.VD_SERIAL ?? `ESP32_VIRTUAL_${Math.floor(Math.random() * 100000)}`;
const deviceName = env.VD_DEVICE_NAME ?? "Virtual Device";
const telemetryIntervalMs = env.VD_INTERVAL_MS ?? 1000; // 1 second for realistic updates

// Load profile options: idle, constant, varying, realistic
type LoadProfile = "idle" | "constant" | "varying" | "realistic";
let currentLoadProfile: LoadProfile = (env.VD_LOAD_PROFILE as LoadProfile) ?? "realistic";

let isAuthenticated = false;
let relayState = false;
let telemetryTimer: NodeJS.Timeout | null = null;
let energyWh = 0;
let lastTelemetryAt = Date.now();
let isPaused = false;

const telemetryState = {
  voltage: env.VD_BASE_VOLTAGE ?? 230,
  current: env.VD_BASE_CURRENT ?? 0.8,
  temperature: 35, // Simulated device temperature (°C)
};

const controlTopic = `device/${serial}/control`;
const statusTopic = `device/${serial}/status`;
const registerTopic = `device/${serial}/register`;
const telemetryTopic = `device/${serial}/telemetry`;
const relayTopic = `device/${serial}/relay`;

const client = mqtt.connect(env.MQTT_URL, {
  clientId: `${serial}_sim_${Math.floor(Math.random() * 9999)}`,
  reconnectPeriod: 2000,
  clean: true,
  will: {
    topic: statusTopic,
    payload: "offline",
    qos: 0,
    retain: false,
  },
});

function round2(value: number) {
  return Math.round(value * 100) / 100;
}

function publishStatus(status: "online" | "offline") {
  client.publish(statusTopic, status);
  console.log(`[${serial}] [STATUS] ${status}`);
}

function publishRelay(nextRelayState: boolean) {
  const payload = JSON.stringify({ state: nextRelayState ? "on" : "off" });
  client.publish(relayTopic, payload);
  console.log(`[${serial}] [RELAY] Published relay=${nextRelayState ? "on" : "off"}`);
}

function publishRegisterOtp(otp: string) {
  const normalized = otp.trim();
  if (!/^\d{6}$/.test(normalized)) {
    console.log(`[${serial}] [AUTH] OTP must be exactly 6 digits.`);
    return;
  }

  const payload = JSON.stringify({ otp: normalized });
  client.publish(registerTopic, payload);
  console.log(`[${serial}] [AUTH] OTP submitted.`);
}

/**
 * Load profile simulation:
 * - idle: minimal power (10% baseline)
 * - constant: steady current
 * - varying: random variations ±20%
 * - realistic: cycles through load patterns
 */
function getLoadFactor(): number {
  if (currentLoadProfile === "idle") {
    return 0.1; // 10% of baseline
  }
  if (currentLoadProfile === "constant") {
    return 1.0;
  }
  if (currentLoadProfile === "varying") {
    // ±20% random variation
    return 0.8 + Math.random() * 0.4;
  }
  if (currentLoadProfile === "realistic") {
    // Cycle through realistic patterns: idle (20%) -> low (40%) -> medium (70%) -> high (100%)
    const cycle = Math.floor((Date.now() / 10000) % 4); // 10s per phase
    const patterns = [0.2, 0.4, 0.7, 1.0];
    const base = patterns[cycle];
    return base * (0.9 + Math.random() * 0.2); // ±10% variation
  }
  return 1.0;
}

function getTelemetryPayload() {
  // When relay is OFF, send 0 current and power, maintain voltage
  if (!relayState || isPaused) {
    return {
      voltage: round2(telemetryState.voltage),
      current: 0,
      power: 0,
      energy: round2(energyWh), // Frozen when off
      temperature: round2(telemetryState.temperature),
    };
  }

  // When relay is ON, generate realistic telemetry
  const loadFactor = getLoadFactor();
  
  // Voltage: natural AC mains variation ±1.5%
  telemetryState.voltage += (Math.random() - 0.5) * 3;
  telemetryState.voltage = Math.max(215, Math.min(245, telemetryState.voltage));

  // Current: scales with load factor, add 5% noise
  const baselineCurrentVariance = loadFactor * (env.VD_BASE_CURRENT ?? 0.8);
  const noise = (Math.random() - 0.5) * baselineCurrentVariance * 0.1;
  telemetryState.current = baselineCurrentVariance + noise;
  telemetryState.current = Math.max(0.01, Math.min(16, telemetryState.current));

  // Temperature: slowly drift based on load
  const tempTarget = 35 + loadFactor * 25; // 35°C idle, 60°C at full load
  telemetryState.temperature += (tempTarget - telemetryState.temperature) * 0.05; // Slow thermal response
  telemetryState.temperature = Math.max(30, Math.min(80, telemetryState.temperature));

  const power = telemetryState.voltage * telemetryState.current;
  const now = Date.now();
  const dtHours = (now - lastTelemetryAt) / 3600000;
  lastTelemetryAt = now;
  energyWh += power * dtHours;

  return {
    voltage: round2(telemetryState.voltage),
    current: round2(telemetryState.current),
    power: round2(power),
    energy: round2(energyWh),
    temperature: round2(telemetryState.temperature),
  };
}

function startTelemetry() {
  if (telemetryTimer || !isAuthenticated) {
    return;
  }

  lastTelemetryAt = Date.now();
  telemetryTimer = setInterval(() => {
    const payload = getTelemetryPayload();
    const body = JSON.stringify(payload);
    client.publish(telemetryTopic, body);
    console.log(`[${serial}] [TELEMETRY] ${body}`);
  }, telemetryIntervalMs);

  console.log(`[${serial}] [TELEMETRY] started (${telemetryIntervalMs}ms, profile: ${currentLoadProfile})`);
}

function stopTelemetry() {
  if (!telemetryTimer) {
    return;
  }

  clearInterval(telemetryTimer);
  telemetryTimer = null;
  console.log(`[${serial}] [TELEMETRY] stopped`);
}

async function requestOtpIfNeeded(reason: string) {
  if (env.VD_OTP && /^\d{6}$/.test(env.VD_OTP.trim())) {
    console.log(`[${serial}] [AUTH] auto-submitting OTP (${reason})`);
    publishRegisterOtp(env.VD_OTP);
    return;
  }

  if (!process.stdin.isTTY) {
    console.log(`[${serial}] [AUTH] OTP required (${reason}). Set VD_OTP or use interactive terminal.`);
    return;
  }

  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const otp = await new Promise<string>((resolve) => {
    rl.question(`[${serial}] Enter 6-digit OTP: `, resolve);
  });
  rl.close();

  publishRegisterOtp(otp);
}

function handleControlMessage(raw: Buffer) {
  let msg: unknown;
  try {
    msg = JSON.parse(raw.toString());
  } catch {
    console.log(`[${serial}] [CONTROL] Invalid JSON: ${raw.toString()}`);
    return;
  }

  const parsed = z
    .object({
      action: z.string(),
      reason: z.string().optional(),
      message: z.string().optional(),
      relay: z.enum(["on", "off"]).optional(),
      state: z.enum(["on", "off"]).optional(),
    })
    .safeParse(msg);

  if (!parsed.success) {
    console.log(`[${serial}] [CONTROL] Unsupported payload: ${raw.toString()}`);
    return;
  }

  const cmd = parsed.data;
  console.log(`[${serial}] [CONTROL] ${JSON.stringify(cmd)}`);

  if (cmd.action === "start") {
    isAuthenticated = true;
    if (cmd.relay) {
      relayState = cmd.relay === "on";
      publishRelay(relayState);
    }
    startTelemetry();
    return;
  }

  if (cmd.action === "stop") {
    isAuthenticated = false;
    relayState = false;
    stopTelemetry();
    publishRelay(relayState);
    requestOtpIfNeeded(cmd.reason ?? "unregistered").catch((error) => {
      console.error(`[${serial}] [AUTH] OTP request error`, error);
    });
    return;
  }

  if (cmd.action === "error") {
    isAuthenticated = false;
    relayState = false;
    stopTelemetry();
    publishRelay(relayState);
    requestOtpIfNeeded(cmd.message ?? "registration error").catch((error) => {
      console.error(`[${serial}] [AUTH] OTP request error`, error);
    });
    return;
  }

  if (cmd.action === "relay" && cmd.state) {
    if (!isAuthenticated) {
      console.log(`[${serial}] [RELAY] ignored while unauthenticated`);
      return;
    }
    relayState = cmd.state === "on";
    publishRelay(relayState);
  }
}

function printHelp() {
  console.log(`\n═══════════════════════════════════════════`);
  console.log(`[${serial}] VIRTUAL DEVICE TERMINAL - Commands:`);
  console.log(`═══════════════════════════════════════════`);
  console.log(`
Status & Control:
  help                     Show this help menu
  status                   Publish online handshake
  state                    Print local simulator state
  otp <6-digit>           Submit OTP for registration

Power Management:
  relay on|off            Toggle relay power state
  telemetry on|off        Start/stop telemetry stream
  pause                   Pause telemetry (simulate offline)
  resume                  Resume telemetry

Load Simulation:
  load <profile>          Set load profile:
                          - idle: 10% baseline power
                          - constant: steady current
                          - varying: ±20% random variation
                          - realistic: cycles through patterns
  load status             Show current load profile
  voltage <0-300>         Set base voltage (mV)
  current <0-16>          Set base current (A)

Examples:
  load realistic           Enable realistic load cycling
  relay on                 Turn relay on
  load idle                Simulate idle state
  voltage 230              Set 230V baseline
═══════════════════════════════════════════\n`);
}

function printState() {
  const running = !!telemetryTimer;
  const telemetry = getTelemetryPayload();
  console.log(`
[${serial}] ════ DEVICE STATE ════
  Name: ${deviceName}
  Serial: ${serial}
  
  Authentication: ${isAuthenticated ? "✓ Authenticated" : "✗ Not authenticated"}
  Relay State: ${relayState ? "ON" : "OFF"} (Power)
  Telemetry: ${running ? "● RUNNING" : "○ STOPPED"} @ ${telemetryIntervalMs}ms
  Paused: ${isPaused ? "YES" : "NO"}
  
  Load Profile: ${currentLoadProfile.toUpperCase()}
  Voltage: ${telemetry.voltage}V (base: ${telemetryState.voltage.toFixed(1)}V)
  Current: ${telemetry.current}A
  Power: ${telemetry.power}W
  Energy: ${telemetry.energy}Wh
  Temperature: ${telemetry.temperature}°C
  
  Uptime: ${Math.floor((Date.now() - lastTelemetryAt) / 1000)}s since last publish
[${serial}] ═════════════════════\n`);
}

function startCommandConsole() {
  if (!process.stdin.isTTY) {
    return;
  }

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
    prompt: `[${serial}] > `,
  });

  printHelp();
  rl.prompt();

  rl.on("line", (line) => {
    const [cmd, ...rest] = line.trim().split(/\s+/);

    if (!cmd) {
      rl.prompt();
      return;
    }

    try {
      if (cmd === "help") {
        printHelp();
      } else if (cmd === "status") {
        publishStatus("online");
      } else if (cmd === "otp") {
        publishRegisterOtp(rest[0] ?? "");
      } else if (cmd === "state") {
        printState();
      } else if (cmd === "relay") {
        const next = rest[0] === "on" ? true : rest[0] === "off" ? false : undefined;
        if (next === undefined) {
          console.log(`[${serial}] Usage: relay on|off`);
        } else {
          relayState = next;
          publishRelay(next);
        }
      } else if (cmd === "telemetry") {
        if (rest[0] === "on") {
          isAuthenticated = true;
          startTelemetry();
        } else if (rest[0] === "off") {
          stopTelemetry();
        } else {
          console.log(`[${serial}] Usage: telemetry on|off`);
        }
      } else if (cmd === "pause") {
        if (!telemetryTimer) {
          console.log(`[${serial}] Telemetry not running`);
        } else {
          isPaused = true;
          console.log(`[${serial}] [TELEMETRY] paused (still publishing with 0 power)`);
        }
      } else if (cmd === "resume") {
        isPaused = false;
        console.log(`[${serial}] [TELEMETRY] resumed`);
      } else if (cmd === "load") {
        const subCmd = rest[0];
        if (subCmd === "status") {
          console.log(`[${serial}] Current load profile: ${currentLoadProfile}`);
        } else if (["idle", "constant", "varying", "realistic"].includes(subCmd)) {
          currentLoadProfile = subCmd as LoadProfile;
          console.log(`[${serial}] Load profile set to: ${currentLoadProfile}`);
        } else {
          console.log(`[${serial}] Usage: load <idle|constant|varying|realistic|status>`);
        }
      } else if (cmd === "voltage") {
        const voltage = parseFloat(rest[0] ?? "");
        if (Number.isNaN(voltage) || voltage < 0 || voltage > 300) {
          console.log(`[${serial}] Usage: voltage <0-300>`);
        } else {
          telemetryState.voltage = voltage;
          console.log(`[${serial}] Voltage baseline set to ${voltage}V`);
        }
      } else if (cmd === "current") {
        const current = parseFloat(rest[0] ?? "");
        if (Number.isNaN(current) || current < 0 || current > 16) {
          console.log(`[${serial}] Usage: current <0-16>`);
        } else {
          telemetryState.current = current;
          console.log(`[${serial}] Current baseline set to ${current}A`);
        }
      } else {
        console.log(`[${serial}] Unknown command. Type 'help' for available commands.`);
      }
    } catch (error) {
      console.error(`[${serial}] Command error:`, error instanceof Error ? error.message : error);
    }

    rl.prompt();
  });
}

client.on("connect", () => {
  console.log(`[${serial}] connected as ${deviceName}`);
  client.subscribe(controlTopic, (error) => {
    if (error) {
      console.error(`[${serial}] subscribe error`, error.message);
      return;
    }
    console.log(`[${serial}] subscribed -> ${controlTopic}`);
  });

  publishStatus("online");
});

client.on("reconnect", () => {
  console.log(`[${serial}] reconnecting...`);
});

client.on("error", (error) => {
  console.error(`[${serial}] mqtt error: ${error.message}`);
});

client.on("message", (topic, payload) => {
  if (topic === controlTopic) {
    handleControlMessage(payload);
  }
});

function gracefulExit() {
  stopTelemetry();
  if (client.connected) {
    publishStatus("offline");
  }

  client.end(true, {}, () => {
    process.exit(0);
  });
}

process.on("SIGINT", gracefulExit);
process.on("SIGTERM", gracefulExit);

console.log(`\n[${serial}] starting virtual device`);
console.log(`[${serial}] device name: ${deviceName}`);
console.log(`[${serial}] mqtt url: ${env.MQTT_URL}`);
console.log(`[${serial}] load profile: ${currentLoadProfile}`);
console.log(`[${serial}] telemetry interval: ${telemetryIntervalMs}ms`);
console.log(`\n[${serial}] MQTT Topics:`);
console.log(`  status    → ${statusTopic}`);
console.log(`  register  → ${registerTopic}`);
console.log(`  telemetry → ${telemetryTopic}`);
console.log(`  relay     → ${relayTopic}`);
console.log(`  control   ← ${controlTopic}\n`);

startCommandConsole();

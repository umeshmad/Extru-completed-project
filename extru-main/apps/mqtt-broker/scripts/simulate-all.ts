import { spawn } from "node:child_process";

const envFile = "../../.env";
const serial = process.argv[2];

function runScript(path: string, args: string[] = []) {
  const proc = spawn("bun", ["run", "--env-file", envFile, path, ...args], {
    stdio: "inherit",
    shell: true,
  });

  proc.on("error", (err: Error) => {
    console.error(`Failed to start ${path}:`, err);
  });
}

console.log("--- Starting Dual Simulation Mode ---");
runScript("scripts/simulate-device.ts", serial ? [serial] : []);
runScript("scripts/simulate-unregistered.ts");

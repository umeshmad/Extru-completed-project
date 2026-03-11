import { DocSection, CodeBlock, Card } from "@/components/doc-components";

export default function DeviceSetup() {
  return (
    <div className="space-y-12">
      <div>
        <h1 className="text-4xl font-bold">Device Setup Guide</h1>
        <p className="mt-4 text-lg text-gray-400">
          Configure and deploy ESP32 devices to your Extru system
        </p>
      </div>

      <DocSection title="Hardware Requirements">
        <div className="space-y-3">
          {[
            "ESP32 Development Board (any variant)",
            "USB Cable for programming",
            "WiFi access point (2.4GHz or 5GHz)",
            "Power supply (5V, minimum 500mA)",
            "Current/voltage sensor module (ACS712 or similar)",
            "Relay module (optional, for remote control)",
          ].map((item) => (
            <div key={item} className="flex items-center gap-3">
              <span className="text-cyan-400">✓</span>
              <span className="text-gray-300">{item}</span>
            </div>
          ))}
        </div>
      </DocSection>

      <DocSection title="1. Install Arduino IDE">
        <ol className="space-y-4">
          <li className="text-gray-300">
            Download{" "}
            <a
              href="https://www.arduino.cc/en/software"
              target="_blank"
              rel="noopener noreferrer"
              className="text-cyan-400 hover:underline"
            >
              Arduino IDE 2.0+
            </a>
          </li>
          <li className="text-gray-300">
            Open Arduino IDE → File → Preferences
          </li>
          <li className="text-gray-300">
            Add ESP32 board URL:
            <CodeBlock language="text">
{`https://espressif.github.io/arduino-esp32/package_esp32_index.json`}
            </CodeBlock>
          </li>
          <li className="text-gray-300">
            Go to Tools → Board Manager → Search "ESP32" → Install
          </li>
        </ol>
      </DocSection>

      <DocSection title="2. Hardware Connections">
        <div className="glass rounded-lg p-6">
          <h3 className="mb-4 font-semibold text-white">Sensor Wiring</h3>
          <CodeBlock language="text">
{`ACS712 (Current Sensor) → ESP32
- VCC → 5V
- GND → GND
- OUT → GPIO 36 (ADC0)

Voltage Monitor → GPIO 39 (ADC3)
Power Relay → GPIO 26 (optional)`}
          </CodeBlock>
        </div>
      </DocSection>

      <DocSection title="3. Update Configuration">
        <p className="mb-4 text-gray-400">
          Edit the firmware sketch with your device details:
        </p>
        <CodeBlock language="cpp">
{`#define WIFI_SSID "Your_WiFi_SSID"
#define WIFI_PASSWORD "Your_WiFi_Password"

#define MQTT_BROKER "broker.your-domain.com"
#define MQTT_PORT 1884
#define MQTT_USER "device"
#define MQTT_PASS "device_password"

#define DEVICE_SERIAL "ESP32_001"
#define DEVICE_OTP "123456"  // From dashboard`}
        </CodeBlock>
      </DocSection>

      <DocSection title="4. Flash the Device">
        <ol className="space-y-4">
          <li className="text-gray-300">
            Connect ESP32 to computer via USB cable
          </li>
          <li className="text-gray-300">
            In Arduino IDE: Tools → Board → Select your ESP32 model
          </li>
          <li className="text-gray-300">
            Tools → Port → Select the USB port
          </li>
          <li className="text-gray-300">
            Tools → Upload Speed → 921600
          </li>
          <li className="text-gray-300">
            Click Upload button (→ icon)
          </li>
          <li className="text-gray-300">
            Wait for "Done uploading" message
          </li>
        </ol>
      </DocSection>

      <DocSection title="5. Register Device in Dashboard">
        <ol className="space-y-4">
          <li className="text-gray-300">
            <strong>Login:</strong> Open http://localhost:3000 and sign in with
            Google
          </li>
          <li className="text-gray-300">
            <strong>Add Device:</strong> Navigate to Devices → Add Device
          </li>
          <li className="text-gray-300">
            <strong>Enter Serial:</strong> Use the DEVICE_SERIAL from firmware
            (e.g., "ESP32_001")
          </li>
          <li className="text-gray-300">
            <strong>Get OTP:</strong> A 6-digit code will be generated
          </li>
          <li className="text-gray-300">
            <strong>Set OTP in Firmware:</strong> Update DEVICE_OTP with the
            code
          </li>
          <li className="text-gray-300">
            <strong>Flash Again:</strong> Upload the updated firmware
          </li>
        </ol>
      </DocSection>

      <DocSection title="6. Verify Connection">
        <div className="space-y-4">
          <Card
            title="Monitor Serial Output"
            description="Open Tools → Serial Monitor (9600 baud) to view connection logs"
          />
          <Card
            title="Check Dashboard"
            description="Device should appear as Online in your Devices list within 10 seconds"
          />
          <Card
            title="Verify Telemetry"
            description="Voltage, current, and power values should update every 2 seconds"
          />
        </div>
      </DocSection>

      <DocSection title="MQTT Topics Your Device Uses">
        <CodeBlock language="text">
{`# Your device publishes to:
device/ESP32_001/telemetry         → Sensor readings
device/ESP32_001/status            → Online/offline updates

# Your device subscribes to:
device/ESP32_001/relay/set         → Relay control commands (1/0)`}
        </CodeBlock>
      </DocSection>

      <DocSection title="Troubleshooting">
        <div className="space-y-4">
          <div className="glass glass-hover rounded-lg p-6">
            <h4 className="mb-2 font-semibold text-orange-400">
              WiFi Connection Fails
            </h4>
            <p className="text-sm text-gray-400">
              • Check SSID and password are correct
              <br />• Ensure 2.4GHz WiFi (some ESP32s don't support 5GHz)
              <br />• Move closer to router
            </p>
          </div>

          <div className="glass glass-hover rounded-lg p-6">
            <h4 className="mb-2 font-semibold text-orange-400">
              MQTT Connection Fails
            </h4>
            <p className="text-sm text-gray-400">
              • Verify MQTT_BROKER address is correct
              <br />• Check port 1884 is open and accessible
              <br />• Verify device serial and OTP are correct
            </p>
          </div>

          <div className="glass glass-hover rounded-lg p-6">
            <h4 className="mb-2 font-semibold text-orange-400">
              No Telemetry Data
            </h4>
            <p className="text-sm text-gray-400">
              • Check sensor connections are secure
              <br />• Verify via Serial Monitor that sensor readings are present
              <br />• Ensure InfluxDB is running and accessible
            </p>
          </div>

          <div className="glass glass-hover rounded-lg p-6">
            <h4 className="mb-2 font-semibold text-orange-400">
              Device Goes Offline
            </h4>
            <p className="text-sm text-gray-400">
              • Check WiFi stability
              <br />• Ensure power supply is stable (not brown-outs)
              <br />• Check for firmware crashes in Serial Monitor
            </p>
          </div>
        </div>
      </DocSection>

      <DocSection title="Next Steps">
        <ul className="space-y-2 text-sm">
          <li>
            <a href="/mqtt" className="text-cyan-400 hover:underline">
              → Learn about MQTT topics and messages
            </a>
          </li>
          <li>
            <a href="/api" className="text-cyan-400 hover:underline">
              → Explore the API reference
            </a>
          </li>
        </ul>
      </DocSection>
    </div>
  );
}

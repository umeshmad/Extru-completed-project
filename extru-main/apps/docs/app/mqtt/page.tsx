import { DocSection, CodeBlock, Card } from "@/components/doc-components";

export default function MQTT() {
  return (
    <div className="space-y-12">
      <div>
        <h1 className="text-4xl font-bold">MQTT Protocol Guide</h1>
        <p className="mt-4 text-lg text-gray-400">
          Understanding MQTT topics and message formats
        </p>
      </div>

      <DocSection
        title="MQTT Basics"
        description="What is MQTT and why we use it"
      >
        <div className="space-y-4">
          <p className="text-gray-300">
            MQTT is a lightweight publish-subscribe protocol perfect for IoT
            devices. It's:
          </p>
          <ul className="space-y-2">
            <li className="flex gap-3">
              <span className="text-cyan-400">✓</span>
              <span className="text-gray-300">
                <strong>Efficient</strong> - Minimal bandwidth usage
              </span>
            </li>
            <li className="flex gap-3">
              <span className="text-cyan-400">✓</span>
              <span className="text-gray-300">
                <strong>Reliable</strong> - Built-in delivery guarantees
              </span>
            </li>
            <li className="flex gap-3">
              <span className="text-cyan-400">✓</span>
              <span className="text-gray-300">
                <strong>Real-time</strong> - Instant message delivery
              </span>
            </li>
            <li className="flex gap-3">
              <span className="text-cyan-400">✓</span>
              <span className="text-gray-300">
                <strong>Scalable</strong> - Handles thousands of connections
              </span>
            </li>
          </ul>
        </div>
      </DocSection>

      <DocSection
        title="Connection Details"
        description="How to connect to the MQTT broker"
      >
        <div className="glass rounded-lg p-6 space-y-4">
          <div>
            <h4 className="mb-2 font-semibold text-cyan-400">Host & Port</h4>
            <CodeBlock language="text">{`Host: localhost (or your-domain.com)
Port: 1884 (TCP)
Protocol: MQTT 3.1.1 / 5.0`}</CodeBlock>
          </div>

          <div>
            <h4 className="mb-2 font-semibold text-cyan-400">Authentication</h4>
            <CodeBlock language="text">{`Username: device
Password: device_password
Client ID: {DEVICE_SERIAL}`}</CodeBlock>
          </div>

          <div>
            <h4 className="mb-2 font-semibold text-cyan-400">
              Connection Options
            </h4>
            <CodeBlock language="text">{`Keep Alive: 60 seconds
CleanSession: false (persistent connections)
QoS: 1 (at least once delivery)`}</CodeBlock>
          </div>
        </div>
      </DocSection>

      <DocSection
        title="Topic Structure"
        description="Understanding the topic hierarchy"
      >
        <CodeBlock language="text">
{`device/
├── {SERIAL}              # Device serial number
│   ├── telemetry        # Device publishes sensor data
│   ├── status           # Device online/offline events
│   ├── register         # Device registration message
│   └── relay/
│       ├── set          # Server sends relay commands
│       └── status       # Device publishes relay state`}
        </CodeBlock>
      </DocSection>

      <DocSection
        title="Message Formats"
        description="JSON schemas for each topic"
      >
        <div className="space-y-6">
          <div>
            <h3 className="mb-3 font-semibold text-cyan-400">
              device/{"{SERIAL}"}/telemetry
            </h3>
            <p className="mb-2 text-sm text-gray-400">
              Published by: Device every 2 seconds
            </p>
            <CodeBlock language="json">
{`{
  "voltage": 230.5,
  "current": 2.3,
  "power": 530.2,
  "energy": 0.147,
  "timestamp": 1893456000000,
  "relay": 1
}`}
            </CodeBlock>
          </div>

          <div>
            <h3 className="mb-3 font-semibold text-cyan-400">
              device/{"{SERIAL}"}/status
            </h3>
            <p className="mb-2 text-sm text-gray-400">
              Published by: Device on connect/disconnect
            </p>
            <CodeBlock language="json">
{`{
  "status": "online",
  "timestamp": 1893456000000,
  "uptime": 3600,
  "version": "1.0.0"
}`}
            </CodeBlock>
          </div>

          <div>
            <h3 className="mb-3 font-semibold text-cyan-400">
              device/{"{SERIAL}"}/relay/set
            </h3>
            <p className="mb-2 text-sm text-gray-400">
              Published by: Server (for device to subscribe)
            </p>
            <CodeBlock language="json">
{`{
  "command": "set",
  "state": 1,
  "timestamp": 1893456000000
}`}
            </CodeBlock>
            <p className="mt-2 text-sm text-gray-400">
              • state: 0 (OFF) or 1 (ON)
            </p>
          </div>

          <div>
            <h3 className="mb-3 font-semibold text-cyan-400">
              device/{"{SERIAL}"}/relay/status
            </h3>
            <p className="mb-2 text-sm text-gray-400">
              Published by: Device after relay change
            </p>
            <CodeBlock language="json">
{`{
  "relay": 1,
  "timestamp": 1893456000000
}`}
            </CodeBlock>
          </div>
        </div>
      </DocSection>

      <DocSection
        title="Publishing & Subscribing"
        description="Code examples in different languages"
      >
        <div className="space-y-6">
          <div>
            <h3 className="mb-3 font-semibold">Python (Paho MQTT)</h3>
            <CodeBlock language="python">
{`import paho.mqtt.client as mqtt
import json
import time

def on_connect(client, userdata, flags, rc):
    if rc == 0:
        print("Connected!")
        client.subscribe("device/ESP32_001/relay/set")

def on_message(client, userdata, msg):
    payload = json.loads(msg.payload.decode())
    print(f"Relay command: {payload['state']}")

client = mqtt.Client(client_id="ESP32_001")
client.username_pw_set("device", "device_password")
client.on_connect = on_connect
client.on_message = on_message

client.connect("localhost", 1884, 60)
client.loop_start()

# Publish telemetry
while True:
    data = {
        "voltage": 230.5,
        "current": 2.3,
        "power": 530.2,
        "energy": 0.147,
        "timestamp": int(time.time() * 1000)
    }
    client.publish(
        "device/ESP32_001/telemetry",
        json.dumps(data),
        qos=1
    )
    time.sleep(2)`}
            </CodeBlock>
          </div>

          <div>
            <h3 className="mb-3 font-semibold">JavaScript (Node.js)</h3>
            <CodeBlock language="javascript">
{`const mqtt = require('mqtt');

const client = mqtt.connect('mqtt://localhost:1884', {
  username: 'device',
  password: 'device_password',
  clientId: 'ESP32_001'
});

client.on('connect', () => {
  console.log('Connected!');
  client.subscribe('device/ESP32_001/relay/set');
});

client.on('message', (topic, message) => {
  const payload = JSON.parse(message.toString());
  console.log('Relay command:', payload.state);
});

// Publish telemetry
setInterval(() => {
  const data = {
    voltage: 230.5,
    current: 2.3,
    power: 530.2,
    energy: 0.147,
    timestamp: Date.now()
  };
  client.publish(
    'device/ESP32_001/telemetry',
    JSON.stringify(data),
    { qos: 1 }
  );
}, 2000);`}
            </CodeBlock>
          </div>
        </div>
      </DocSection>

      <DocSection
        title="Quality of Service (QoS)"
        description="Understanding MQTT QoS levels"
      >
        <div className="space-y-4">
          <Card
            title="QoS 0 - At Most Once"
            description="Message delivered once or not at all. Fastest but no guarantee. Use for non-critical data."
          />
          <Card
            title="QoS 1 - At Least Once"
            description="Message guaranteed to be delivered at least once. May receive duplicates. Recommended for telemetry."
          />
          <Card
            title="QoS 2 - Exactly Once"
            description="Message delivered exactly once, no duplicates. Slower but most reliable. Use for critical commands."
          />
        </div>
      </DocSection>

      <DocSection
        title="Debugging Tips"
        description="Troubleshooting MQTT connections"
      >
        <div className="space-y-4">
          <div className="glass glass-hover rounded-lg p-6">
            <h4 className="mb-2 font-semibold text-cyan-400">Use MQTT CLI</h4>
            <CodeBlock language="bash">
{`# Subscribe to all device messages
mqtt_cli sub -h localhost -p 1884 -u device -pw device_password -t 'device/+/+'

# Publish a test message
mqtt_cli pub -h localhost -p 1884 -u device -pw device_password \\
  -t 'device/ESP32_001/relay/set' \\
  -m '{"command":"set","state":1}'`}
            </CodeBlock>
          </div>

          <div className="glass glass-hover rounded-lg p-6">
            <h4 className="mb-2 font-semibold text-cyan-400">Monitor with Mosquitto</h4>
            <CodeBlock language="bash">
{`mosquitto_sub -h localhost -p 1884 -u device -pw device_password -v -t 'device/#'`}
            </CodeBlock>
          </div>

          <div className="glass glass-hover rounded-lg p-6">
            <h4 className="mb-2 font-semibold text-cyan-400">Enable Debug Logging</h4>
            <p className="text-sm text-gray-400">
              Check your device's serial monitor or application logs for MQTT
              connection details and message flow.
            </p>
          </div>
        </div>
      </DocSection>
    </div>
  );
}

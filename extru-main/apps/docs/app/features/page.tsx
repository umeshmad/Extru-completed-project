import { DocSection, Card, CodeBlock } from "@/components/doc-components";

export default function Features() {
  return (
    <div className="space-y-12">
      <div>
        <h1 className="text-4xl font-bold">System Features</h1>
        <p className="mt-4 text-lg text-gray-400">
          Complete feature set of the Extru energy monitoring system
        </p>
      </div>

      <DocSection
        title="📡 Device Connectivity"
        description="How devices communicate with the system"
      >
        <div className="space-y-4">
          <Card
            icon="📡"
            title="WiFi Provisioning"
            description="Automatic WiFi network detection and configuration. Simple setup process for end users."
          />
          <Card
            icon="📡"
            title="MQTT TCP Connection"
            description="Reliable persistent connection with keep-alive heartbeats. Handles reconnection automatically."
          />
          <Card
            icon="📡"
            title="OTP Registration"
            description="Secure 6-digit one-time password validation. OTPs expire after 5 minutes for security."
          />
        </div>
      </DocSection>

      <DocSection
        title="📊 Telemetry Measurements"
        description="Data types collected from devices"
      >
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-white/10">
              <tr>
                <th className="px-4 py-3 text-left text-cyan-400">Measurement</th>
                <th className="px-4 py-3 text-left text-cyan-400">Unit</th>
                <th className="px-4 py-3 text-left text-cyan-400">
                  Precision
                </th>
                <th className="px-4 py-3 text-left text-cyan-400">Update Rate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {[
                {
                  measurement: "Voltage",
                  unit: "Volts (V)",
                  precision: "0.1V",
                  rate: "2 seconds",
                },
                {
                  measurement: "Current",
                  unit: "Amperes (A)",
                  precision: "0.01A",
                  rate: "2 seconds",
                },
                {
                  measurement: "Power",
                  unit: "Watts (W)",
                  precision: "0.1W",
                  rate: "2 seconds",
                },
                {
                  measurement: "Energy",
                  unit: "Kilowatt-hours (kWh)",
                  precision: "0.01 kWh",
                  rate: "2 seconds",
                },
              ].map((row) => (
                <tr key={row.measurement} className="hover:bg-white/5">
                  <td className="px-4 py-3 font-medium text-white">
                    {row.measurement}
                  </td>
                  <td className="px-4 py-3 text-gray-400">{row.unit}</td>
                  <td className="px-4 py-3 text-gray-400">{row.precision}</td>
                  <td className="px-4 py-3 text-gray-400">{row.rate}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </DocSection>

      <DocSection title="🔐 Authentication & Security">
        <div className="space-y-4">
          <Card
            icon="🔒"
            title="Google OAuth"
            description="Seamless login via Google. No password management needed."
          />
          <Card
            icon="🔒"
            title="Session Management"
            description="Secure JWT tokens with configurable expiration. Automatic refresh handling."
          />
          <Card
            icon="🔒"
            title="Device Ownership"
            description="Devices belong to specific users. Only owners can view or control their devices."
          />
          <Card
            icon="🔒"
            title="Serial Number Validation"
            description="Hardware-based device identity. Prevents spoofing and unauthorized access."
          />
        </div>
      </DocSection>

      <DocSection title="📈 Real-time Dashboard">
        <div className="space-y-4">
          <Card
            icon="📈"
            title="Live System Overview"
            description="Total power consumption across all your devices at a glance"
          />
          <Card
            icon="📈"
            title="Device Status"
            description="Online/offline indicators with last seen timestamps for each device"
          />
          <Card
            icon="📈"
            title="Real-time Charts"
            description="Live updating graphs for voltage, current, and power trending"
          />
          <Card
            icon="📈"
            title="Energy Analytics"
            description="Daily, weekly, and monthly consumption analysis"
          />
        </div>
      </DocSection>

      <DocSection title="🎮 Remote Control">
        <div className="space-y-4">
          <Card
            icon="⚡"
            title="Relay Toggle"
            description="Turn device relays on/off instantly from the web dashboard"
          />
          <Card
            icon="⚡"
            title="Relay Status Feedback"
            description="Immediate confirmation of relay state changes"
          />
          <Card
            icon="⚡"
            title="Bulk Operations"
            description="Control multiple devices at once (planned feature)"
          />
        </div>
      </DocSection>

      <DocSection title="⚙️ Device Management">
        <div className="space-y-4">
          <Card
            icon="📊"
            title="Add/Remove Devices"
            description="Manage your device roster from the dashboard"
          />
          <Card
            icon="📊"
            title="Device Naming"
            description="Custom names and labels for easy identification"
          />
          <Card
            icon="📊"
            title="Connection History"
            description="View device connectivity patterns and uptime"
          />
          <Card
            icon="📊"
            title="Telemetry Export"
            description="Export device data for analysis (planned feature)"
          />
        </div>
      </DocSection>

      <DocSection title="🌐 Multi-Protocol Support">
        <div className="space-y-4">
          <Card
            icon="☁️"
            title="MQTT TCP"
            description="Standard MQTT protocol on port 1884. Direct device connections."
          />
          <Card
            icon="☁️"
            title="MQTT WebSocket"
            description="Browser-based MQTT connections for web clients"
          />
          <Card
            icon="☁️"
            title="HTTP REST API"
            description="Modern REST endpoints on port 3002 for standard integrations"
          />
          <Card
            icon="☁️"
            title="tRPC API"
            description="Type-safe API calls from Next.js client with automatic validation"
          />
        </div>
      </DocSection>

      <DocSection title="⚡ Performance">
        <div className="grid gap-4 md:grid-cols-3">
          {[
            { metric: "Memory Usage", value: "~40MB", desc: "Lightweight footprint" },
            { metric: "Data Throughput", value: "2 sec", desc: "Update frequency" },
            { metric: "Latency", value: "<100ms", desc: "Command response time" },
          ].map((item) => (
            <div key={item.metric} className="glass rounded-lg p-6 text-center">
              <div className="text-2xl font-bold text-cyan-400">{item.value}</div>
              <div className="text-sm font-medium text-white">{item.metric}</div>
              <div className="text-xs text-gray-400">{item.desc}</div>
            </div>
          ))}
        </div>
      </DocSection>
    </div>
  );
}

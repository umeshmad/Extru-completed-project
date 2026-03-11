import { DocSection, Card, CodeBlock } from "@/components/doc-components";

export default function Architecture() {
  return (
    <div className="space-y-12">
      <div>
        <h1 className="text-4xl font-bold">System Architecture</h1>
        <p className="mt-4 text-lg text-gray-400">
          Understanding the complete architecture of Extru
        </p>
      </div>

      <DocSection
        title="High-Level Overview"
        description="How components interact"
      >
        <div className="glass rounded-lg p-6">
          <div className="space-y-4">
            <div className="flex items-center gap-4">
              <div className="w-24 rounded bg-cyan-500/20 p-3 text-center text-sm font-medium">
                ESP32 Device
              </div>
              <div className="flex-1 border-b border-dashed border-gray-600"></div>
              <span className="text-xs text-gray-400">MQTT/TCP</span>
              <div className="flex-1 border-b border-dashed border-gray-600"></div>
              <div className="w-24 rounded bg-blue-500/20 p-3 text-center text-sm font-medium">
                MQTT Broker
              </div>
            </div>

            <div className="flex items-center gap-4">
              <div className="w-24 rounded bg-green-500/20 p-3 text-center text-sm font-medium">
                Web Dashboard
              </div>
              <div className="flex-1 border-b border-dashed border-gray-600"></div>
              <span className="text-xs text-gray-400">HTTP/tRPC</span>
              <div className="flex-1 border-b border-dashed border-gray-600"></div>
              <div className="w-24 rounded bg-purple-500/20 p-3 text-center text-sm font-medium">
                API Server
              </div>
            </div>

            <div className="flex items-start gap-4">
              <div className="w-24 rounded bg-purple-500/20 p-3 text-center text-sm font-medium">
                API Server
              </div>
              <div className="flex-1 space-y-1">
                <div className="border-b border-dashed border-gray-600"></div>
                <div className="text-xs text-gray-400 px-2">PostgreSQL</div>
                <div className="border-b border-dashed border-gray-600"></div>
              </div>
              <div className="w-24 rounded bg-orange-500/20 p-3 text-center text-sm font-medium">
                Databases
              </div>
            </div>
          </div>
        </div>
      </DocSection>

      <DocSection
        title="Components"
        description="Core services and their responsibilities"
      >
        <div className="space-y-4">
          <Card
            title="ESP32 Devices"
            description="Hardware nodes that collect telemetry data (voltage, current, power, energy) and publish via MQTT. Support WiFi provisioning, OTP registration, and remote relay control."
          />
          <Card
            title="MQTT Broker (Elysia + Aedes)"
            description="Unified server handling MQTT connections (port 1884) and HTTP API (port 3002). Receives device telemetry, manages subscriptions, and stores device state."
          />
          <Card
            title="Web Dashboard (Next.js)"
            description="Real-time monitoring interface with live charts, device management, relay control, and user authentication via Google OAuth."
          />
          <Card
            title="PostgreSQL Database"
            description="Stores user accounts, device metadata, sessions, and authentication data. Managed via Prisma ORM."
          />
          <Card
            title="InfluxDB"
            description="Time-series database for storing telemetry measurements. Optimized for high-throughput data ingestion and time-range queries."
          />
        </div>
      </DocSection>

      <DocSection
        title="Data Flow"
        description="How data moves through the system"
      >
        <div className="space-y-6">
          <div>
            <h3 className="mb-3 font-semibold">1. Device to Cloud</h3>
            <CodeBlock language="text">
{`ESP32 → (WiFi) → MQTT Broker → InfluxDB
         ↓
    Device State Update (PostgreSQL)`}
            </CodeBlock>
          </div>

          <div>
            <h3 className="mb-3 font-semibold">2. Dashboard Updates</h3>
            <CodeBlock language="text">
{`Web Dashboard → (HTTP) → API Server → PostgreSQL / InfluxDB
              ← WebSocket/Polling (real-time updates)`}
            </CodeBlock>
          </div>

          <div>
            <h3 className="mb-3 font-semibold">3. Remote Control</h3>
            <CodeBlock language="text">
{`Web Dashboard → (HTTP) → API → MQTT Topic → ESP32 Device
                                  ↓
                            Relay Control`}
            </CodeBlock>
          </div>
        </div>
      </DocSection>

      <DocSection
        title="Technology Stack"
        description="Technologies used in each layer"
      >
        <div className="grid gap-4 md:grid-cols-2">
          <div className="glass rounded-lg p-6">
            <h3 className="mb-4 font-semibold text-white">Frontend</h3>
            <ul className="space-y-2 text-sm text-gray-400">
              <li>• <strong>Next.js 16</strong> - Framework</li>
              <li>• <strong>React 19</strong> - UI library</li>
              <li>• <strong>Tailwind CSS v4</strong> - Styling</li>
              <li>• <strong>tRPC Client</strong> - Type-safe API calls</li>
              <li>• <strong>React Query</strong> - Data fetching</li>
              <li>• <strong>Recharts</strong> - Data visualization</li>
            </ul>
          </div>

          <div className="glass rounded-lg p-6">
            <h3 className="mb-4 font-semibold text-white">Backend</h3>
            <ul className="space-y-2 text-sm text-gray-400">
              <li>• <strong>Elysia v1.4.26</strong> - HTTP server</li>
              <li>• <strong>Aedes</strong> - MQTT broker</li>
              <li>• <strong>tRPC Server</strong> - API layer</li>
              <li>• <strong>Better Auth</strong> - Authentication</li>
              <li>• <strong>Prisma ORM</strong> - Database access</li>
              <li>• <strong>Zod</strong> - Schema validation</li>
            </ul>
          </div>

          <div className="glass rounded-lg p-6">
            <h3 className="mb-4 font-semibold text-white">Database</h3>
            <ul className="space-y-2 text-sm text-gray-400">
              <li>• <strong>PostgreSQL</strong> - Relational DB</li>
              <li>• <strong>InfluxDB</strong> - Time-series DB</li>
              <li>• <strong>Prisma</strong> - ORM & migration tool</li>
            </ul>
          </div>

          <div className="glass rounded-lg p-6">
            <h3 className="mb-4 font-semibold text-white">DevOps</h3>
            <ul className="space-y-2 text-sm text-gray-400">
              <li>• <strong>Turborepo</strong> - Monorepo management</li>
              <li>• <strong>Bun</strong> - Package manager</li>
              <li>• <strong>TypeScript</strong> - Type safety</li>
              <li>• <strong>Biome</strong> - Linting & formatting</li>
            </ul>
          </div>
        </div>
      </DocSection>

      <DocSection
        title="Key Design Decisions"
        description="Why the architecture is designed this way"
      >
        <div className="space-y-4">
          <div className="glass glass-hover rounded-lg p-6">
            <h4 className="mb-2 font-semibold text-cyan-400">
              Unified MQTT Broker
            </h4>
            <p className="text-sm text-gray-400">
              Previously required an external Mosquitto broker, now integrated
              into Elysia. Reduces complexity, lowers resource usage, and
              simplifies deployment.
            </p>
          </div>

          <div className="glass glass-hover rounded-lg p-6">
            <h4 className="mb-2 font-semibold text-cyan-400">Separate Databases</h4>
            <p className="text-sm text-gray-400">
              PostgreSQL for operational data (users, devices) and InfluxDB for
              time-series metrics. Each is optimized for its use case.
            </p>
          </div>

          <div className="glass glass-hover rounded-lg p-6">
            <h4 className="mb-2 font-semibold text-cyan-400">tRPC for Type Safety</h4>
            <p className="text-sm text-gray-400">
              End-to-end type safety between frontend and backend without
              separate schema files. Reduces bugs and improves developer
              experience.
            </p>
          </div>

          <div className="glass glass-hover rounded-lg p-6">
            <h4 className="mb-2 font-semibold text-cyan-400">Monorepo Structure</h4>
            <p className="text-sm text-gray-400">
              Turborepo with shared packages (api, db, auth, ui) enables code
              reuse and consistent versioning across web, MQTT broker, and
              documentation.
            </p>
          </div>
        </div>
      </DocSection>
    </div>
  );
}

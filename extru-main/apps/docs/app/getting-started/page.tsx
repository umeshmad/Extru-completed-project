import { DocSection, CodeBlock, Card } from "@/components/doc-components";

export default function GettingStarted() {
  return (
    <div className="space-y-12">
      <div>
        <h1 className="text-4xl font-bold">Getting Started</h1>
        <p className="mt-4 text-lg text-gray-400">
          Set up your development environment and deploy your first device
        </p>
      </div>

      <DocSection
        title="Prerequisites"
        description="What you need before starting"
      >
        <div className="space-y-3">
          {[
            "Node.js >= 18.0.0",
            "Bun 1.3.4 or later (package manager)",
            "PostgreSQL database",
            "InfluxDB v2.7+ (for telemetry)",
            "ESP32 development board",
            "Git for version control",
          ].map((item) => (
            <div key={item} className="flex items-center gap-3">
              <span className="text-cyan-400">✓</span>
              <span className="text-gray-300">{item}</span>
            </div>
          ))}
        </div>
      </DocSection>

      <DocSection
        title="1. Clone and Install"
        description="Get the project running locally"
      >
        <CodeBlock language="bash">
{`git clone <repository-url>
cd extru-final
bun install`}
        </CodeBlock>
      </DocSection>

      <DocSection
        title="2. Configure Environment"
        description="Set up your environment variables"
      >
        <p className="mb-4 text-gray-400">
          Create a <code className="rounded bg-white/10 px-2 py-1">.env</code>{" "}
          file in the root directory:
        </p>
        <CodeBlock language="bash">
{`# Database
DATABASE_URL="postgresql://user:password@localhost:5432/extru"

# Better Auth
BETTER_AUTH_URL="http://localhost:3000"
BETTER_AUTH_SECRET="your-secret-key-here"

# Google OAuth
GOOGLE_CLIENT_ID="your-google-client-id"
GOOGLE_CLIENT_SECRET="your-google-client-secret"

# InfluxDB
INFLUX_URL="http://localhost:8086"
INFLUX_ORG="extru"
INFLUX_BUCKET="telemetry"
INFLUX_TOKEN="your-influx-token"`}
        </CodeBlock>
      </DocSection>

      <DocSection title="3. Setup Database" description="Initialize PostgreSQL">
        <CodeBlock language="bash">
{`# Generate Prisma Client
bun run db:generate

# Run migrations
bun run db:migrate

# (Optional) Open Prisma Studio
bun run db:studio`}
        </CodeBlock>
      </DocSection>

      <DocSection
        title="4. Start Development Server"
        description="Run all services in development mode"
      >
        <CodeBlock language="bash">
{`bun run dev`}
        </CodeBlock>
        <p className="mt-4 text-gray-400">
          This starts:
        </p>
        <ul className="mt-2 space-y-2 text-sm text-gray-400">
          <li>✓ Web app on http://localhost:3000</li>
          <li>✓ Docs on http://localhost:3001</li>
          <li>✓ MQTT Broker on port 1884</li>
          <li>✓ HTTP API on http://localhost:3002</li>
        </ul>
      </DocSection>

      <DocSection
        title="5. Register Your First Device"
        description="Add an ESP32 device to your account"
      >
        <ol className="space-y-4">
          <li className="text-gray-300">
            <strong>1. Login:</strong> Use Google OAuth to sign in to the web
            dashboard
          </li>
          <li className="text-gray-300">
            <strong>2. Create Device:</strong> Go to Devices → Add Device
          </li>
          <li className="text-gray-300">
            <strong>3. Get OTP:</strong> An OTP will be generated (valid for 5
            minutes)
          </li>
          <li className="text-gray-300">
            <strong>4. Configure ESP32:</strong> Flash the device with your
            WiFi credentials and OTP
          </li>
          <li className="text-gray-300">
            <strong>5. Connect:</strong> The device will connect and start
            sending telemetry
          </li>
        </ol>
      </DocSection>

      <DocSection
        title="Project Structure"
        description="Understanding the monorepo layout"
      >
        <div className="space-y-4">
          <Card
            title="apps/web"
            description="Next.js dashboard - Real-time monitoring, device management, relay control"
          />
          <Card
            title="apps/mqtt-broker"
            description="Unified Elysia + Aedes server - Handles MQTT connections and HTTP API"
          />
          <Card
            title="apps/docs"
            description="Documentation site - You are here!"
          />
          <Card
            title="packages/api"
            description="tRPC server definitions and routers"
          />
          <Card
            title="packages/db"
            description="Prisma schema and database client"
          />
          <Card
            title="packages/auth"
            description="Better Auth configuration and utilities"
          />
        </div>
      </DocSection>

      <DocSection title="Next Steps">
        <div className="space-y-3">
          <p className="text-gray-400">
            Now that you have the development environment running:
          </p>
          <ul className="space-y-2 text-sm">
            <li>
              <a
                href="/device-setup"
                className="text-cyan-400 hover:underline"
              >
                → Read Device Setup guide to configure ESP32
              </a>
            </li>
            <li>
              <a href="/mqtt" className="text-cyan-400 hover:underline">
                → Learn MQTT topics and messages
              </a>
            </li>
            <li>
              <a href="/api" className="text-cyan-400 hover:underline">
                → Explore the API reference
              </a>
            </li>
            <li>
              <a
                href="/troubleshooting"
                className="text-cyan-400 hover:underline"
              >
                → Check Troubleshooting if you hit issues
              </a>
            </li>
          </ul>
        </div>
      </DocSection>
    </div>
  );
}

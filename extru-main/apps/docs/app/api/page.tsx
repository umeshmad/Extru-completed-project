import { DocSection, CodeBlock, Card } from "@/components/doc-components";

export default function APIReference() {
  return (
    <div className="space-y-12">
      <div>
        <h1 className="text-4xl font-bold">API Reference</h1>
        <p className="mt-4 text-lg text-gray-400">
          Complete reference for HTTP and tRPC APIs
        </p>
      </div>

      <DocSection title="API Endpoints">
        <div className="glass rounded-lg p-6">
          <h3 className="mb-4 font-semibold">Base URL</h3>
          <CodeBlock language="text">
{`Development: http://localhost:3002
Production:  https://your-domain.com:3002`}
          </CodeBlock>
        </div>
      </DocSection>

      <DocSection
        title="Device Endpoints"
        description="Manage devices and retrieve telemetry"
      >
        <div className="space-y-6">
          <div>
            <h3 className="mb-3 font-semibold text-cyan-400">
              GET /devices
            </h3>
            <p className="mb-2 text-sm text-gray-400">
              Get all devices for authenticated user
            </p>
            <CodeBlock language="bash">
{`curl -X GET http://localhost:3002/devices \\
  -H "Authorization: Bearer YOUR_TOKEN"`}
            </CodeBlock>
            <p className="mt-2 text-sm">
              <strong>Response:</strong>
            </p>
            <CodeBlock language="json">
{`{
  "devices": [
    {
      "id": "uuid",
      "serial": "ESP32_001",
      "name": "Living Room",
      "isOnline": true,
      "lastSeen": "2026-03-04T10:30:00Z",
      "registeredAt": "2026-03-01T10:00:00Z"
    }
  ]
}`}
            </CodeBlock>
          </div>

          <div>
            <h3 className="mb-3 font-semibold text-cyan-400">
              POST /devices
            </h3>
            <p className="mb-2 text-sm text-gray-400">
              Create a new device and get OTP
            </p>
            <CodeBlock language="bash">
{`curl -X POST http://localhost:3002/devices \\
  -H "Authorization: Bearer YOUR_TOKEN" \\
  -H "Content-Type: application/json" \\
  -d '{
    "serial": "ESP32_001",
    "name": "Living Room Device"
  }'`}
            </CodeBlock>
            <p className="mt-2 text-sm">
              <strong>Response:</strong>
            </p>
            <CodeBlock language="json">
{`{
  "device": {
    "id": "uuid",
    "serial": "ESP32_001",
    "name": "Living Room Device"
  },
  "otp": "123456"
}`}
            </CodeBlock>
          </div>

          <div>
            <h3 className="mb-3 font-semibold text-cyan-400">
              GET /devices/{"{id}"}/telemetry
            </h3>
            <p className="mb-2 text-sm text-gray-400">
              Get telemetry data for a device
            </p>
            <CodeBlock language="bash">
{`curl -X GET "http://localhost:3002/devices/uuid/telemetry?limit=100" \\
  -H "Authorization: Bearer YOUR_TOKEN"`}
            </CodeBlock>
          </div>

          <div>
            <h3 className="mb-3 font-semibold text-cyan-400">
              POST /devices/{"{id}"}/relay
            </h3>
            <p className="mb-2 text-sm text-gray-400">
              Control relay for a device
            </p>
            <CodeBlock language="bash">
{`curl -X POST http://localhost:3002/devices/uuid/relay \\
  -H "Authorization: Bearer YOUR_TOKEN" \\
  -H "Content-Type: application/json" \\
  -d '{"state": 1}'`}
            </CodeBlock>
          </div>
        </div>
      </DocSection>

      <DocSection
        title="Authentication"
        description="How to authenticate requests"
      >
        <div className="space-y-4">
          <Card
            title="OAuth 2.0"
            description="Use Google OAuth for user authentication. Tokens are issued as JWT."
          />
          <Card
            title="Bearer Token"
            description='Include token in Authorization header: Authorization: Bearer {TOKEN}'
          />
          <Card
            title="Token Expiration"
            description="Tokens expire after 24 hours. Use refresh token to get new token."
          />
        </div>
      </DocSection>

      <DocSection
        title="Error Handling"
        description="Understanding error responses"
      >
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-white/10">
              <tr>
                <th className="px-4 py-3 text-left text-cyan-400">Status</th>
                <th className="px-4 py-3 text-left text-cyan-400">
                  Meaning
                </th>
                <th className="px-4 py-3 text-left text-cyan-400">Example</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {[
                {
                  status: "200 OK",
                  meaning: "Request succeeded",
                  example: "Device data retrieved",
                },
                {
                  status: "400 Bad Request",
                  meaning: "Invalid parameters",
                  example: "Missing required field",
                },
                {
                  status: "401 Unauthorized",
                  meaning: "Authentication failed",
                  example: "Invalid or expired token",
                },
                {
                  status: "403 Forbidden",
                  meaning: "Not authorized for resource",
                  example: "Accessing another user's device",
                },
                {
                  status: "404 Not Found",
                  meaning: "Resource doesn't exist",
                  example: "Device ID not found",
                },
                {
                  status: "500 Server Error",
                  meaning: "Server error",
                  example: "Database connection failed",
                },
              ].map((row) => (
                <tr key={row.status} className="hover:bg-white/5">
                  <td className="px-4 py-3 font-medium text-white">
                    {row.status}
                  </td>
                  <td className="px-4 py-3 text-gray-400">{row.meaning}</td>
                  <td className="px-4 py-3 text-gray-400">{row.example}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </DocSection>

      <DocSection
        title="tRPC Client (Frontend)"
        description="Using the type-safe API from Next.js frontend"
      >
        <CodeBlock language="typescript">
{`import { trpc } from '@/trpc/client';

// Get all devices
const devices = await trpc.device.list.query();

// Create new device
const { device, otp } = await trpc.device.create.mutate({
  serial: 'ESP32_001',
  name: 'Living Room'
});

// Get telemetry
const telemetry = await trpc.device.getTelemetry.query({
  deviceId: 'uuid',
  limit: 100
});

// Control relay
await trpc.device.setRelay.mutate({
  deviceId: 'uuid',
  state: 1
});`}
        </CodeBlock>
      </DocSection>

      <DocSection
        title="Pagination"
        description="Handling large result sets"
      >
        <CodeBlock language="bash">
{`# Get paginated results
curl -X GET "http://localhost:3002/devices?page=1&limit=20" \\
  -H "Authorization: Bearer YOUR_TOKEN"`}
        </CodeBlock>
        <p className="mt-4 text-sm text-gray-400">
          Query Parameters:
        </p>
        <ul className="mt-2 space-y-1 text-sm text-gray-400">
          <li>• <code className="text-cyan-400">page</code>: Page number (default: 1)</li>
          <li>• <code className="text-cyan-400">limit</code>: Items per page (default: 20, max: 100)</li>
          <li>• <code className="text-cyan-400">sortBy</code>: Field to sort by</li>
          <li>• <code className="text-cyan-400">order</code>: "asc" or "desc"</li>
        </ul>
      </DocSection>

      <DocSection
        title="Rate Limiting"
        description="API rate limits"
      >
        <div className="glass rounded-lg p-6">
          <p className="text-sm text-gray-300 mb-4">
            API endpoints are rate-limited to prevent abuse:
          </p>
          <ul className="space-y-2 text-sm text-gray-400">
            <li>• <strong>Default:</strong> 100 requests per minute per user</li>
            <li>• <strong>Burst limit:</strong> 20 requests per second</li>
            <li>• <strong>Header:</strong> X-RateLimit-Remaining shows requests left</li>
          </ul>
        </div>
      </DocSection>

      <DocSection title="Webhooks (Planned)">
        <p className="text-gray-400">
          Webhook support for real-time event notifications will be available
          in v2.0. Subscribe to device status changes and telemetry events.
        </p>
      </DocSection>
    </div>
  );
}

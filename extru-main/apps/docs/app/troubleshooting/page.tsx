import { DocSection, Card } from "@/components/doc-components";

export default function Troubleshooting() {
  return (
    <div className="space-y-12">
      <div>
        <h1 className="text-4xl font-bold">Troubleshooting Guide</h1>
        <p className="mt-4 text-lg text-gray-400">
          Solutions to common issues and problems
        </p>
      </div>

      <DocSection title="Development Environment Issues">
        <div className="space-y-4">
          <div className="glass glass-hover rounded-lg p-6">
            <h4 className="mb-3 font-semibold text-orange-400">
              ❌ bun install fails
            </h4>
            <p className="mb-3 text-sm text-gray-400">
              <strong>Possible causes:</strong>
            </p>
            <ul className="space-y-2 text-sm text-gray-400 ml-4">
              <li>• Bun version mismatch (need 1.3.4+)</li>
              <li>• Node.js version too old (need 18+)</li>
              <li>• Network connectivity issues</li>
            </ul>
            <p className="mt-3 text-sm text-gray-300">
              <strong>Fix:</strong>
            </p>
            <ul className="space-y-2 text-sm text-gray-300 ml-4">
              <li>Run: <code className="text-cyan-400">bun --version</code></li>
              <li>Update Bun: <code className="text-cyan-400">bun upgrade</code></li>
              <li>Clear cache: <code className="text-cyan-400">bun run clean</code></li>
              <li>Try again: <code className="text-cyan-400">bun install</code></li>
            </ul>
          </div>

          <div className="glass glass-hover rounded-lg p-6">
            <h4 className="mb-3 font-semibold text-orange-400">
              ❌ Port already in use
            </h4>
            <p className="mb-3 text-sm text-gray-400">
              Another process is using ports 3000, 3001, 3002, or 1884
            </p>
            <p className="text-sm text-gray-300">
              <strong>Fix:</strong>
            </p>
            <ul className="space-y-2 text-sm text-gray-300 ml-4">
              <li>Linux/Mac: <code className="text-cyan-400">lsof -i :3000</code></li>
              <li>Windows: <code className="text-cyan-400">netstat -ano | findstr :3000</code></li>
              <li>Kill process: <code className="text-cyan-400">kill -9 {"{"}PID{"}"}</code></li>
            </ul>
          </div>

          <div className="glass glass-hover rounded-lg p-6">
            <h4 className="mb-3 font-semibold text-orange-400">
              ❌ TypeScript compilation errors
            </h4>
            <p className="mb-3 text-sm text-gray-400">
              <code className="text-cyan-400">TSError: Cannot find module</code>
            </p>
            <p className="text-sm text-gray-300">
              <strong>Fix:</strong>
            </p>
            <ul className="space-y-2 text-sm text-gray-300 ml-4">
              <li>Regenerate Prisma: <code className="text-cyan-400">bun run db:generate</code></li>
              <li>Clear .next: <code className="text-cyan-400">rm -rf apps/web/.next</code></li>
              <li>Reinstall: <code className="text-cyan-400">bun install</code></li>
            </ul>
          </div>
        </div>
      </DocSection>

      <DocSection title="Database Issues">
        <div className="space-y-4">
          <div className="glass glass-hover rounded-lg p-6">
            <h4 className="mb-3 font-semibold text-orange-400">
              ❌ Cannot connect to PostgreSQL
            </h4>
            <p className="mb-3 text-sm text-gray-400">
              <code className="text-cyan-400">
                Error: connect ECONNREFUSED 127.0.0.1:5432
              </code>
            </p>
            <p className="text-sm text-gray-300">
              <strong>Fix:</strong>
            </p>
            <ul className="space-y-2 text-sm text-gray-300 ml-4">
              <li>Check if PostgreSQL is running</li>
              <li>Verify DATABASE_URL in .env is correct</li>
              <li>Test connection: <code className="text-cyan-400">psql $DATABASE_URL</code></li>
              <li>Create database if missing: <code className="text-cyan-400">createdb extru</code></li>
            </ul>
          </div>

          <div className="glass glass-hover rounded-lg p-6">
            <h4 className="mb-3 font-semibold text-orange-400">
              ❌ Migration fails
            </h4>
            <p className="mb-3 text-sm text-gray-400">
              <code className="text-cyan-400">
                Error executing migration
              </code>
            </p>
            <p className="text-sm text-gray-300">
              <strong>Fix:</strong>
            </p>
            <ul className="space-y-2 text-sm text-gray-300 ml-4">
              <li>Check migrations folder exists</li>
              <li>Reset database: <code className="text-cyan-400">bun run db:migrate -- --force-reset</code></li>
              <li>View logs: <code className="text-cyan-400">bun run db:studio</code></li>
            </ul>
          </div>

          <div className="glass glass-hover rounded-lg p-6">
            <h4 className="mb-3 font-semibold text-orange-400">
              ❌ InfluxDB connection error
            </h4>
            <p className="mb-3 text-sm text-gray-400">
              Telemetry data not being stored
            </p>
            <p className="text-sm text-gray-300">
              <strong>Fix:</strong>
            </p>
            <ul className="space-y-2 text-sm text-gray-300 ml-4">
              <li>Check if InfluxDB is running: <code className="text-cyan-400">http://localhost:8086</code></li>
              <li>Verify INFLUX_URL in .env</li>
              <li>Check INFLUX_TOKEN is valid</li>
              <li>Create bucket if missing via InfluxDB UI</li>
            </ul>
          </div>
        </div>
      </DocSection>

      <DocSection title="Device Connection Issues">
        <div className="space-y-4">
          <div className="glass glass-hover rounded-lg p-6">
            <h4 className="mb-3 font-semibold text-orange-400">
              ❌ Device offline after registration
            </h4>
            <p className="mb-3 text-sm text-gray-400">
              Device shows offline even though it's powered on
            </p>
            <p className="text-sm text-gray-300">
              <strong>Checklist:</strong>
            </p>
            <ul className="space-y-2 text-sm text-gray-300 ml-4">
              <li>☑ Verify WiFi credentials are correct</li>
              <li>☑ Check MQTT_BROKER address matches your setup</li>
              <li>☑ Ensure device serial in firmware matches dashboard</li>
              <li>☑ Verify OTP hasn't expired (5 minute limit)</li>
              <li>☑ Open Serial Monitor to see connection logs</li>
            </ul>
          </div>

          <div className="glass glass-hover rounded-lg p-6">
            <h4 className="mb-3 font-semibold text-orange-400">
              ❌ No telemetry data in dashboard
            </h4>
            <p className="mb-3 text-sm text-gray-400">
              Device is online but no voltage/current readings
            </p>
            <p className="text-sm text-gray-300">
              <strong>Diagnostics:</strong>
            </p>
            <ul className="space-y-2 text-sm text-gray-300 ml-4">
              <li>• Check Serial Monitor - should show sensor values</li>
              <li>• Verify sensor connections (ACS712, etc.)</li>
              <li>• Test sensor with analog reading: <code className="text-cyan-400">analogRead(GPIO)</code></li>
              <li>• Check InfluxDB is receiving data: look at bucket in UI</li>
            </ul>
          </div>

          <div className="glass glass-hover rounded-lg p-6">
            <h4 className="mb-3 font-semibold text-orange-400">
              ❌ Device keeps disconnecting
            </h4>
            <p className="mb-3 text-sm text-gray-400">
              Intermittent connectivity issues
            </p>
            <p className="text-sm text-gray-300">
              <strong>Possible causes & fixes:</strong>
            </p>
            <ul className="space-y-2 text-sm text-gray-300 ml-4">
              <li>• WiFi signal weak → Move closer to router</li>
              <li>• Power supply unstable → Use better power adapter</li>
              <li>• Memory leak → Check for sketch infinite loops</li>
              <li>• Router interference → Change WiFi channel</li>
              <li>• Firewall blocking MQTT → Check port 1884 is open</li>
            </ul>
          </div>
        </div>
      </DocSection>

      <DocSection title="Dashboard Issues">
        <div className="space-y-4">
          <div className="glass glass-hover rounded-lg p-6">
            <h4 className="mb-3 font-semibold text-orange-400">
              ❌ Cannot login with Google
            </h4>
            <p className="mb-3 text-sm text-gray-400">
              OAuth authentication fails
            </p>
            <p className="text-sm text-gray-300">
              <strong>Fix:</strong>
            </p>
            <ul className="space-y-2 text-sm text-gray-300 ml-4">
              <li>Verify GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in .env</li>
              <li>Check redirect URI in Google Cloud Console matches BETTER_AUTH_URL</li>
                <li>Ensure BETTER_AUTH_SECRET is set and &gt; 32 chars</li>
              <li>Check browser console for specific error message</li>
            </ul>
          </div>

          <div className="glass glass-hover rounded-lg p-6">
            <h4 className="mb-3 font-semibold text-orange-400">
              ❌ Charts not updating
            </h4>
            <p className="mb-3 text-sm text-gray-400">
              Live data visualization stuck
            </p>
            <p className="text-sm text-gray-300">
              <strong>Fix:</strong>
            </p>
            <ul className="space-y-2 text-sm text-gray-300 ml-4">
              <li>Check browser console for errors (F12)</li>
              <li>Verify device is online and sending telemetry</li>
              <li>Check InfluxDB has recent data entries</li>
              <li>Try hard-refresh: Ctrl+Shift+R</li>
            </ul>
          </div>

          <div className="glass glass-hover rounded-lg p-6">
            <h4 className="mb-3 font-semibold text-orange-400">
              ❌ Relay control not working
            </h4>
            <p className="mb-3 text-sm text-gray-400">
              Clicking relay toggle does nothing
            </p>
            <p className="text-sm text-gray-300">
              <strong>Checklist:</strong>
            </p>
            <ul className="space-y-2 text-sm text-gray-300 ml-4">
              <li>☑ Device must be online</li>
              <li>☑ Check device is subscribed to relay/set topic</li>
              <li>☑ Verify relay GPIO pin in firmware</li>
              <li>☑ Check browser console for API errors</li>
              <li>☑ Look at MQTT broker logs for topic publishing</li>
            </ul>
          </div>
        </div>
      </DocSection>

      <DocSection title="Performance Issues">
        <div className="space-y-4">
          <div className="glass glass-hover rounded-lg p-6">
            <h4 className="mb-3 font-semibold text-orange-400">
              ❌ Dashboard is slow/laggy
            </h4>
            <p className="text-sm text-gray-300">
              <strong>Optimization tips:</strong>
            </p>
            <ul className="space-y-2 text-sm text-gray-300 ml-4">
              <li>• Reduce telemetry query limit (fewer data points)</li>
              <li>• Check browser performance tab (F12)</li>
              <li>• Clear browser cache</li>
              <li>• Look at React Query devtools for API calls</li>
            </ul>
          </div>

          <div className="glass glass-hover rounded-lg p-6">
            <h4 className="mb-3 font-semibold text-orange-400">
              ❌ High CPU/memory usage
            </h4>
            <p className="text-sm text-gray-300">
              <strong>Check:</strong>
            </p>
            <ul className="space-y-2 text-sm text-gray-300 ml-4">
              <li>• MQTT broker subscriptions (too many clients)</li>
              <li>• InfluxDB query performance</li>
              <li>• Next.js build size and assets</li>
              <li>• Database connection pool settings</li>
            </ul>
          </div>
        </div>
      </DocSection>

      <DocSection title="Getting Help">
        <div className="space-y-4">
          <Card
            title="Check Logs"
            description="Open browser console (F12), check server terminal output, and view application logs"
          />
          <Card
            title="Enable Debug Mode"
            description="Set DEBUG=extru:* in your shell to see verbose logging"
          />
          <Card
            title="Isolate the Problem"
            description="Test each component separately (device, MQTT, API, database)"
          />
        </div>
      </DocSection>
    </div>
  );
}

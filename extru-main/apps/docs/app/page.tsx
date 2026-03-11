import { Card, DocSection } from "@/components/doc-components";
import Link from "next/link";

export default function Home() {
  return (
    <div className="space-y-12">
      {/* Hero Section */}
      <div className="space-y-6 py-8">
        <div className="flex h-16 w-16 items-center justify-center rounded-lg bg-gradient-to-br from-cyan-500 to-blue-600 text-white text-2xl font-bold">
          ⚡
        </div>
        <h1 className="text-4xl font-bold md:text-5xl">
          Extru Documentation
        </h1>
        <p className="text-lg text-gray-400">
          Complete guide to the ESP32-based energy monitoring system with
          real-time telemetry, MQTT communication, and modern web dashboard.
        </p>
        <div className="flex flex-wrap gap-4 pt-4">
          <Link
            href="/getting-started"
            className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-cyan-500 to-blue-600 px-6 py-3 font-medium text-white hover:shadow-lg hover:shadow-cyan-500/25 transition-all duration-200"
          >
            Get Started →
          </Link>
          <Link
            href="/architecture"
            className="inline-flex items-center gap-2 rounded-lg border border-white/20 px-6 py-3 font-medium text-white hover:bg-white/5 transition-all duration-200"
          >
            Architecture
          </Link>
        </div>
      </div>

      {/* Features Grid */}
      <DocSection title="Key Features" description="What makes Extru powerful">
        <div className="grid gap-4 md:grid-cols-2">
          <Card
            icon="📊"
            title="Real-time Telemetry"
            description="Stream voltage, current, power, and energy data in real-time from your devices"
          />
          <Card
            icon="⚙️"
            title="Remote Control"
            description="Toggle device relays instantly from the web dashboard"
          />
          <Card
            icon="☁️"
            title="Unified MQTT Broker"
            description="Single Elysia server handles MQTT and HTTP API for simplified deployment"
          />
          <Card
            icon="🔒"
            title="Device Security"
            description="OTP-based registration with secure device ownership enforcement"
          />
        </div>
      </DocSection>

      {/* Quick Stats */}
      <div className="grid gap-4 md:grid-cols-4">
        {[
          { label: "MQTT Port", value: "1884" },
          { label: "API Port", value: "3002" },
          { label: "Memory Usage", value: "~40MB" },
          { label: "Update Rate", value: "2 sec" },
        ].map((stat) => (
          <div
            key={stat.label}
            className="glass glass-hover rounded-lg p-6 text-center"
          >
            <div className="text-2xl font-bold text-cyan-400">{stat.value}</div>
            <div className="text-sm text-gray-400">{stat.label}</div>
          </div>
        ))}
      </div>

      {/* Tech Stack */}
      <DocSection title="Technology Stack">
        <div className="grid gap-6 md:grid-cols-2">
          <div>
            <h3 className="mb-3 font-semibold text-white">Frontend</h3>
            <ul className="space-y-2 text-sm text-gray-400">
              <li>✓ Next.js 16 with React 19</li>
              <li>✓ Tailwind CSS v4 for styling</li>
              <li>✓ tRPC for type-safe API</li>
              <li>✓ React Query for caching</li>
            </ul>
          </div>
          <div>
            <h3 className="mb-3 font-semibold text-white">Backend</h3>
            <ul className="space-y-2 text-sm text-gray-400">
              <li>✓ Elysia v1.4.26 HTTP server</li>
              <li>✓ Aedes MQTT broker</li>
              <li>✓ PostgreSQL database</li>
              <li>✓ InfluxDB for time-series</li>
            </ul>
          </div>
          <div>
            <h3 className="mb-3 font-semibold text-white">Device</h3>
            <ul className="space-y-2 text-sm text-gray-400">
              <li>✓ ESP32 microcontroller</li>
              <li>✓ WiFi provisioning</li>
              <li>✓ MQTT connectivity</li>
              <li>✓ Real-time telemetry</li>
            </ul>
          </div>
          <div>
            <h3 className="mb-3 font-semibold text-white">Infrastructure</h3>
            <ul className="space-y-2 text-sm text-gray-400">
              <li>✓ Bun package manager</li>
              <li>✓ Turborepo monorepo</li>
              <li>✓ TypeScript for type safety</li>
              <li>✓ Prisma ORM</li>
            </ul>
          </div>
        </div>
      </DocSection>

      {/* Quick Links */}
      <DocSection title="Quick Links">
        <div className="grid gap-3">
          {[
            { title: "Getting Started", desc: "Set up your first device", href: "/getting-started" },
            { title: "Device Setup", desc: "Configure ESP32 firmware", href: "/device-setup" },
            { title: "MQTT Protocol", desc: "Understand MQTT topics", href: "/mqtt" },
            { title: "API Reference", desc: "API endpoints documentation", href: "/api" },
          ].map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="glass glass-hover flex items-center justify-between rounded-lg p-4 transition-smooth"
            >
              <div>
                <h4 className="font-medium text-white">{link.title}</h4>
                <p className="text-sm text-gray-400">{link.desc}</p>
              </div>
              <span className="text-gray-600">→</span>
            </Link>
          ))}
        </div>
      </DocSection>
    </div>
  );
}

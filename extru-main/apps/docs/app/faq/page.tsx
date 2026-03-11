import { DocSection, Card } from "@/components/doc-components";

export default function FAQ() {
  return (
    <div className="space-y-12">
      <div>
        <h1 className="text-4xl font-bold">Frequently Asked Questions</h1>
        <p className="mt-4 text-lg text-gray-400">
          Common questions about Extru and how to use it
        </p>
      </div>

      <DocSection title="General">
        <div className="space-y-4">
          <div className="glass glass-hover rounded-lg p-6">
            <h4 className="mb-2 font-semibold text-cyan-400">
              What is Extru?
            </h4>
            <p className="text-sm text-gray-400">
              Extru is an open-source ESP32-based energy monitoring system that
              allows you to track real-time voltage, current, power, and energy
              consumption from your devices. It provides a modern web dashboard
              for visualization and remote control capabilities.
            </p>
          </div>

          <div className="glass glass-hover rounded-lg p-6">
            <h4 className="mb-2 font-semibold text-cyan-400">
              What hardware do I need?
            </h4>
            <p className="text-sm text-gray-400">
              Minimum: ESP32 board, WiFi network, and a computer to run the
              server. Recommended: Current/voltage sensors (ACS712), relay
              module for control, and stable power supply.
            </p>
          </div>

          <div className="glass glass-hover rounded-lg p-6">
            <h4 className="mb-2 font-semibold text-cyan-400">
              Is Extru free to use?
            </h4>
            <p className="text-sm text-gray-400">
              Yes! Extru is open-source and free. You can self-host it on your
              own infrastructure or cloud provider.
            </p>
          </div>

          <div className="glass glass-hover rounded-lg p-6">
            <h4 className="mb-2 font-semibold text-cyan-400">
              Can I use this commercially?
            </h4>
            <p className="text-sm text-gray-400">
              Yes, the license allows commercial use. Review the LICENSE file
              for specific terms and conditions.
            </p>
          </div>
        </div>
      </DocSection>

      <DocSection title="Getting Started">
        <div className="space-y-4">
          <div className="glass glass-hover rounded-lg p-6">
            <h4 className="mb-2 font-semibold text-cyan-400">
              How long does setup take?
            </h4>
            <p className="text-sm text-gray-400">
              Development environment: 15-20 minutes. Device setup: 10-15
              minutes. Total: ~30-35 minutes for a complete first setup.
            </p>
          </div>

          <div className="glass glass-hover rounded-lg p-6">
            <h4 className="mb-2 font-semibold text-cyan-400">
              Do I need coding experience?
            </h4>
            <p className="text-sm text-gray-400">
              No. Basic commands are provided in the Getting Started guide.
              Device setup is mostly configuration-based with copy-paste.
            </p>
          </div>

          <div className="glass glass-hover rounded-lg p-6">
            <h4 className="mb-2 font-semibold text-cyan-400">
              What Operating Systems are supported?
            </h4>
            <p className="text-sm text-gray-400">
              Windows, macOS, and Linux are all supported. Bun runs on all three
              platforms.
            </p>
          </div>
        </div>
      </DocSection>

      <DocSection title="Devices & Telemetry">
        <div className="space-y-4">
          <div className="glass glass-hover rounded-lg p-6">
            <h4 className="mb-2 font-semibold text-cyan-400">
              How many devices can I connect?
            </h4>
            <p className="text-sm text-gray-400">
              Theoretically unlimited. Performance depends on your hardware,
              database size, and network capacity. Tested with 100+ concurrent
              connections.
            </p>
          </div>

          <div className="glass glass-hover rounded-lg p-6">
            <h4 className="mb-2 font-semibold text-cyan-400">
              What's the update frequency?
            </h4>
            <p className="text-sm text-gray-400">
              Default is 2 seconds for telemetry readings. This is configurable
              in the device firmware.
            </p>
          </div>

          <div className="glass glass-hover rounded-lg p-6">
            <h4 className="mb-2 font-semibold text-cyan-400">
              Can I access data remotely?
            </h4>
            <p className="text-sm text-gray-400">
              Yes. Deploy to a cloud provider (AWS, Azure, GCP, etc.) to access
              your dashboard and API from anywhere with an internet connection.
            </p>
          </div>

          <div className="glass glass-hover rounded-lg p-6">
            <h4 className="mb-2 font-semibold text-cyan-400">
              How much data storage do I need?
            </h4>
            <p className="text-sm text-gray-400">
              With 2-second updates: ~1.5MB per device per day. 100 devices: ~150MB/day
              or ~5GB/month. InfluxDB is designed for efficient compression.
            </p>
          </div>

          <div className="glass glass-hover rounded-lg p-6">
            <h4 className="mb-2 font-semibold text-cyan-400">
              Can I export data?
            </h4>
            <p className="text-sm text-gray-400">
              Currently, data is accessible via the API. Direct export feature
              (CSV/JSON) is planned for v2.0.
            </p>
          </div>
        </div>
      </DocSection>

      <DocSection title="Security & Privacy">
        <div className="space-y-4">
          <div className="glass glass-hover rounded-lg p-6">
            <h4 className="mb-2 font-semibold text-cyan-400">
              Is my data secure?
            </h4>
            <p className="text-sm text-gray-400">
              Data is transmitted over encrypted connections (MQTT over TLS recommended for production).
              User authentication uses OAuth 2.0. Device registration uses OTP validation.
              Self-hosted means you control your data.
            </p>
          </div>

          <div className="glass glass-hover rounded-lg p-6">
            <h4 className="mb-2 font-semibold text-cyan-400">
              Can I self-host Extru?
            </h4>
            <p className="text-sm text-gray-400">
              Yes! Everything is open-source. Deploy on your own servers,
              Docker, Kubernetes, or any cloud provider.
            </p>
          </div>

          <div className="glass glass-hover rounded-lg p-6">
            <h4 className="mb-2 font-semibold text-cyan-400">
              Do you collect any data about my usage?
            </h4>
            <p className="text-sm text-gray-400">
              No. Self-hosted means zero telemetry or tracking. All data remains
              on your infrastructure.
            </p>
          </div>

          <div className="glass glass-hover rounded-lg p-6">
            <h4 className="mb-2 font-semibold text-cyan-400">
              How is Google OAuth handled?
            </h4>
            <p className="text-sm text-gray-400">
              Google only verifies identity. Once logged in, communication with
              Google stops. All device data and telemetry are stored only in your
              PostgreSQL and InfluxDB.
            </p>
          </div>
        </div>
      </DocSection>

      <DocSection title="Troubleshooting & Support">
        <div className="space-y-4">
          <div className="glass glass-hover rounded-lg p-6">
            <h4 className="mb-2 font-semibold text-cyan-400">
              My device won't connect. What do I do?
            </h4>
            <p className="text-sm text-gray-400">
              Check the Device Setup section. Common issues: wrong WiFi credentials,
              expired OTP, or MQTT broker not running. See Troubleshooting guide for
              detailed diagnostics.
            </p>
          </div>

          <div className="glass glass-hover rounded-lg p-6">
            <h4 className="mb-2 font-semibold text-cyan-400">
              Where can I get help?
            </h4>
            <p className="text-sm text-gray-400">
              1. Check the Troubleshooting section
              <br />
              2. Review this FAQ
              <br />
              3. Check project documentation in /notes folder
              <br />
              4. Open an issue on GitHub
            </p>
          </div>

          <div className="glass glass-hover rounded-lg p-6">
            <h4 className="mb-2 font-semibold text-cyan-400">
              How do I report a bug?
            </h4>
            <p className="text-sm text-gray-400">
              Open an issue on GitHub with: description of the problem, steps to
              reproduce, expected behavior, actual behavior, and relevant logs.
            </p>
          </div>
        </div>
      </DocSection>

      <DocSection title="Advanced Usage">
        <div className="space-y-4">
          <div className="glass glass-hover rounded-lg p-6">
            <h4 className="mb-2 font-semibold text-cyan-400">
              Can I integrate with other systems?
            </h4>
            <p className="text-sm text-gray-400">
              Yes. Extru exposes a REST API and MQTT topics. You can subscribe to
              MQTT or call the HTTP API from other applications.
            </p>
          </div>

          <div className="glass glass-hover rounded-lg p-6">
            <h4 className="mb-2 font-semibold text-cyan-400">
              Can I modify the code?
            </h4>
            <p className="text-sm text-gray-400">
              Yes! It's open-source. Modify, extend, and redistribute as per the
              license. We'd love pull requests improving the project.
            </p>
          </div>

          <div className="glass glass-hover rounded-lg p-6">
            <h4 className="mb-2 font-semibold text-cyan-400">
              How do I deploy to production?
            </h4>
            <p className="text-sm text-gray-400">
              Use Docker or your cloud provider's container service (App Service,
              Cloud Run, ECS, etc.). See deployment guides in the docs folder.
            </p>
          </div>

          <div className="glass glass-hover rounded-lg p-6">
            <h4 className="mb-2 font-semibold text-cyan-400">
              What about scaling for 1000+ devices?
            </h4>
            <p className="text-sm text-gray-400">
              Architecture supports horizontal scaling with Kubernetes,
              load balancing, and database replication. Consider sharding devices
              across multiple MQTT broker instances.
            </p>
          </div>
        </div>
      </DocSection>

      <DocSection title="Feature Requests & Roadmap">
        <div className="space-y-4">
          <div className="glass glass-hover rounded-lg p-6">
            <h4 className="mb-2 font-semibold text-cyan-400">
              What features are planned?
            </h4>
            <p className="text-sm text-gray-400">
              Check the project README and GitHub issues for the roadmap.
              Planned: data export, webhooks, mobile app, alerts/notifications,
              and advanced analytics.
            </p>
          </div>

          <div className="glass glass-hover rounded-lg p-6">
            <h4 className="mb-2 font-semibold text-cyan-400">
              Can I request a feature?
            </h4>
            <p className="text-sm text-gray-400">
              Yes! Open a GitHub issue with label "feature-request". Describe the
              use case and why it would be valuable.
            </p>
          </div>
        </div>
      </DocSection>
    </div>
  );
}

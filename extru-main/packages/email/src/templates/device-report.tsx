import {
  Body,
  Container,
  Head,
  Heading,
  Html,
  Preview,
  Section,
  Text,
} from "@react-email/components";

interface PowerPoint {
  time: string;
  value: number;
}

interface DeviceReportEmailProps {
  deviceName: string;
  serialNumber: string;
  startDate: string;
  endDate: string;
  totalPowerUsageKwh: number;
  avgPowerW: number;
  maxPowerW: number;
  minPowerW: number;
  powerPoints: PowerPoint[];
}

export const DeviceReportEmail = ({
  deviceName,
  serialNumber,
  startDate,
  endDate,
  totalPowerUsageKwh,
  avgPowerW,
  maxPowerW,
  minPowerW,
  powerPoints,
}: DeviceReportEmailProps) => {
  const startText = new Date(startDate).toLocaleString();
  const endText = new Date(endDate).toLocaleString();
  const previewPoints = powerPoints.slice(0, 20);

  return (
    <Html>
      <Head>
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <meta name="x-apple-disable-message-reformatting" />
        <style>{`
          @media only screen and (max-width: 600px) {
            .stats-container {
              display: block !important;
            }
            .stats-box {
              margin-bottom: 12px !important;
              width: 100% !important;
            }
            .stats-box:last-child {
              margin-bottom: 0 !important;
            }
            .container {
              padding: 20px 16px !important;
            }
            .total-container {
              padding: 24px 16px !important;
              margin: 20px 0 !important;
            }
            .h1 {
              font-size: 24px !important;
              margin: 0 0 16px !important;
            }
            .h2 {
              font-size: 12px !important;
              margin: 24px 0 12px !important;
            }
            .total-value {
              font-size: 36px !important;
            }
            .text {
              font-size: 13px !important;
            }
            table {
              font-size: 11px !important;
            }
            td, th {
              padding: 8px 10px !important;
            }
            .stats-value {
              font-size: 18px !important;
            }
          }
        `}</style>
      </Head>
      <Preview>{`Power usage report for ${deviceName}`}</Preview>
      <Body style={main}>
        <Container style={container} className="container">
          <Heading style={h1} className="h1">Power Usage Report</Heading>
          <Text style={text} className="text">
            Device: <strong>{deviceName}</strong> ({serialNumber})
          </Text>
          <Text style={text} className="text">From: {startText}</Text>
          <Text style={text} className="text">To: {endText}</Text>

          <Section style={totalContainer} className="total-container">
            <Text style={totalLabel}>FULL POWER USAGE</Text>
            <Text style={totalValue} className="total-value">{totalPowerUsageKwh.toFixed(2)} kWh</Text>
          </Section>

          <div style={statsContainer} className="stats-container">
            <Section style={statsBox} className="stats-box">
              <Text style={statsLabel}>Average Load</Text>
              <Text style={statsValue} className="stats-value">{avgPowerW.toFixed(2)} W</Text>
            </Section>
            <Section style={statsBox} className="stats-box">
              <Text style={statsLabel}>Peak Usage</Text>
              <Text style={statsValue} className="stats-value">{maxPowerW.toFixed(2)} W</Text>
            </Section>
            <Section style={statsBox} className="stats-box">
              <Text style={statsLabel}>Minimum Load</Text>
              <Text style={statsValue} className="stats-value">{minPowerW.toFixed(2)} W</Text>
            </Section>
          </div>

          <Heading as="h2" style={h2} className="h2">Power Usage (Graph Data Points)</Heading>
          <Section style={tableContainer}>
            <table style={table}>
              <thead>
                <tr>
                  <th style={th}>Time</th>
                  <th style={th}>Power (W)</th>
                </tr>
              </thead>
              <tbody>
                {previewPoints.map((point) => (
                  <tr key={`${point.time}-${point.value}`}>
                    <td style={td}>{new Date(point.time).toLocaleString()}</td>
                    <td style={td}>{point.value.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Section>

          {powerPoints.length > previewPoints.length && (
            <Text style={footer}>
              Showing first {previewPoints.length} points out of {powerPoints.length} total points.
            </Text>
          )}
        </Container>
      </Body>
    </Html>
  );
};

const main = {
  backgroundColor: "#f8fafc",
  fontFamily:
    'ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
};

const container = {
  margin: "0 auto",
  padding: "40px 20px",
  backgroundColor: "#ffffff",
  borderRadius: "16px",
  maxWidth: "600px",
  width: "100%",
  border: "1px solid #f1f5f9",
};

const h1 = {
  color: "#0f172a",
  fontSize: "28px",
  fontWeight: "bold",
  textAlign: "center" as const,
  margin: "0 0 20px",
  letterSpacing: "-0.02em",
};

const h2 = {
  color: "#334155",
  fontSize: "14px",
  fontWeight: "bold",
  margin: "32px 0 16px",
  textTransform: "uppercase" as const,
  letterSpacing: "0.1em",
};

const text = {
  color: "#475569",
  fontSize: "14px",
  lineHeight: "24px",
  margin: "4px 0",
};

const totalContainer = {
  background: "#0f172a",
  borderRadius: "16px",
  margin: "32px 0",
  padding: "32px",
  textAlign: "center" as const,
};

const totalLabel = {
  color: "#94a3b8",
  fontSize: "10px",
  fontWeight: "bold",
  letterSpacing: "0.15em",
  textTransform: "uppercase" as const,
  margin: "0 0 12px",
};

const totalValue = {
  color: "#a3e635",
  fontSize: "42px",
  fontWeight: "bold",
  margin: "0",
  letterSpacing: "-0.01em",
};

const statsContainer = {
  display: "flex" as const,
  justifyContent: "space-between" as const,
  gap: "12px",
  margin: "24px 0",
  width: "100%",
};

const statsBox = {
  flex: "1" as const,
  background: "#f8fafc",
  border: "1px solid #f1f5f9",
  borderRadius: "12px",
  padding: "16px",
  textAlign: "center" as const,
  minWidth: "0",
};

const statsLabel = {
  color: "#64748b",
  fontSize: "9px",
  fontWeight: "bold",
  textTransform: "uppercase" as const,
  letterSpacing: "0.05em",
  margin: "0 0 4px",
};

const statsValue = {
  color: "#0f172a",
  fontSize: "16px",
  fontWeight: "bold",
  margin: "0",
};

const tableContainer = {
  border: "1px solid #f1f5f9",
  borderRadius: "12px",
  overflow: "auto" as const,
  maxWidth: "100%",
};

const table = {
  width: "100%",
  borderCollapse: "separate" as const,
  borderSpacing: "0",
  minWidth: "300px",
};

const th = {
  textAlign: "left" as const,
  background: "#f8fafc",
  color: "#475569",
  fontSize: "11px",
  fontWeight: "bold",
  padding: "12px 16px",
  borderBottom: "1px solid #f1f5f9",
  textTransform: "uppercase" as const,
  letterSpacing: "0.05em",
};

const td = {
  fontSize: "13px",
  color: "#64748b",
  padding: "12px 16px",
  borderBottom: "1px solid #f8fafc",
};

const footer = {
  color: "#94a3b8",
  fontSize: "12px",
  textAlign: "center" as const,
  marginTop: "32px",
};

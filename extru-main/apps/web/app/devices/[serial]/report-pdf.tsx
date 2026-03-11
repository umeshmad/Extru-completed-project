import {
  Document,
  Page,
  StyleSheet,
  Text,
  View,
} from "@react-pdf/renderer";

type PowerPoint = {
  time: string;
  value: number;
};

export type DeviceReportData = {
  serialNumber: string;
  deviceName: string;
  startDate: string;
  endDate: string;
  powerPoints: PowerPoint[];
  totalPowerUsageKwh: number;
  maxPowerW: number;
  minPowerW: number;
  avgPowerW: number;
};

const styles = StyleSheet.create({
  page: {
    padding: 40,
    fontSize: 10,
    fontFamily: "Helvetica",
    color: "#334155",
    backgroundColor: "#ffffff",
  },
  header: {
    marginBottom: 24,
    borderBottomWidth: 1,
    borderBottomColor: "#f1f5f9",
    paddingBottom: 16,
  },
  title: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#0f172a",
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 9,
    color: "#64748b",
    textTransform: "uppercase",
    letterSpacing: 1,
    marginBottom: 2,
  },
  totalCard: {
    marginVertical: 20,
    padding: 24,
    backgroundColor: "#0f172a",
    borderRadius: 16,
    position: "relative",
    overflow: "hidden",
  },
  totalLabel: {
    color: "#94a3b8",
    fontSize: 9,
    fontWeight: "bold",
    letterSpacing: 1.5,
    textTransform: "uppercase",
    marginBottom: 8,
  },
  totalValue: {
    fontSize: 36,
    color: "#a3e635",
    fontWeight: "bold",
  },
  statsRow: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 24,
  },
  statsItem: {
    flex: 1,
    padding: 16,
    backgroundColor: "#f8fafc",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#f1f5f9",
  },
  statsLabel: {
    fontSize: 8,
    fontWeight: "bold",
    color: "#64748b",
    textTransform: "uppercase",
    letterSpacing: 1,
    marginBottom: 4,
  },
  statsValue: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#0f172a",
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: "bold",
    color: "#0f172a",
    marginBottom: 12,
    marginTop: 8,
    textTransform: "uppercase",
    letterSpacing: 1,
  },
  table: {
    width: "100%",
    borderRadius: 12,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#f1f5f9",
  },
  tableHeader: {
    flexDirection: "row",
    backgroundColor: "#f8fafc",
    padding: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#f1f5f9",
  },
  thTime: {
    flex: 2,
    fontSize: 9,
    fontWeight: "bold",
    color: "#475569",
  },
  thPower: {
    flex: 1,
    fontSize: 9,
    fontWeight: "bold",
    color: "#475569",
    textAlign: "right",
  },
  tableRow: {
    flexDirection: "row",
    padding: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#f8fafc",
  },
  tdTime: {
    flex: 2,
    fontSize: 9,
    color: "#64748b",
  },
  tdPower: {
    flex: 1,
    fontSize: 9,
    fontWeight: "bold",
    color: "#0f172a",
    textAlign: "right",
  },
  footer: {
    marginTop: 16,
    fontSize: 8,
    color: "#94a3b8",
    textAlign: "center",
  },
});

export function DeviceReportPdf({ report }: { report: DeviceReportData }) {
  const previewPoints = report.powerPoints.slice(0, 40);

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <Text style={styles.subtitle}>Intelligence Analysis</Text>
          <Text style={styles.title}>Power Usage Report</Text>
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
            <Text style={styles.subtitle}>Device: {report.deviceName}</Text>
            <Text style={styles.subtitle}>Serial: {report.serialNumber}</Text>
          </View>
        </View>

        <View style={styles.totalCard}>
          <Text style={styles.totalLabel}>Full Power Consumption</Text>
          <Text style={styles.totalValue}>{report.totalPowerUsageKwh.toFixed(2)} kWh</Text>
        </View>

        <View style={styles.statsRow}>
          <View style={styles.statsItem}>
            <Text style={styles.statsLabel}>Average Load</Text>
            <Text style={styles.statsValue}>{report.avgPowerW.toFixed(2)} W</Text>
          </View>
          <View style={styles.statsItem}>
            <Text style={styles.statsLabel}>Peak Usage</Text>
            <Text style={styles.statsValue}>{report.maxPowerW.toFixed(2)} W</Text>
          </View>
          <View style={styles.statsItem}>
            <Text style={styles.statsLabel}>Minimum Load</Text>
            <Text style={styles.statsValue}>{report.minPowerW.toFixed(2)} W</Text>
          </View>
        </View>

        <Text style={styles.sectionTitle}>Detailed Analysis Points</Text>
        <View style={styles.table}>
          <View style={styles.tableHeader}>
            <Text style={styles.thTime}>TIME STAMP</Text>
            <Text style={styles.thPower}>LOAD (W)</Text>
          </View>
          {previewPoints.map((point) => (
            <View style={styles.tableRow} key={`${point.time}-${point.value}`}>
              <Text style={styles.tdTime}>{new Date(point.time).toLocaleString()}</Text>
              <Text style={styles.tdPower}>{point.value.toFixed(2)}</Text>
            </View>
          ))}
        </View>

        <Text style={styles.footer}>
          Analysis Period: {new Date(report.startDate).toLocaleString()} - {new Date(report.endDate).toLocaleString()}
          {"\n"}
          {report.powerPoints.length > previewPoints.length
            ? `Showing sample of ${previewPoints.length} from ${report.powerPoints.length} total records.`
            : `Complete report with ${report.powerPoints.length} records.`}
        </Text>
      </Page>
    </Document>
  );
}

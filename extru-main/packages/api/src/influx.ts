import { InfluxDB } from "@influxdata/influxdb-client";

import { env } from "@extru/env";

type FluxRow = Record<string, string | number | boolean | null>;

let _influxClient: InfluxDB | null = null;

function getInfluxClient() {
  if (!_influxClient) {
    _influxClient = new InfluxDB({
      url: env.INFLUX_URL,
      token: env.INFLUX_TOKEN,
    });
  }
  return _influxClient;
}

export function getInfluxQueryApi() {
  return getInfluxClient().getQueryApi(env.INFLUX_ORG);
}

export async function queryFlux<T extends FluxRow>(
  query: string,
): Promise<T[]> {
  try {
    return (await getInfluxQueryApi().collectRows(query)) as T[];
  } catch (error) {
    console.error("[InfluxDB] Query failed:", error);
    return [];
  }
}

export function buildSerialFilter(serialNumbers: string[]) {
  if (!serialNumbers.length) return "false";
  const clauses = serialNumbers.map(
    (serial) => `r.serialNumber == "${serial}"`,
  );
  return `(${clauses.join(" or ")})`;
}

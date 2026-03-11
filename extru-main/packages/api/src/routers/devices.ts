import { TRPCError } from "@trpc/server";
import { z } from "zod";

import { env } from "@extru/env";

import { protectedProcedure, createTRPCRouter } from "../trpc";

import { buildSerialFilter, queryFlux } from "../influx";

async function sendRelayCommand(serialNumber: string, state: "on" | "off") {
  const url = `${env.MQTT_SERVER_HTTP_URL}/devices/${encodeURIComponent(serialNumber)}/relay`;
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (env.MQTT_SERVER_API_KEY) {
    headers["x-broker-key"] = env.MQTT_SERVER_API_KEY;
  }

  const res = await fetch(url, {
    method: "POST",
    headers,
    body: JSON.stringify({ state }),
  });

  if (!res.ok) {
    const text = await res.text();
    return { data: null, error: { status: res.status, message: text } };
  }

  const data = (await res.json()) as { success: boolean; relayState: boolean };
  return { data, error: null };
}

const rangeSchema = z.enum(["daily", "weekly", "monthly"]);
const reportRangeSchema = z.object({
  serialNumber: z.string().min(1),
  startDate: z.string().datetime(),
  endDate: z.string().datetime(),
});

function getRangeParams(range: z.infer<typeof rangeSchema>) {
  switch (range) {
    case "daily":
      return { start: "-1d", window: "1h" };
    case "weekly":
      return { start: "-7d", window: "1d" };
    case "monthly":
      return { start: "-30d", window: "1d" };
  }
}

function isWorkingDevice(device: { isOnline: boolean; lastSeen: Date }) {
  const threshold = Date.now() - 1 * 60 * 1000;
  return device.isOnline && device.lastSeen.getTime() >= threshold;
}

type PowerPoint = { time: string; value: number };

function computeTotalPowerUsageKwh(points: PowerPoint[]) {
  if (points.length < 2) return 0;

  let totalKwh = 0;
  for (let i = 1; i < points.length; i++) {
    const previous = points[i - 1];
    const current = points[i];

    const previousTime = new Date(previous.time).getTime();
    const currentTime = new Date(current.time).getTime();
    if (Number.isNaN(previousTime) || Number.isNaN(currentTime) || currentTime <= previousTime) {
      continue;
    }

    const hours = (currentTime - previousTime) / 3_600_000;
    const averagePowerW = (previous.value + current.value) / 2;
    totalKwh += (averagePowerW / 1000) * hours;
  }

  return totalKwh;
}

export const devicesRouter = createTRPCRouter({
  list: protectedProcedure.query(async ({ ctx }) => {
    const devices = await ctx.db.device.findMany({
      where: { userId: ctx.session.user.id, isRegistered: true },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        serialNumber: true,
        isOnline: true,
        isRegistered: true,
        lastSeen: true,
        relayState: true,
        cutOffVoltage: true,
      },
    });

    return devices.map((device) => ({
      ...device,
      isWorking: isWorkingDevice(device),
    }));
  }),

  devicesPower: protectedProcedure.query(async ({ ctx }) => {
    const devices = await ctx.db.device.findMany({
      where: { userId: ctx.session.user.id, isRegistered: true },
      select: { serialNumber: true, name: true },
    });

    if (!devices.length) return [];

    const serialFilter = buildSerialFilter(devices.map((d) => d.serialNumber));

    const query = `
from(bucket: "${env.INFLUX_BUCKET}")
  |> range(start: -1h)
  |> filter(fn: (r) => r._measurement == "energy_usage")
  |> filter(fn: (r) => ${serialFilter})
  |> filter(fn: (r) => r._field == "power")
  |> group(columns: ["serialNumber"])
  |> last()
  |> keep(columns: ["serialNumber", "_value"])
`;

    const rows = await queryFlux<{ serialNumber: string; _value: number }>(query);
    
    return rows.map((row) => ({
      serialNumber: row.serialNumber,
      power: Number(row._value) || 0,
    }));
  }),

  summary: protectedProcedure.query(async ({ ctx }) => {
    const devices = await ctx.db.device.findMany({
      where: { userId: ctx.session.user.id, isRegistered: true },
      select: { serialNumber: true, isOnline: true, lastSeen: true },
    });

    const working = devices.filter(isWorkingDevice);
    const serialNumbers = working.map((device) => device.serialNumber);

    if (!serialNumbers.length) {
      return {
        averageVoltage: 0,
        totalWattage: 0,
        workingCount: 0,
        totalCount: devices.length,
      };
    }

    const serialFilter = buildSerialFilter(serialNumbers);

    const voltageQuery = `
from(bucket: "${env.INFLUX_BUCKET}")
  |> range(start: -5m)
  |> filter(fn: (r) => r._measurement == "energy_usage")
  |> filter(fn: (r) => ${serialFilter})
  |> filter(fn: (r) => r._field == "voltage")
  |> aggregateWindow(every: 1m, fn: mean, createEmpty: false)
  |> group(columns: ["serialNumber"])
  |> last()
`;

    const powerQuery = `
from(bucket: "${env.INFLUX_BUCKET}")
  |> range(start: -5m)
  |> filter(fn: (r) => r._measurement == "energy_usage")
  |> filter(fn: (r) => ${serialFilter})
  |> filter(fn: (r) => r._field == "power")
  |> aggregateWindow(every: 1m, fn: mean, createEmpty: false)
  |> group(columns: ["serialNumber"])
  |> last()
`;

    const peakPower24hQuery = `
from(bucket: "${env.INFLUX_BUCKET}")
  |> range(start: -24h)
  |> filter(fn: (r) => r._measurement == "energy_usage")
  |> filter(fn: (r) => ${serialFilter})
  |> filter(fn: (r) => r._field == "power")
  |> aggregateWindow(every: 1m, fn: mean, createEmpty: false)
  |> group(columns: ["_time"])
  |> sum()
  |> max()
  |> keep(columns: ["_value"])
`;

    const voltageRows = await queryFlux<{ _value: number }>(voltageQuery);
    const powerRows = await queryFlux<{ _value: number }>(powerQuery);
    const peakPower24hRows = await queryFlux<{ _value: number }>(peakPower24hQuery);

    let averageVoltage = 0;
    let totalWattage = 0;
    let peakWattage24h = 0;

    try {
      const voltageValues = voltageRows
        .map((row) => Number(row._value))
        .filter((value) => !Number.isNaN(value));
      const powerValues = powerRows
        .map((row) => Number(row._value))
        .filter((value) => !Number.isNaN(value));

      averageVoltage = voltageValues.length
        ? voltageValues.reduce((a, b) => a + b, 0) / voltageValues.length
        : 0;

      totalWattage = powerValues.reduce((a, b) => a + b, 0);
      peakWattage24h = Number(peakPower24hRows[0]?._value ?? 0) || 0;
    } catch (error) {
      console.error("[Dashboard] Summary InfluxDB query failed:", error);
    }

    return {
      averageVoltage,
      totalWattage,
      peakWattage24h,
      workingCount: working.length,
      totalCount: devices.length,
    };
  }),

  energyChart: protectedProcedure
    .input(z.object({ range: rangeSchema }))
    .query(async ({ ctx, input }) => {
      const devices = await ctx.db.device.findMany({
        where: { userId: ctx.session.user.id },
        select: { serialNumber: true },
      });

      const serialNumbers = devices.map((device) => device.serialNumber);
      if (!serialNumbers.length) return [];

      const { start, window } = getRangeParams(input.range);
      const serialFilter = buildSerialFilter(serialNumbers);

      const query = `
from(bucket: "${env.INFLUX_BUCKET}")
  |> range(start: ${start})
  |> filter(fn: (r) => r._measurement == "energy_usage")
  |> filter(fn: (r) => ${serialFilter})
  |> filter(fn: (r) => r._field == "energy")
  |> group(columns: ["serialNumber"])
  |> sort(columns: ["_time"])
  |> difference(nonNegative: true)
  |> aggregateWindow(every: ${window}, fn: sum, createEmpty: false)
  |> group(columns: ["_time"])
  |> sum()
  |> map(fn: (r) => ({ r with _value: r._value / 1000.0 }))
  |> keep(columns: ["_time", "_value"])
`;

      const rows = await queryFlux<{ _time: string; _value: number }>(query);

      return rows.map((row) => ({
        time: row._time,
        value: Number(row._value) || 0,
      }));
    }),

  voltageChart: protectedProcedure
    .input(z.object({ range: rangeSchema }))
    .query(async ({ ctx, input }) => {
      const devices = await ctx.db.device.findMany({
        where: { userId: ctx.session.user.id },
        select: { serialNumber: true },
      });

      const serialNumbers = devices.map((device) => device.serialNumber);
      if (!serialNumbers.length) return [];

      const { start, window } = getRangeParams(input.range);
      const serialFilter = buildSerialFilter(serialNumbers);

      const query = `
from(bucket: "${env.INFLUX_BUCKET}")
  |> range(start: ${start})
  |> filter(fn: (r) => r._measurement == "energy_usage")
  |> filter(fn: (r) => ${serialFilter})
  |> filter(fn: (r) => r._field == "voltage")
  |> aggregateWindow(every: ${window}, fn: mean, createEmpty: false)
  |> group(columns: ["_time"])
  |> mean()
  |> keep(columns: ["_time", "_value"])
`;

      const rows = await queryFlux<{ _time: string; _value: number }>(query);

      return rows.map((row) => ({
        time: row._time,
        value: Number(row._value) || 0,
      }));
    }),

  deviceEnergyChart: protectedProcedure
    .input(
      z.object({ serialNumber: z.string().min(1), range: rangeSchema }),
    )
    .query(async ({ ctx, input }) => {
      const device = await ctx.db.device.findFirst({
        where: {
          userId: ctx.session.user.id,
          serialNumber: input.serialNumber,
        },
        select: { serialNumber: true },
      });

      if (!device) return [];

      const { start, window } = getRangeParams(input.range);
      const query = `
from(bucket: "${env.INFLUX_BUCKET}")
  |> range(start: ${start})
  |> filter(fn: (r) => r._measurement == "energy_usage")
  |> filter(fn: (r) => r.serialNumber == "${input.serialNumber}")
  |> filter(fn: (r) => r._field == "energy")
  |> sort(columns: ["_time"])
  |> difference(nonNegative: true)
  |> aggregateWindow(every: ${window}, fn: sum, createEmpty: false)
  |> map(fn: (r) => ({ r with _value: r._value / 1000.0 }))
  |> keep(columns: ["_time", "_value"])
`;

      const rows = await queryFlux<{ _time: string; _value: number }>(query);

      return rows.map((row) => ({
        time: row._time,
        value: Number(row._value) || 0,
      }));
    }),

  deviceVoltageChart: protectedProcedure
    .input(
      z.object({ serialNumber: z.string().min(1), range: rangeSchema }),
    )
    .query(async ({ ctx, input }) => {
      const device = await ctx.db.device.findFirst({
        where: {
          userId: ctx.session.user.id,
          serialNumber: input.serialNumber,
        },
        select: { serialNumber: true },
      });

      if (!device) return [];

      const { start, window } = getRangeParams(input.range);
      const query = `
from(bucket: "${env.INFLUX_BUCKET}")
  |> range(start: ${start})
  |> filter(fn: (r) => r._measurement == "energy_usage")
  |> filter(fn: (r) => r.serialNumber == "${input.serialNumber}")
  |> filter(fn: (r) => r._field == "voltage")
  |> aggregateWindow(every: ${window}, fn: mean, createEmpty: false)
  |> keep(columns: ["_time", "_value"])
`;

      const rows = await queryFlux<{ _time: string; _value: number }>(query);

      return rows.map((row) => ({
        time: row._time,
        value: Number(row._value) || 0,
      }));
    }),

  reportData: protectedProcedure
    .input(reportRangeSchema)
    .query(async ({ ctx, input }) => {
      const device = await ctx.db.device.findFirst({
        where: {
          userId: ctx.session.user.id,
          serialNumber: input.serialNumber,
        },
        select: { serialNumber: true, name: true },
      });

      if (!device) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Device not found" });
      }

      const start = new Date(input.startDate);
      const end = new Date(input.endDate);
      if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start >= end) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Invalid date range" });
      }

      const window = end.getTime() - start.getTime() <= 2 * 24 * 60 * 60 * 1000 ? "15m" : "1h";

      const powerQuery = `
from(bucket: "${env.INFLUX_BUCKET}")
  |> range(start: time(v: "${start.toISOString()}"), stop: time(v: "${end.toISOString()}"))
  |> filter(fn: (r) => r._measurement == "energy_usage")
  |> filter(fn: (r) => r.serialNumber == "${input.serialNumber}")
  |> filter(fn: (r) => r._field == "power")
  |> aggregateWindow(every: ${window}, fn: mean, createEmpty: false)
  |> keep(columns: ["_time", "_value"])
`;

      const powerRows = await queryFlux<{ _time: string; _value: number }>(powerQuery);

      const powerPoints = powerRows
        .map((row) => ({
          time: row._time,
          value: Number(row._value) || 0,
        }))
        .filter((point) => !Number.isNaN(point.value));

      const totalPowerUsageKwh = computeTotalPowerUsageKwh(powerPoints);
      const maxPowerW = powerPoints.length ? Math.max(...powerPoints.map((point) => point.value)) : 0;
      const minPowerW = powerPoints.length ? Math.min(...powerPoints.map((point) => point.value)) : 0;
      const avgPowerW = powerPoints.length
        ? powerPoints.reduce((sum, point) => sum + point.value, 0) / powerPoints.length
        : 0;

      return {
        serialNumber: device.serialNumber,
        deviceName: device.name ?? device.serialNumber,
        startDate: start.toISOString(),
        endDate: end.toISOString(),
        powerPoints,
        totalPowerUsageKwh,
        maxPowerW,
        minPowerW,
        avgPowerW,
      };
    }),

  detail: protectedProcedure
    .input(z.object({ serialNumber: z.string().min(1) }))
    .query(async ({ ctx, input }) => {
      const device = await ctx.db.device.findFirst({
        where: {
          userId: ctx.session.user.id,
          serialNumber: input.serialNumber,
        },
        select: {
          id: true,
          name: true,
          serialNumber: true,
          isOnline: true,
          isRegistered: true,
          lastSeen: true,
          relayState: true,
          cutOffVoltage: true,
        },
      });

      if (!device) return null;

      const query = `
from(bucket: "${env.INFLUX_BUCKET}")
  |> range(start: -1h)
  |> filter(fn: (r) => r._measurement == "energy_usage")
  |> filter(fn: (r) => r.serialNumber == "${input.serialNumber}")
  |> filter(fn: (r) => r._field == "voltage" or r._field == "power" or r._field == "current" or r._field == "energy")
  |> last()
`;

      const rows = await queryFlux<{ _field: string; _value: number }>(query);

      const telemetry = rows.reduce<Record<string, number>>((acc, row) => {
        acc[row._field] = Number(row._value) || 0;
        return acc;
      }, {});

      return {
        ...device,
        isWorking: isWorkingDevice(device),
        telemetry,
      };
    }),

  relaySet: protectedProcedure
    .input(
      z.object({
        serialNumber: z.string().min(1),
        state: z.enum(["on", "off"]),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const device = await ctx.db.device.findFirst({
        where: {
          userId: ctx.session.user.id,
          serialNumber: input.serialNumber,
        },
        select: { serialNumber: true },
      });

      if (!device) {
        return { success: false };
      }

      const { data, error } = await sendRelayCommand(input.serialNumber, input.state);

      if (error) {
        console.error("[Relay] Request failed:", error);
        return { success: false };
      }

      await ctx.db.device.update({
        where: { serialNumber: input.serialNumber },
        data: { relayState: data.relayState, relayUpdatedAt: new Date() },
      });

      return { success: true };
    }),

  unregister: protectedProcedure
    .input(z.object({ serialNumber: z.string().min(1) }))
    .mutation(async ({ ctx, input }) => {
      // Verify the device belongs to the current user
      const device = await ctx.db.device.findFirst({
        where: {
          userId: ctx.session.user.id,
          serialNumber: input.serialNumber,
        },
        select: { id: true },
      });

      if (!device) {
        return { success: false, message: "Device not found" };
      }

      // Delete the device (cascades to delete OTPs)
      await ctx.db.device.delete({
        where: { id: device.id },
      });

      // Notify the MQTT broker to kick the device (clears cache + sends "stop")
      try {
        const kickUrl = `${env.MQTT_SERVER_HTTP_URL}/devices/${encodeURIComponent(input.serialNumber)}/kick`;
        const headers: Record<string, string> = {};
        if (env.MQTT_SERVER_API_KEY) {
          headers["x-broker-key"] = env.MQTT_SERVER_API_KEY;
        }
        await fetch(kickUrl, { method: "POST", headers });
      } catch (err) {
        // Non-critical: device will be rejected on next DB check anyway
        console.warn("[unregister] Could not notify MQTT broker:", (err as Error).message);
      }

      return { success: true };
    }),
});

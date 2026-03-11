"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { Activity, Zap, Plug, LayoutGrid, BatteryCharging } from "lucide-react";
import { api } from "~/trpc/client";

import { Switch } from "@extru/ui/components/switch";

import { useRealtimeTelemetry } from "~/hooks/use-realtime-telemetry";

const ranges = ["daily", "weekly", "monthly"] as const;

type Range = (typeof ranges)[number];

type ChartPoint = { time: string; value: number };

type DeviceRow = {
  id: string;
  name: string | null;
  serialNumber: string;
  isOnline: boolean;
  isWorking: boolean;
  relayState: boolean;
};

function formatShortTime(value: string, range: Range) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  if (range === "daily") {
    return date.toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      timeZone: "UTC",
    });
  }
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

function formatWeekday(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-US", {
    weekday: "short",
    timeZone: "UTC",
  });
}

function ChartTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: Array<{ value?: number } | undefined>;
  label?: string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-border bg-card/80 backdrop-blur-md px-3 py-2 text-xs shadow-2xl">
      <div className="text-muted-foreground mb-1">{label}</div>
      <div className="font-mono text-sm font-bold text-primary">
        {Number(payload[0]?.value ?? 0).toFixed(2)}
      </div>
    </div>
  );
}

export function DashboardClient() {
  const [energyRange, setEnergyRange] = useState<Range>("weekly");
  const [voltageRange, setVoltageRange] = useState<Range>("weekly");
  const [selectedSerial, setSelectedSerial] = useState<string | null>(null);

  const summaryQuery = api.devices.summary.useQuery(undefined, {
    refetchInterval: 2500, // More frequent polling for real-time updates
  });
  const devicesQuery = api.devices.list.useQuery(undefined, {
    refetchInterval: 10000,
  });
  const devicesPowerQuery = api.devices.devicesPower.useQuery(undefined, {
    refetchInterval: 10000, // Get last power reading from InfluxDB
  });
  const energyQuery = api.devices.energyChart.useQuery(
    { range: energyRange },
    { refetchInterval: 15000 },
  );
  const voltageQuery = api.devices.voltageChart.useQuery(
    { range: voltageRange },
    { refetchInterval: 15000 },
  );
  const dailyEnergyQuery = api.devices.energyChart.useQuery(
    { range: "daily" },
    { refetchInterval: 15000 },
  );
  const weeklyEnergyQuery = api.devices.energyChart.useQuery(
    { range: "weekly" },
    { refetchInterval: 15000 },
  );
  const monthlyEnergyQuery = api.devices.energyChart.useQuery(
    { range: "monthly" },
    { refetchInterval: 15000 },
  );

  const energyData: ChartPoint[] = energyQuery.data ?? [];
  const voltageData: ChartPoint[] = voltageQuery.data ?? [];
  const weeklyData: ChartPoint[] = weeklyEnergyQuery.data ?? [];
  const monthlyData: ChartPoint[] = monthlyEnergyQuery.data ?? [];

  const { latestTelemetry, latestRelayStates, latestStatus } = useRealtimeTelemetry();

  const devices: DeviceRow[] = useMemo(() => {
    const baseDevices = devicesQuery.data ?? [];
    return baseDevices.map((device) => ({
      ...device,
      relayState: latestRelayStates[device.serialNumber] ?? device.relayState,
      isOnline: latestStatus[device.serialNumber] ?? device.isOnline,
      isWorking:
        !!latestTelemetry[device.serialNumber] ||
        (latestStatus[device.serialNumber] ?? device.isWorking),
    }));
  }, [devicesQuery.data, latestRelayStates, latestTelemetry, latestStatus]);

  useEffect(() => {
    if (!selectedSerial && devices.length) {
      setSelectedSerial(devices[0].serialNumber);
    }
  }, [devices, selectedSerial]);

  useEffect(() => {
    if (!devices.some((device) => device.serialNumber === selectedSerial)) {
      setSelectedSerial(devices[0]?.serialNumber ?? null);
    }
  }, [devices, selectedSerial]);

  const relayMutation = api.devices.relaySet.useMutation({
    onSuccess: () => devicesQuery.refetch(),
  });

  const summaryData = useMemo(() => {
    // Always use the API summary as baseline - it has the correct totals from InfluxDB
    // Don't override with partial real-time data (missing devices = incomplete totals)
    return summaryQuery.data ? {
      ...summaryQuery.data,
      workingCount: devices.filter((d) => d.isWorking).length,
      totalCount: devices.length,
    } : null;
  }, [summaryQuery.data, devices]);

  const handleRelayToggle = (serialNumber: string, nextState: boolean) => {
    if (relayMutation.isPending) return;
    relayMutation.mutate({
      serialNumber,
      state: nextState ? "on" : "off",
    });
  };

  const totals = useMemo(() => {
    // Calculate total energy by summing from daily InfluxDB query (most reliable)
    // This gets the actual daily energy consumption from all devices
    let totalEnergyToday = 0;
    
    // Sum all hourly energy values from today
    if (dailyEnergyQuery.data && dailyEnergyQuery.data.length > 0) {
      totalEnergyToday = dailyEnergyQuery.data.reduce((sum, point) => sum + (point.value || 0), 0);
    }

    // Calculate power/voltage from working devices
    let totalWattage = 0;
    let totalVoltage = 0;
    let totalCurrent = 0;
    let workingDevicesWithData = 0;

    for (const device of devices) {
      if (device.isWorking) {
        const rt = latestTelemetry[device.serialNumber];
        if (rt) {
          totalWattage += rt.power;
          totalVoltage += rt.voltage;
          totalCurrent += rt.current;
          workingDevicesWithData++;
        }
      }
    }

    const workingCount = devices.filter((d) => d.isWorking).length;
    
    // For wattage and voltage: use API data (summaryData) if no real-time data
    // This ensures we always show the system's actual power usage
    if (workingDevicesWithData === 0 && summaryData) {
      totalWattage = summaryData.totalWattage;
      totalVoltage = summaryData.averageVoltage;
    }

    // Calculate average voltage (from real-time devices or API)
    let averageVoltage = workingDevicesWithData > 0 
      ? totalVoltage / workingDevicesWithData 
      : (summaryData?.averageVoltage ?? 0);

    // Current: prefer real-time, but can derive from P=V*I if needed
    let totalCurrentA = totalCurrent;
    // If no real-time current but we have power and voltage, derive it
    if (totalCurrentA === 0 && totalWattage > 0 && averageVoltage > 0) {
      // I = P / V (simple approximation for single phase at average voltage)
      // For multi-phase systems, this is an estimate
      totalCurrentA = totalWattage / averageVoltage;
    }
    
    const peakPowerW = summaryData?.peakWattage24h ?? 0;
    
    return {
      totalEnergyToday,
      totalWattage,
      peakPowerW,
      averageVoltage,
      totalCurrentA,
      workingCount,
      totalCount: summaryData?.totalCount ?? devices.length,
    };
  }, [devices, latestTelemetry, summaryData, dailyEnergyQuery.data]);

  const comparisonData = useMemo(
    () => {
      // Build a map of device power from API query (last 1 hour from InfluxDB)
      const powerMap = new Map(
        (devicesPowerQuery.data ?? []).map((item) => [item.serialNumber, item.power])
      );

      return devices.slice(0, 8).map((device) => {
        // Prefer real-time telemetry, fall back to last InfluxDB reading, then 0
        const realtimePower = latestTelemetry[device.serialNumber]?.power;
        const fallbackPower = powerMap.get(device.serialNumber) ?? 0;
        
        return {
          name: device.name ?? device.serialNumber,
          value: ((realtimePower ?? fallbackPower) / 1000),
        };
      });
    },
    [devices, latestTelemetry, devicesPowerQuery.data],
  );

  const isLoadingSummary = summaryQuery.isLoading || devicesQuery.isLoading;

  return (
    <main className="relative min-h-screen pt-5 sm:pt-16 md:pt-36 px-4 sm:px-6 md:px-8 pb-24 sm:pb-6 md:pb-8">
      <div className="relative z-10 mx-auto w-full max-w-7xl flex flex-col gap-6 md:gap-8">
        {/* Global Stats */}
        <section className="grid gap-4 sm:gap-6 sm:grid-cols-2 lg:grid-cols-4">
          <div className="glass-card group relative overflow-hidden rounded-3xl sm:rounded-[2.5rem] p-6 sm:p-8 md:p-10 transition-all hover:scale-[1.02] hover:shadow-xl">
            <div className="relative z-10">
              <p className="text-xs sm:text-[10px] font-extrabold uppercase tracking-[0.12em] text-muted-foreground/80">
                Total Energy
              </p>
              <h2 className="mt-3 text-5xl sm:text-6xl font-black tracking-tighter text-primary transition-all duration-700 ease-out">
                {totals.totalEnergyToday.toFixed(2)}
              </h2>
              <p className="mt-2 text-sm font-bold text-muted-foreground">
                kWh Today
              </p>
              <div className="mt-6 sm:mt-8 flex items-center gap-2 text-xs sm:text-[11px] font-bold text-primary transition-all duration-500 ease-out">
                <span>{totals.workingCount} / {totals.totalCount}</span>
                <span>Working / Total Devices</span>
              </div>
            </div>
            <BatteryCharging className="absolute -right-10 -bottom-10 h-48 w-48 rotate-20 text-primary/10 transition-transform group-hover:rotate-10" />
            <div className="absolute -top-16 -right-16 h-40 w-40 rounded-full bg-primary/20 blur-[60px]" />
          </div>

          <div className="glass-card rounded-3xl sm:rounded-[2.5rem] p-6 sm:p-8 md:p-10 transition-all hover:scale-[1.02] hover:shadow-xl group">
            <div className="flex items-center justify-between">
              <p className="text-xs sm:text-[10px] font-extrabold uppercase tracking-[0.12em] text-muted-foreground/80">
                Power
              </p>
              <Plug className="h-5 w-5 text-primary" />
            </div>
            <h2 className="mt-4 sm:mt-6 text-4xl sm:text-5xl font-bold tracking-tight text-foreground transition-all duration-700 ease-out">
              {totals.totalWattage >= 1000
                ? (totals.totalWattage / 1000).toFixed(2)
                : totals.totalWattage.toFixed(2)}
            </h2>
            <p className="mt-2 text-sm font-bold text-muted-foreground/80">
              {totals.totalWattage >= 1000 ? 'kW' : 'W'}
            </p>
            <p className="mt-6 sm:mt-8 text-xs sm:text-[11px] font-bold text-primary transition-all duration-500 ease-out">
              Peak: {totals.peakPowerW >= 1000
                ? `${(totals.peakPowerW / 1000).toFixed(2)}kW`
                : `${totals.peakPowerW.toFixed(2)}W`} (24h)
            </p>
          </div>

          <div className="glass-card rounded-3xl sm:rounded-[2.5rem] p-6 sm:p-8 md:p-10 transition-all hover:scale-[1.02] hover:shadow-xl group">
            <div className="flex items-center justify-between">
              <p className="text-xs sm:text-[10px] font-extrabold uppercase tracking-[0.12em] text-muted-foreground/80">
                Voltage
              </p>
              <Activity className="h-5 w-5 text-primary" />
            </div>
            <h2 className="mt-4 sm:mt-6 text-4xl sm:text-5xl font-bold tracking-tight text-foreground transition-all duration-700 ease-out">
              {totals.averageVoltage.toFixed(2)}
            </h2>
            <p className="mt-2 text-sm font-bold text-muted-foreground/80">V</p>
            <p className="mt-6 sm:mt-8 text-xs sm:text-[11px] font-bold text-primary">Average Across Devices</p>
          </div>

          <div className="glass-card rounded-3xl sm:rounded-[2.5rem] p-6 sm:p-8 md:p-10 transition-all hover:scale-[1.02] hover:shadow-xl group">
            <div className="flex items-center justify-between">
              <p className="text-xs sm:text-[10px] font-extrabold uppercase tracking-[0.12em] text-muted-foreground/80">
                Current
              </p>
              <Zap className="h-5 w-5 text-primary" />
            </div>
            <h2 className="mt-4 sm:mt-6 text-4xl sm:text-5xl font-bold tracking-tight text-foreground transition-all duration-700 ease-out">
              {totals.totalCurrentA.toFixed(2)}
            </h2>
            <p className="mt-2 text-sm font-bold text-muted-foreground/80">A</p>
            <p className="mt-6 sm:mt-8 text-xs sm:text-[11px] font-bold text-primary">Total Across Devices</p>
          </div>
        </section>

        {/* Charts & Devices */}
        <section className="grid gap-4 sm:gap-6 lg:grid-cols-2">
          {/* Energy Usage Trend */}
          <div className="glass-card rounded-3xl sm:rounded-[2.5rem] p-6 sm:p-8 md:p-10">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between mb-6 sm:mb-10 gap-3 sm:gap-0">
              <div>
                <h2 className="text-sm sm:text-sm font-black uppercase tracking-[0.05em] text-foreground">
                  Energy Usage Trend
                </h2>
                <p className="text-[11px] sm:text-[10px] font-extrabold text-muted-foreground/60 uppercase tracking-widest mt-1">
                  Usage from InfluxDB
                </p>
              </div>
              <div className="flex bg-muted p-1 rounded-2xl">
                {ranges.map((range) => (
                  <button
                    key={range}
                    type="button"
                    onClick={() => setEnergyRange(range)}
                    className={`rounded-xl px-3 sm:px-4 py-2 sm:py-1.5 text-[11px] sm:text-[10px] font-bold uppercase tracking-wider transition-all ${energyRange === range
                      ? "bg-black dark:bg-primary text-primary dark:text-black shadow-lg"
                      : "text-muted-foreground hover:text-foreground"
                      }`}
                  >
                    {range}
                  </button>
                ))}
              </div>
            </div>
            <div className="h-[200px] sm:h-[240px] w-full">
              {energyQuery.isLoading ? (
                <div className="flex h-full items-center justify-center text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Loading energy data...
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={energyData} margin={{ top: 5, right: 5, left: 0, bottom: 5 }}>
                  <defs>
                    <linearGradient id="energyFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--primary)" stopOpacity={0.25} />
                      <stop offset="100%" stopColor="var(--primary)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="var(--border)" vertical={false} strokeDasharray="4 4" opacity={0.5} />
                  <XAxis
                    dataKey="time"
                    tickFormatter={(value) => formatShortTime(value, energyRange)}
                    stroke="var(--muted-foreground)"
                    tick={{ fontSize: 10, fontWeight: 700 }}
                    axisLine={false}
                    tickLine={false}
                    dy={1}
                  />
                  <YAxis
                    stroke="var(--muted-foreground)"
                    tick={{ fontSize: 9, fontWeight: 700 }}
                    axisLine={false}
                    tickLine={false}
                    width={45}
                  />
                  <Tooltip content={<ChartTooltip />} cursor={{ stroke: 'var(--primary)', strokeWidth: 2 }} />
                  <Area
                    type="monotone"
                    dataKey="value"
                    stroke="var(--primary)"
                    strokeWidth={3}
                    fill="url(#energyFill)"
                    animationDuration={2000}
                  />
                </AreaChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          {/* Devices Usage */}
          <div className="glass-card rounded-3xl sm:rounded-[2.5rem] p-6 sm:p-8 md:p-10">
            <div className="flex items-center justify-between mb-6 sm:mb-10">
              <h2 className="text-sm font-black uppercase tracking-[0.05em] text-foreground">
                Devices
              </h2>
              <span className="text-[11px] sm:text-[10px] font-extrabold text-muted-foreground/60 uppercase tracking-widest">
                Current usage
              </span>
            </div>

            <div className="space-y-4 sm:space-y-5">
              {devices.length > 0 ? devices.slice(0, 5).map((device) => {
                const power = latestTelemetry[device.serialNumber]?.power ?? 0;
                const maxPower = 3000;
                const percentage = Math.min((power / maxPower) * 100 + 10, 100);
                return (
                  <div key={device.id} className="space-y-3 rounded-2xl border border-border/70 p-4 sm:p-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-3">
                      <Link
                        href={`/devices/${device.serialNumber}` as any}
                        className="text-xs sm:text-xs font-bold uppercase tracking-widest text-foreground transition-colors hover:text-primary"
                      >
                        {device.name ?? "Unknown"}
                      </Link>
                      <div className="flex items-center gap-3">
                        <span className={`rounded-full px-2.5 py-1 text-[11px] sm:text-[10px] ${device.isWorking ? "bg-primary/20 text-primary" : "bg-muted text-muted-foreground"}`}>
                          {device.isWorking ? "Working" : "Offline"}
                        </span>
                        <Switch
                          id={`relay-switch-${device.serialNumber}`}
                          checked={device.relayState}
                          onCheckedChange={(next) => handleRelayToggle(device.serialNumber, next)}
                          aria-label={`Relay ${device.relayState ? "on" : "off"} for ${device.name ?? device.serialNumber}`}
                          className="rounded-full border-border data-checked:bg-primary data-unchecked:bg-muted **:data-[slot=switch-thumb]:rounded-full"
                        />
                        <span className="text-primary font-mono text-sm sm:text-xs transition-all duration-700 ease-out">{(power / 1000).toFixed(2)}kW</span>
                      </div>
                    </div>
                    <div className="h-3 w-full overflow-hidden rounded-full bg-muted shadow-inner">
                      <div
                        className="h-full rounded-full bg-primary shadow-[0_0_10px_rgba(163,230,53,0.4)] transition-all duration-1000 ease-out"
                        style={{ width: `${percentage}%` }}
                      />
                    </div>
                  </div>
                );
              }) : (
                <div className="flex h-56 flex-col items-center justify-center rounded-3xl border-2 border-dashed border-border text-muted-foreground">
                  <LayoutGrid className="h-8 w-8 mb-4 opacity-20" />
                  <p className="text-xs font-bold uppercase tracking-widest">No active devices</p>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Device Comparison & Energy Breakdown */}
        <section className="grid gap-4 sm:gap-6 lg:grid-cols-2">
          <div className="glass-card rounded-3xl sm:rounded-[2.5rem] p-6 sm:p-8 md:p-10">
            <h2 className="text-sm font-black uppercase tracking-[0.05em] text-foreground mb-1">
              Device Comparison
            </h2>
            <p className="text-[11px] sm:text-[10px] font-extrabold text-muted-foreground/60 uppercase tracking-widest mb-6 sm:mb-10">
              Realtime power by device (kW)
            </p>
            <div className="h-[200px] sm:h-[240px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={comparisonData} margin={{ top: 10, right: 5, left: 0, bottom: 5 }}>
                  <XAxis dataKey="name" stroke="var(--muted-foreground)" tick={{ fontSize: 10, fontWeight: 700 }} axisLine={false} tickLine={false} />
                  <YAxis width={45} stroke="var(--muted-foreground)" tick={{ fontSize: 9, fontWeight: 700 }} axisLine={false} tickLine={false} domain={[0, 'auto']} />
                  <Tooltip content={<ChartTooltip />} cursor={{ fill: 'var(--muted)', opacity: 0.3 }} />
                  <Bar dataKey="value" radius={[12, 12, 12, 12]} barSize={45}>
                    {comparisonData.map((_entry, index) => (
                      <Cell key={`cell-${index}`} fill={index === 0 ? "var(--primary)" : "var(--primary)"} fillOpacity={index === 0 ? 1 : 0.55} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="glass-card rounded-3xl sm:rounded-[2.5rem] p-6 sm:p-8 md:p-10">
            <h2 className="text-sm font-black uppercase tracking-[0.05em] text-foreground mb-1">
              Voltage Variation
            </h2>
            <p className="text-[11px] sm:text-[10px] font-extrabold text-muted-foreground/60 uppercase tracking-widest mb-6 sm:mb-10">
              Averaged voltage across selected range
            </p>
            <div className="mb-4 sm:mb-6 flex justify-end">
              <div className="flex bg-muted p-1 rounded-2xl">
                {ranges.map((range) => (
                  <button
                    key={range}
                    type="button"
                    onClick={() => setVoltageRange(range)}
                    className={`rounded-xl px-3 sm:px-4 py-2 sm:py-1.5 text-[11px] sm:text-[10px] font-bold uppercase tracking-wider transition-all ${voltageRange === range
                      ? "bg-black dark:bg-primary text-primary dark:text-black shadow-lg"
                      : "text-muted-foreground hover:text-foreground"
                      }`}
                  >
                    {range}
                  </button>
                ))}
              </div>
            </div>
            <div className="h-[200px] sm:h-[240px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={voltageData} margin={{ top: 5, right: 5, left: 0, bottom: 5 }}>
                  <CartesianGrid stroke="var(--border)" vertical={false} strokeDasharray="4 4" opacity={0.5} />
                  <XAxis
                    dataKey="time"
                    tickFormatter={(value) => formatShortTime(value, voltageRange)}
                    stroke="var(--muted-foreground)"
                    tick={{ fontSize: 10, fontWeight: 700 }}
                    axisLine={false}
                    tickLine={false}
                    dy={1}
                  />
                  <YAxis stroke="var(--muted-foreground)" tick={{ fontSize: 9, fontWeight: 700 }} axisLine={false} tickLine={false} width={45} />
                  <Tooltip content={<ChartTooltip />} />
                  <Line type="monotone" dataKey="value" stroke="var(--primary)" strokeWidth={3} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
            <div className="flex flex-wrap justify-center gap-6 mt-8">
              <div className="flex items-center gap-2.5 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                <div className="w-2.5 h-2.5 rounded-full bg-primary shadow-[0_0_8px_rgba(163,230,53,0.5)]" />
                Voltage (V)
              </div>
            </div>
          </div>
        </section>

        {/* Weekly & Monthly */}
        <section className="grid gap-4 sm:gap-6 lg:grid-cols-2">
          <div className="glass-card rounded-3xl sm:rounded-[2.5rem] p-6 sm:p-8 md:p-10">
            <h2 className="text-sm font-black uppercase tracking-[0.05em] text-foreground mb-1">
              Weekly Usage
            </h2>
            <p className="text-[11px] sm:text-[10px] font-extrabold text-muted-foreground/60 uppercase tracking-widest mb-6 sm:mb-10">
              Daily total energy for last 7 days
            </p>
            <div className="h-[200px] sm:h-[240px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weeklyData} margin={{ top: 10, right: 5, left: 0, bottom: 5 }}>
                  <XAxis
                    dataKey="time"
                    tickFormatter={(val) => formatWeekday(val)}
                    stroke="var(--muted-foreground)"
                    tick={{ fontSize: 10, fontWeight: 700 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis width={45} stroke="var(--muted-foreground)" tick={{ fontSize: 9, fontWeight: 700 }} axisLine={false} tickLine={false} />
                  <Tooltip content={<ChartTooltip />} cursor={{ fill: 'var(--primary)', opacity: 0.05 }} />
                  <Bar dataKey="value" fill="var(--primary)" radius={[4, 4, 4, 4]} barSize={20} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="flex justify-center gap-6 mt-8">
              <div className="flex items-center gap-2.5 text-[10px] font-extrabold text-muted-foreground/80 uppercase tracking-widest">
                <div className="w-2.5 h-2.5 rounded-full bg-primary shadow-[0_0_8px_rgba(163,230,53,0.5)]" />
                Usage
              </div>
            </div>
          </div>

          <div className="glass-card rounded-3xl sm:rounded-[2.5rem] p-6 sm:p-8 md:p-10">
            <h2 className="text-sm font-black uppercase tracking-[0.05em] text-foreground mb-1">
              Monthly Trend
            </h2>
            <p className="text-[11px] sm:text-[10px] font-extrabold text-muted-foreground/60 uppercase tracking-widest mb-6 sm:mb-10">
              Daily total energy for last 30 days
            </p>
            <div className="h-[200px] sm:h-[240px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={monthlyData} margin={{ top: 5, right: 5, left: 0, bottom: 5 }}>
                  <CartesianGrid stroke="var(--border)" vertical strokeDasharray="4 4" opacity={0.5} />
                  <XAxis dataKey="time" hide />
                  <YAxis stroke="var(--muted-foreground)" tick={{ fontSize: 9, fontWeight: 700 }} axisLine={false} tickLine={false} width={45} />
                  <Tooltip content={<ChartTooltip />} />
                  <Line type="monotone" dataKey="value" stroke="var(--primary)" strokeWidth={4} dot={{ fill: 'var(--primary)', strokeWidth: 0, r: 5 }} activeDot={{ r: 8, strokeWidth: 0, fill: 'var(--primary)' }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </section>

        {(isLoadingSummary || relayMutation.isPending) && (
          <div className="text-center text-xs font-bold uppercase tracking-widest text-muted-foreground">
            {relayMutation.isPending ? "Applying relay update..." : "Loading dashboard data..."}
          </div>
        )}
      </div>
    </main>
  );
}



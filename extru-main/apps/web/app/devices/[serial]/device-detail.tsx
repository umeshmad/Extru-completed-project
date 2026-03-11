"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { pdf } from "@react-pdf/renderer";

import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { ArrowLeft, Trash2, Loader2, Zap, Activity, LayoutGrid, Plug, Mail, FileText, BatteryCharging } from "lucide-react";
import Image from "next/image";

import { api } from "~/trpc/client";
import { Switch } from "@extru/ui/components/switch";
import { useRealtimeTelemetry } from "~/hooks/use-realtime-telemetry";
import { DeviceReportPdf, type DeviceReportData } from "./report-pdf";
import ModuleIcon from "@extru/ui/images/module.png";

const ranges = ["daily", "weekly", "monthly"] as const;
type Range = (typeof ranges)[number];
type ChartPoint = { time: string; value: number };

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

function formatDateTime(value: string | Date) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "--";
  return date.toLocaleString("en-US", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
    timeZone: "UTC",
  });
}

function formatDateInput(value: Date) {
  return value.toISOString().slice(0, 10);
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

export function DeviceDetailClient({ serialNumber }: { serialNumber: string }) {
  const [energyRange, setEnergyRange] = useState<Range>("weekly");
  const [voltageRange, setVoltageRange] = useState<Range>("weekly");
  const [showUnregisterConfirm, setShowUnregisterConfirm] = useState(false);
  const [exportFromDate, setExportFromDate] = useState("");
  const [exportToDate, setExportToDate] = useState("");
  const [isExportingEmail, setIsExportingEmail] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [exportMessage, setExportMessage] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const router = useRouter();

  useEffect(() => {
    const now = new Date();
    const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    setExportFromDate(formatDateInput(weekAgo));
    setExportToDate(formatDateInput(now));
  }, []);

  const detailQuery = api.devices.detail.useQuery(
    { serialNumber },
    {
      refetchOnWindowFocus: true, // Refresh when tab becomes active
      refetchOnReconnect: true, // Refresh when network reconnects  
      refetchInterval: 5000, // Moderate polling - WebSocket is primary source
      staleTime: 1000,
    }
  );
  const energyQuery = api.devices.deviceEnergyChart.useQuery({
    serialNumber,
    range: energyRange,
  });
  const voltageQuery = api.devices.deviceVoltageChart.useQuery({
    serialNumber,
    range: voltageRange,
  });

  const relayMutation = api.devices.relaySet.useMutation({
    onSuccess: () => detailQuery.refetch(),
  });

  const unregisterMutation = api.devices.unregister.useMutation({
    onSuccess: () => {
      router.push("/" as any);
    },
  });

  const { latestTelemetry, latestRelayStates } = useRealtimeTelemetry();
  
  // Track local relay state for instant UI feedback
  const [optimisticRelay, setOptimisticRelay] = useState<boolean | null>(null);
  
  const liveData = latestTelemetry[serialNumber];
  const detail = detailQuery.data;
  const energyData: ChartPoint[] = energyQuery.data ?? [];
  const voltageData: ChartPoint[] = voltageQuery.data ?? [];

  // Use optimistic state first, then WebSocket, then API
  const relayOn = optimisticRelay ?? latestRelayStates[serialNumber] ?? detail?.relayState ?? false;
  
  // Clear optimistic state only once the API data confirms the change
  // (WebSocket arrives fast but detail?.relayState lags behind from polling)
  useEffect(() => {
    if (optimisticRelay !== null && detail?.relayState === optimisticRelay) {
      setOptimisticRelay(null);
    }
  }, [detail?.relayState, optimisticRelay]);

  // When relay is off, zero out power/current immediately
  const energy = liveData?.energy ?? detail?.telemetry?.energy ?? 0;
  const power = relayOn ? (liveData?.power ?? detail?.telemetry?.power ?? 0) : 0;
  const voltage = liveData?.voltage ?? detail?.telemetry?.voltage ?? 0;
  const current = relayOn ? (liveData?.current ?? detail?.telemetry?.current ?? 0) : 0;

  const statusText = detail?.isWorking ? "Working" : detail ? "Offline" : "Unknown";

  // Auto-refresh when user returns to tab (handles browser throttling)
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (!document.hidden) {
        detailQuery.refetch();
      }
    };
    
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [detailQuery]);

  const toggleRelay = (nextState: boolean) => {
    setOptimisticRelay(nextState);
    relayMutation.mutate({
      serialNumber,
      state: nextState ? "on" : "off",
    });
  };

  const buildExportRange = () => {
    if (!exportFromDate || !exportToDate) return null;
    const start = new Date(`${exportFromDate}T00:00:00.000Z`);
    const end = new Date(`${exportToDate}T23:59:59.999Z`);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start > end) {
      return null;
    }
    return { startDate: start.toISOString(), endDate: end.toISOString() };
  };

  const loadReportData = async (): Promise<DeviceReportData> => {
    const range = buildExportRange();
    if (!range) {
      throw new Error("Please select a valid date range");
    }

    const response = await fetch("/api/devices/export/report", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        serialNumber,
        startDate: range.startDate,
        endDate: range.endDate,
      }),
    });

    if (!response.ok) {
      throw new Error("Failed to load report data");
    }

    const payload = (await response.json()) as { success: boolean; report: DeviceReportData };
    return payload.report;
  };

  const exportByEmail = async () => {
    try {
      setExportError(null);
      setExportMessage(null);
      setIsExportingEmail(true);

      const range = buildExportRange();
      if (!range) {
        throw new Error("Please select a valid date range");
      }

      const response = await fetch("/api/devices/export/email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          serialNumber,
          startDate: range.startDate,
          endDate: range.endDate,
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to send report email");
      }

      setExportMessage("Report email sent to your current account email.");
    } catch (error) {
      setExportError(error instanceof Error ? error.message : "Email export failed");
    } finally {
      setIsExportingEmail(false);
    }
  };

  const exportAsPdf = async () => {
    try {
      setExportError(null);
      setExportMessage(null);
      setIsExportingPdf(true);

      const report = await loadReportData();
      const blob = await pdf(<DeviceReportPdf report={report} />).toBlob();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `power-report-${serialNumber}-${exportFromDate}-to-${exportToDate}.pdf`;
      anchor.click();
      URL.revokeObjectURL(url);

      setExportMessage("PDF report generated and downloaded.");
    } catch (error) {
      setExportError(error instanceof Error ? error.message : "PDF export failed");
    } finally {
      setIsExportingPdf(false);
    }
  };

  return (
    <div className="relative flex flex-col px-4 sm:px-6 md:px-8 pt-6 sm:pt-24 md:pt-28 pb-24 sm:pb-6 md:pb-8">
      <div className="relative z-10 mx-auto w-full max-w-7xl flex flex-col gap-4 sm:gap-6 md:gap-8">

        <header className="glass-card flex flex-col gap-4 sm:gap-6 md:gap-8 rounded-2xl sm:rounded-[2.5rem] md:rounded-[2.75rem] p-4 sm:p-6 md:p-10 lg:p-12">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 md:gap-8">
            <div className="flex items-center gap-5">
              <div className="relative h-16 w-16 flex items-center justify-center">
                <div className="absolute inset-0 rounded-2xl blur-lg" style={{ boxShadow: "0 0 30px rgba(163, 230, 53, 0.25)" }} />
                <Image src={ModuleIcon} alt="Device module" className="relative h-16 w-16" />
              </div>
              <div className="min-w-0">
                <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-muted-foreground/80">
                  Active Device
                </p>
                {detailQuery.isLoading ? (
                  <div className="h-10 bg-muted/50 rounded-lg animate-pulse mt-2 mb-2 w-48"></div>
                ) : (
                  <h1 className="text-3xl font-black tracking-tight text-foreground truncate whitespace-nowrap max-w-full">
                    {detail?.name ?? serialNumber}
                  </h1>
                )}
                <p className="text-xs font-mono font-bold text-muted-foreground/60 truncate">
                  {serialNumber}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 bg-muted/50 p-2 rounded-2xl border border-border">
              <span className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-muted-foreground/80 pl-3">
                Relay Power
              </span>
              <Switch
                id={`relay-switch-${serialNumber}`}
                checked={relayOn}
                onCheckedChange={toggleRelay}
                disabled={relayMutation.isPending}
                className="rounded-full data-checked:bg-primary data-unchecked:bg-muted **:data-[slot=switch-thumb]:rounded-full"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            {detailQuery.isLoading ? (
              <>
                <div className="h-8 w-24 bg-muted/50 rounded-full animate-pulse"></div>
                <div className="h-8 w-40 bg-muted/50 rounded-full animate-pulse"></div>
              </>
            ) : (
              <>
                <div className={`flex items-center gap-2 rounded-full border px-4 py-1.5 text-[10px] font-bold uppercase tracking-widest ${detail?.isWorking
                  ? "border-primary/40 bg-primary/10 text-primary"
                  : "border-border bg-muted text-muted-foreground"
                  }`}>
                  <div className={`h-1.5 w-1.5 rounded-full ${detail?.isWorking ? "bg-primary animate-pulse" : "bg-muted-foreground"}`} />
                  {statusText}
                </div>
                <div className="flex items-center gap-2 rounded-full border border-border bg-muted px-4 py-1.5 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                  Last Seen: {detail?.lastSeen ? formatDateTime(detail.lastSeen) : "--"}
                </div>
              </>
            )}
          </div>
        </header>

        {/* Real-time Stats */}
        <div className="grid gap-4 sm:gap-6 md:gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {detailQuery.isLoading ? (
            <>
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="glass-card rounded-2xl sm:rounded-3xl p-4 sm:p-6 md:p-8">
                  <div className="flex items-center justify-between mb-4">
                    <div className="h-3 w-16 bg-muted/50 rounded animate-pulse"></div>
                    <div className="h-4 w-4 bg-muted/50 rounded animate-pulse"></div>
                  </div>
                  <div className="h-8 w-24 bg-muted/50 rounded animate-pulse"></div>
                </div>
              ))}
            </>
          ) : (
            <>
              {[
                { label: 'Energy', value: energy, toFixed: 2, unit: 'Wh', icon: BatteryCharging },
                { label: 'Power', value: power, toFixed: 2, unit: 'W', icon: Plug },
                { label: 'Voltage', value: voltage, toFixed: 2, unit: 'V', icon: Activity },
                { label: 'Current', value: current, toFixed: 2, unit: 'A', icon: Zap },
              ].map((stat) => (
                <div key={stat.label} className="glass-card rounded-2xl sm:rounded-3xl md:rounded-[2.25rem] p-4 sm:p-6 md:p-8 transition-all hover:scale-[1.02]">
                  <div className="flex items-center justify-between mb-4">
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-muted-foreground/80">
                      {stat.label}
                    </p>
                    <stat.icon className="h-4 w-4 text-primary" />
                  </div>
                  <div className="flex items-baseline gap-2">
                    <p className="text-3xl font-black text-foreground tabular-nums">
                      {stat.value.toFixed(stat.toFixed)}
                    </p>
                    <span className="text-xs font-bold text-muted-foreground">{stat.unit}</span>
                  </div>
                </div>
              ))}
            </>
          )}
        </div>

        {/* Charts */}
        <section className="grid gap-4 sm:gap-6 md:gap-8 lg:grid-cols-2">
          <div className="glass-card rounded-2xl sm:rounded-[2.5rem] md:rounded-[2.75rem] p-4 sm:p-6 md:p-10 lg:p-12">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between mb-6 sm:mb-10 gap-3 sm:gap-0">
              <div>
                <h2 className="text-sm font-black uppercase tracking-[0.05em] text-foreground">
                  Consumption History
                </h2>
                <p className="text-[10px] font-extrabold text-muted-foreground/60 uppercase tracking-[0.1em] mt-1">
                  kWh usage over time
                </p>
              </div>
              <div className="flex bg-muted p-1 rounded-2xl">
                {ranges.map((range) => (
                  <button
                    key={range}
                    type="button"
                    onClick={() => setEnergyRange(range)}
                    className={`rounded-xl px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider transition-all ${energyRange === range
                      ? "bg-black dark:bg-primary text-primary dark:text-black shadow-lg"
                      : "text-muted-foreground hover:text-foreground"
                      }`}
                  >
                    {range}
                  </button>
                ))}
              </div>
            </div>
            <div className="h-48 sm:h-60 md:h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={energyData}>
                  <defs>
                    <linearGradient id="energyFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--primary)" stopOpacity={0.4} />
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
                    tick={{ fontSize: 10, fontWeight: 700 }}
                    axisLine={false}
                    tickLine={false}
                    dx={-10}
                  />
                  <Tooltip content={<ChartTooltip />} cursor={{ stroke: 'var(--primary)', strokeWidth: 2 }} />
                  <Area
                    type="monotone"
                    dataKey="value"
                    stroke="var(--primary)"
                    strokeWidth={3}
                    fill="url(#energyFill)"
                    animationDuration={1500}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="glass-card rounded-2xl sm:rounded-[2.5rem] md:rounded-[2.75rem] p-4 sm:p-6 md:p-10 lg:p-12">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between mb-6 sm:mb-10 gap-3 sm:gap-0">
              <div>
                <h2 className="text-sm font-bold uppercase tracking-widest text-foreground">
                  Voltage Stability
                </h2>
                <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mt-1">
                  Fluctuation analysis
                </p>
              </div>
              <div className="flex bg-muted p-1 rounded-2xl">
                {ranges.map((range) => (
                  <button
                    key={range}
                    type="button"
                    onClick={() => setVoltageRange(range)}
                    className={`rounded-xl px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider transition-all ${voltageRange === range
                      ? "bg-black dark:bg-primary text-primary dark:text-black shadow-lg"
                      : "text-muted-foreground hover:text-foreground"
                      }`}
                  >
                    {range}
                  </button>
                ))}
              </div>
            </div>
            <div className="h-48 sm:h-60 md:h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={voltageData}>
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
                  <YAxis
                    stroke="var(--muted-foreground)"
                    tick={{ fontSize: 10, fontWeight: 700 }}
                    axisLine={false}
                    tickLine={false}
                    dx={-10}
                    domain={['auto', 'auto']}
                  />
                  <Tooltip content={<ChartTooltip />} cursor={{ stroke: 'var(--primary)', strokeWidth: 2 }} />
                  <Line
                    type="monotone"
                    dataKey="value"
                    stroke="var(--primary)"
                    strokeWidth={3}
                    dot={false}
                    activeDot={{ r: 6, fill: 'var(--primary)', strokeWidth: 0 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </section>

        {/* Export and Actions */}
        <section className="grid gap-4 sm:gap-6 md:gap-8 lg:grid-cols-2">
          <div className="glass-card rounded-2xl sm:rounded-[2.5rem] md:rounded-[2.75rem] p-4 sm:p-6 md:p-10 lg:p-12">
            <h2 className="text-sm font-bold uppercase tracking-widest text-foreground flex items-center gap-2">
              <FileText className="h-4 w-4 text-primary" />
              Intelligence Report
            </h2>
            <p className="mt-1 text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-8">
              Generate detailed usage insights
            </p>

            <div className="grid gap-4 sm:grid-cols-2 mb-8">
              <div>
                <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-1.5 block" htmlFor="export-from">
                  Start Date
                </label>
                <input
                  id="export-from"
                  type="date"
                  value={exportFromDate}
                  onChange={(event) => setExportFromDate(event.target.value)}
                  className="w-full rounded-xl border border-border bg-muted/50 px-4 py-2 text-sm text-foreground outline-none focus:border-primary/50 transition-colors"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-1.5 block" htmlFor="export-to">
                  End Date
                </label>
                <input
                  id="export-to"
                  type="date"
                  value={exportToDate}
                  onChange={(event) => setExportToDate(event.target.value)}
                  className="w-full rounded-xl border border-border bg-muted/50 px-4 py-2 text-sm text-foreground outline-none focus:border-primary/50 transition-colors"
                />
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-4">
              <button
                type="button"
                onClick={exportByEmail}
                disabled={isExportingEmail || isExportingPdf}
                className="flex items-center justify-center gap-2 rounded-2xl bg-muted border border-border px-6 py-3 text-xs font-bold uppercase tracking-widest text-foreground transition-all hover:bg-secondary disabled:opacity-50"
              >
                {isExportingEmail ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />}
                {isExportingEmail ? "Sending..." : "Email Report"}
              </button>
              <button
                type="button"
                onClick={exportAsPdf}
                disabled={isExportingEmail || isExportingPdf}
                className="flex items-center justify-center gap-2 rounded-2xl bg-black dark:bg-primary text-primary dark:text-black px-6 py-3 text-xs font-bold uppercase tracking-widest transition-all hover:opacity-90 disabled:opacity-50 shadow-lg"
              >
                {isExportingPdf ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />}
                {isExportingPdf ? "Generating..." : "Download PDF"}
              </button>
            </div>

            {exportMessage && (
              <p className="mt-4 text-xs font-bold text-primary animate-in fade-in slide-in-from-top-2">{exportMessage}</p>
            )}
            {exportError && (
              <p className="mt-4 text-xs font-bold text-destructive animate-in fade-in slide-in-from-top-2">{exportError}</p>
            )}
          </div>

          {/* Danger Zone */}
          <div className="glass-card rounded-2xl sm:rounded-[2.5rem] md:rounded-[2.75rem] p-4 sm:p-6 md:p-10 lg:p-12 border-destructive/20 bg-destructive/5">
            <h2 className="text-sm font-bold uppercase tracking-widest text-destructive flex items-center gap-2">
              <Trash2 className="h-4 w-4" />
              Danger Zone
            </h2>
            <p className="mt-1 text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-8">
              Permanent device removal
            </p>

            <p className="text-xs text-muted-foreground mb-8 leading-relaxed">
              Unregistering this device will immediately stop data collection and delete all historical telemetry records from our secure servers. This action is irreversible.
            </p>

            {!showUnregisterConfirm ? (
              <button
                type="button"
                onClick={() => setShowUnregisterConfirm(true)}
                className="inline-flex items-center gap-2 rounded-2xl border border-destructive/30 bg-destructive/10 px-6 py-3 text-xs font-bold uppercase tracking-widest text-destructive transition-all hover:bg-destructive shadow-sm hover:text-white"
              >
                <Trash2 className="h-4 w-4" />
                Unregister Device
              </button>
            ) : (
              <div className="flex flex-col gap-4">
                <p className="text-xs font-bold text-destructive">Confirm immediate deletion?</p>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => unregisterMutation.mutate({ serialNumber })}
                    disabled={unregisterMutation.isPending}
                    className="inline-flex items-center gap-2 rounded-2xl bg-destructive px-6 py-3 text-xs font-bold uppercase tracking-widest text-white transition-all hover:opacity-90 disabled:opacity-50 shadow-lg"
                  >
                    {unregisterMutation.isPending ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Trash2 className="h-4 w-4" />
                    )}
                    Confirm Deletion
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowUnregisterConfirm(false)}
                    className="rounded-2xl border border-border bg-muted px-6 py-3 text-xs font-bold uppercase tracking-widest text-muted-foreground transition-all hover:bg-secondary"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
            {unregisterMutation.isError && (
              <p className="mt-4 text-xs font-bold text-destructive">
                Critical: Failed to unregister device. System busy.
              </p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

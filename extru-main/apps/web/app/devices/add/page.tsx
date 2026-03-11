"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Send, Cpu, CheckCircle2 } from "lucide-react";
import Link from "next/link";

// Prevent static generation for this client-side only page
export const dynamic = 'force-dynamic';

export default function AddDevicePage() {
  const [serialNumber, setSerialNumber] = useState("");
  const [deviceName, setDeviceName] = useState("");
  const [category, setCategory] = useState("APPLIANCES");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");
  const [authenticated, setAuthenticated] = useState(false);
  const router = useRouter();

  const categories = ["HEATING", "COOLING", "LIGHTING", "APPLIANCES"];

  // Poll for device authentication
  useEffect(() => {
    if (!success || authenticated) return;

    const pollInterval = setInterval(async () => {
      try {
        const res = await fetch(`/api/devices/${serialNumber}`);
        if (res.ok) {
          const data = await res.json();
          // Check if device is authenticated (adjust field name based on your API response)
          if (data.authenticated || data.isAuthenticated || data.status === "authenticated") {
            setAuthenticated(true);
            // Redirect to device dashboard after 2 seconds
            setTimeout(() => {
              router.push(`/devices/${serialNumber}`);
            }, 2000);
          }
        }
      } catch (err) {
        console.log("Polling device status...");
      }
    }, 3000); // Poll every 3 seconds

    return () => clearInterval(pollInterval);
  }, [success, authenticated, serialNumber, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const res = await fetch("/api/devices/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ serialNumber, deviceName, category }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Failed to register device");
      }

      setSuccess(true);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "An unknown error occurred",
      );
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="relative flex min-h-[calc(100vh-6rem)] flex-col items-center justify-center px-6">
        <div className="relative z-10 flex w-full max-w-md flex-col items-center gap-8 text-center">
          <div className={`flex h-16 w-16 items-center justify-center rounded-3xl shadow-2xl ${
            authenticated 
              ? "bg-[oklch(0.65_0.22_120)] shadow-[oklch(0.65_0.22_120/0.3)]" 
              : "bg-[oklch(0.65_0.22_120)] shadow-[oklch(0.65_0.22_120/0.3)]"
          }`}>
            {authenticated ? (
              <CheckCircle2 className="h-8 w-8 text-white" />
            ) : (
              <Loader2 className="h-8 w-8 text-white animate-spin" />
            )}
          </div>

          <div>
            <h1 className="mb-2 text-2xl font-black tracking-tighter text-foreground uppercase">
              {authenticated ? (
                <>
                  Device <span className="text-[oklch(0.65_0.22_120)]">AUTHENTICATED</span>
                </>
              ) : (
                <>
                  OTP <span className="text-[oklch(0.65_0.22_120)]">TRANSMITTED</span>
                </>
              )}
            </h1>
            <p className="text-muted-foreground text-sm leading-relaxed">
              {authenticated ? (
                <>
                  ✓ Device handshake complete! Redirecting to dashboard...
                </>
              ) : (
                <>
                  We've sent a 6-digit verification code to your email.
                  <br />
                  Please enter this code on your <strong>{deviceName}</strong> interface to complete the handshake.
                </>
              )}
            </p>
          </div>

          <div className="w-full glass-card rounded-3xl p-6 border border-border">
            <div className="flex items-center gap-4 mb-4">
              <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center">
                <Cpu className="h-5 w-5 text-primary" />
              </div>
              <div className="text-left">
                <p className="text-[10px] uppercase tracking-[0.1em] text-muted-foreground/80 font-extrabold">
                  {authenticated ? "Authentication Complete" : "Waiting for Handshake"}
                </p>
                <p className="text-foreground font-mono text-sm">{serialNumber}</p>
              </div>
            </div>
            <div className="h-1.5 w-full bg-muted rounded-full overflow-hidden">
              <div className={`h-full bg-[oklch(0.65_0.22_120)] ${
                authenticated 
                  ? "w-full transition-all duration-500" 
                  : "w-1/3 animate-shimmer"
              }`} />
            </div>
          </div>

          {!authenticated && (
            <Link
              href={"/" as any}
              className="text-[oklch(0.65_0.22_120)] font-bold text-xs uppercase tracking-[0.2em] hover:opacity-80 transition-opacity"
            >
              ← Return to Dashboard
            </Link>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="relative flex min-h-[calc(100vh-6rem)] flex-col items-center justify-center">
      <div className="relative z-10 flex w-full max-w-lg flex-col items-center gap-12 px-6">
        <div className="flex flex-col items-center gap-4 text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-3xl bg-[oklch(0.65_0.22_120)] shadow-2xl shadow-[oklch(0.65_0.22_120/0.2)]">
            <Cpu className="h-8 w-8 text-white" />
          </div>
          <div>
            <h1 className="text-3xl font-black tracking-tighter text-foreground uppercase italic ring-offset-background">
              Provision <span className="text-primary">Device</span>
            </h1>
            <p className="text-muted-foreground/80 font-extrabold text-[10px] tracking-[0.15em] uppercase mt-1">
              Initialize Secure Hardware Handshake
            </p>
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="w-full glass-card rounded-2xl sm:rounded-[2.5rem] p-6 sm:p-8 md:p-10 shadow-3xl border border-border"
        >
          <div className="space-y-8">
            <div className="space-y-3">
              <label
                htmlFor="serialNumber"
                className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-muted-foreground/80 ml-1"
              >
                Serial Identifier
              </label>
              <input
                id="serialNumber"
                required
                type="text"
                placeholder="e.g. ESP32_SN_8821"
                value={serialNumber}
                onChange={(e) => setSerialNumber(e.target.value)}
                className="w-full rounded-2xl border border-border bg-muted/30 px-4 py-3 text-foreground placeholder:text-muted-foreground/50 focus:border-[oklch(0.65_0.22_120)] focus:outline-hidden focus:ring-4 focus:ring-[oklch(0.65_0.22_120/0.1)] transition-all font-mono text-sm"
              />
            </div>

            <div className="space-y-3">
              <label
                htmlFor="deviceName"
                className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-muted-foreground/80 ml-1"
              >
                Display Nickname
              </label>
              <input
                id="deviceName"
                required
                type="text"
                placeholder="Living Room Lamp"
                value={deviceName}
                onChange={(e) => setDeviceName(e.target.value)}
                className="w-full rounded-2xl border border-border bg-muted/30 px-4 py-3 text-foreground placeholder:text-muted-foreground/50 focus:border-[oklch(0.65_0.22_120)] focus:outline-hidden focus:ring-4 focus:ring-[oklch(0.65_0.22_120/0.1)] transition-all font-medium text-sm"
              />
            </div>

            {error && (
              <div className="rounded-2xl bg-destructive/10 border border-destructive/20 p-4 text-destructive text-xs font-bold text-center">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="group relative flex w-full items-center justify-center gap-3 overflow-hidden rounded-2xl bg-[oklch(0.65_0.22_120)] px-8 py-4 text-xs font-black uppercase tracking-widest text-white transition-all shadow-xl shadow-[oklch(0.65_0.22_120/0.2)] hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50"
            >
              {loading ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <>
                  Generate OTP
                  <Send className="h-4 w-4 transition-transform group-hover:translate-x-1 group-hover:-translate-y-1" />
                </>
              )}
            </button>
          </div>
        </form>

        <p className="text-[10px] text-center text-muted-foreground leading-relaxed max-w-xs uppercase tracking-widest font-medium">
          After submission, check your verified email for the 6-digit decryption key.
        </p>
      </div>
    </div>
  );
}

"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";

export type TelemetryData = {
    voltage: number;
    current: number;
    power: number;
    energy: number;
    timestamp: string;
};

export type RealtimeMessage =
    | { type: "telemetry"; serialNumber: string; data: TelemetryData }
    | { type: "relay"; serialNumber: string; state: boolean; timestamp: string }
    | { type: "status"; serialNumber: string; isOnline: boolean; timestamp: string };

// ---------- Singleton store (one WebSocket for the whole app) ----------
type StoreState = {
    telemetry: Record<string, TelemetryData>;
    relayStates: Record<string, boolean>;
    status: Record<string, boolean>;
    wsStatus: "connecting" | "open" | "closed";
};

let state: StoreState = {
    telemetry: {},
    relayStates: {},
    status: {},
    wsStatus: "connecting",
};

const listeners = new Set<() => void>();
let ws: WebSocket | null = null;
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
let refCount = 0;

function emit() {
    for (const l of listeners) l();
}

function getSnapshot(): StoreState {
    return state;
}

const SERVER_SNAPSHOT: StoreState = { telemetry: {}, relayStates: {}, status: {}, wsStatus: "closed" };

function getServerSnapshot(): StoreState {
    return SERVER_SNAPSHOT;
}

function subscribe(listener: () => void) {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
}

function connect() {
    if (typeof window === "undefined") return;
    if (ws) { ws.close(); ws = null; }
    if (reconnectTimer) { clearTimeout(reconnectTimer); reconnectTimer = null; }

    let wsHost = window.location.hostname.replace(/\.nip\.io$/, "");
    const socket = new WebSocket(`ws://${wsHost}:3002/ws`);
    ws = socket;

    socket.onopen = () => {
        console.log("[WS] Connected to telemetry broker");
        state = { ...state, wsStatus: "open" };
        emit();
    };

    socket.onmessage = (event) => {
        try {
            const msg = JSON.parse(event.data) as RealtimeMessage;
            if (msg.type === "telemetry") {
                state = {
                    ...state,
                    telemetry: { ...state.telemetry, [msg.serialNumber]: msg.data },
                };
            } else if (msg.type === "relay") {
                state = {
                    ...state,
                    relayStates: { ...state.relayStates, [msg.serialNumber]: msg.state },
                };
            } else if (msg.type === "status") {
                const newTelemetry = { ...state.telemetry };
                if (!msg.isOnline) delete newTelemetry[msg.serialNumber];
                state = {
                    ...state,
                    status: { ...state.status, [msg.serialNumber]: msg.isOnline },
                    telemetry: newTelemetry,
                };
            }
            emit();
        } catch (e) {
            console.error("[WS] Parse error:", e);
        }
    };

    socket.onclose = () => {
        console.log("[WS] Disconnected. Retrying in 3s...");
        state = { ...state, wsStatus: "closed" };
        emit();
        if (refCount > 0) {
            reconnectTimer = setTimeout(connect, 3000);
        }
    };

    socket.onerror = () => socket.close();
}

function startup() {
    refCount++;
    if (refCount === 1) connect();
}

function shutdown() {
    refCount--;
    if (refCount <= 0) {
        refCount = 0;
        if (reconnectTimer) { clearTimeout(reconnectTimer); reconnectTimer = null; }
        if (ws) { ws.close(); ws = null; }
    }
}

// ---------- React hook ----------
export function useRealtimeTelemetry() {
    const didMount = useRef(false);

    useEffect(() => {
        if (!didMount.current) {
            didMount.current = true;
            startup();
        }
        return () => {
            // Only shutdown on actual unmount, not strict-mode double-fire
            didMount.current = false;
            // Delay shutdown to survive React strict-mode remount
            setTimeout(() => {
                if (!didMount.current) shutdown();
            }, 100);
        };
    }, []);

    const snap = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

    return {
        latestTelemetry: snap.telemetry,
        latestRelayStates: snap.relayStates,
        latestStatus: snap.status,
        status: snap.wsStatus,
    };
}

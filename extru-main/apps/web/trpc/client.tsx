"use client";

import * as React from "react";

import { createTRPCReact } from "@trpc/react-query";
import { httpBatchStreamLink } from "@trpc/client";

import { QueryClientProvider } from "@tanstack/react-query";

import SuperJSON from "superjson";

import { createQueryClient } from "~/trpc/query-client";

import { env } from "@extru/env";

import type { inferRouterInputs, inferRouterOutputs } from "@trpc/server";

import type { QueryClient } from "@tanstack/react-query";

import type { AppRouter } from "@extru/api";

export const api = createTRPCReact<AppRouter>();

export type RouterInputs = inferRouterInputs<AppRouter>;

export type RouterOutputs = inferRouterOutputs<AppRouter>;

let clientQueryClientSingleton: QueryClient;

function getQueryClient() {
  if (typeof window === "undefined") return createQueryClient();
  // biome-ignore lint/suspicious/noAssignInExpressions: Singleton pattern requires assignment during initialization to ensure only one QueryClient instance is used on the client.
  return (clientQueryClientSingleton ??= createQueryClient());
}

function getUrl() {
  const base = (() => {
    if (typeof window !== "undefined") return window.location.origin;
    if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
    return env.NEXT_PUBLIC_APP_URL;
  })();

  return `${base}/api/trpc`;
}

export function TRPCProvider(props: { children: React.ReactNode }) {
  const queryClient = getQueryClient();

  const [trpcClient] = React.useState(() =>
    api.createClient({
      links: [
        httpBatchStreamLink({
          transformer: SuperJSON,
          url: getUrl(),
          headers: () => {
            const headers = new Headers();
            headers.set("x-trpc-source", "client");
            return headers;
          },
        }),
      ],
    }),
  );

  return (
    <QueryClientProvider client={queryClient}>
      <api.Provider client={trpcClient} queryClient={queryClient}>
        {props.children}
      </api.Provider>
    </QueryClientProvider>
  );
}

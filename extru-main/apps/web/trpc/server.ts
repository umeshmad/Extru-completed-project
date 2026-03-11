import "server-only";

import { cache } from "react";

import { headers } from "next/headers";

import { createHydrationHelpers } from "@trpc/react-query/rsc";

import { createCaller, createTRPCContext } from "@extru/api";

import { createQueryClient } from "~/trpc/query-client";

import type { AppRouter } from "@extru/api";

const createContext = cache(async () => {
  const heads = new Headers(await headers());
  heads.set("x-trpc-source", "rsc");

  return createTRPCContext({
    headers: heads,
  });
});

const getQueryClient = cache(createQueryClient);
const caller = createCaller(createContext);

export const { trpc: api, HydrateClient } = createHydrationHelpers<AppRouter>(
  caller,
  getQueryClient,
);

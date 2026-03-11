import { createCallerFactory, createTRPCRouter } from "./trpc";

import { pingRouter } from "./routers/ping";
import { devicesRouter } from "./routers/devices";

export const appRouter = createTRPCRouter({
  ping: pingRouter,
  devices: devicesRouter,
});

export const createCaller = createCallerFactory(appRouter);

export type AppRouter = typeof appRouter;

import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";

import { PrismaClient } from "./generated/prisma/client";

import { env } from "@extru/env";

export * from "./generated/prisma/client";

const globalForPrisma = global as unknown as { prisma: PrismaClient };

const pool = new Pool({
  connectionString: env.DATABASE_URL,
  max: 10,
  connectionTimeoutMillis: 60000, // 60s for Neon cold starts
  idleTimeoutMillis: 10000,
  ssl: {
    rejectUnauthorized: false, // Required for Neon in some environments
  },
});

export const prisma =
  globalForPrisma.prisma ||
  new PrismaClient({
    adapter: new PrismaPg(pool),
  });

if (env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;

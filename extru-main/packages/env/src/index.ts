import { createEnv } from "@t3-oss/env-nextjs";

import { z } from "zod";

export const env = createEnv({
  shared: {
    NODE_ENV: z.enum(["development", "production"]),
  },
  server: {
    DATABASE_URL: z.string().min(1),
    BETTER_AUTH_URL: z.string().min(1),
    BETTER_AUTH_SECRET: z.string().min(32),
    GOOGLE_CLIENT_ID: z.string().min(1),

    GOOGLE_CLIENT_SECRET: z.string().min(1),
    INFLUX_URL: z.string().url(),
    INFLUX_TOKEN: z.string().min(1),
    INFLUX_ORG: z.string().min(1),
    INFLUX_BUCKET: z.string().min(1),
    MQTT_URL: z.string().url(),
    MQTT_BROKER_PORT: z.string().default("1884"),
    MQTT_SERVER_HTTP_URL: z.string().url().default("http://localhost:3001"),
    MQTT_SERVER_API_KEY: z.string().min(1).optional(),
    MQTT_BROKER_API_KEY: z.string().min(1).optional(),
    RESEND_API_KEY: z.string().min(1).default("re_123"),
    RESEND_FROM_EMAIL: z.string().email().default("noreply@example.com"),
  },
  client: {
    NEXT_PUBLIC_APP_URL: z.string().optional(),
  },
  experimental__runtimeEnv: {
    NODE_ENV: process.env.NODE_ENV ?? "development",
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
  },
  skipValidation: !!process.env.SKIP_ENV_VALIDATION,
  emptyStringAsUndefined: true,
});

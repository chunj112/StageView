import { z } from "zod";

const schema = z.object({
  STAGEVIEW_SQL_DATABASE: z.enum([
    "STAGEVIEW_DB",
    "STAGEVIEW_DB_PHASE06_TEST",
    "STAGEVIEW_DB_PHASE07_TEST",
  ]),
  STAGEVIEW_SQL_TRUSTED: z.enum(["yes", "no"]).default("yes"),
  STAGEVIEW_SQL_INSTANCE: z
    .string()
    .regex(/^\.\\[a-zA-Z0-9_]+$/)
    .default(".\\SQLEXPRESS"),
  STAGEVIEW_SQL_PORT: z.coerce.number().int().min(1).max(65535).default(1433),
  STAGEVIEW_SQL_USER: z.string().min(1).optional(),
  STAGEVIEW_SQL_PASSWORD: z.string().min(1).optional(),
  STAGEVIEW_PORT: z.coerce.number().int().min(1).max(65535).default(4316),
  STAGEVIEW_ORIGINS: z
    .string()
    .default("http://127.0.0.1:5173,http://localhost:5173"),
  STAGEVIEW_HOLD_SECONDS: z.coerce.number().int().min(1).max(900).default(300),
  STAGEVIEW_EXPIRE_INTERVAL_MS: z.coerce
    .number()
    .int()
    .min(250)
    .max(60000)
    .default(5000),
  STAGEVIEW_DEMO_PAYMENTS: z.enum(["yes", "no"]).default("no"),
  PAYMENT_PROVIDER: z.enum(["disabled", "mock"]).default("disabled"),
  STAGEVIEW_MOCK_WEBHOOK_KEY: z.string().min(32).optional(),
  STAGEVIEW_ADMIN_EMAIL: z.string().email().endsWith(".test").optional(),
  STAGEVIEW_ADMIN_PASSWORD: z.string().min(12).max(60).optional(),
  NODE_ENV: z
    .enum(["development", "production", "test"])
    .default("development"),
});

export function environment(raw = process.env) {
  const result = schema.safeParse(raw);
  if (!result.success)
    throw new Error(
      "Invalid environment fields: " +
        result.error.issues.map(({ path }) => path.join(".")).join(", "),
    );
  const env = result.data;
  if (
    env.PAYMENT_PROVIDER === "mock" &&
    (env.NODE_ENV === "production" ||
      env.STAGEVIEW_SQL_DATABASE !== "STAGEVIEW_DB_PHASE07_TEST" ||
      !env.STAGEVIEW_MOCK_WEBHOOK_KEY)
  )
    throw new Error(
      "Mock payments require the Phase 07 test database and a temporary signing key.",
    );
  if (
    env.STAGEVIEW_SQL_TRUSTED === "no" &&
    (!env.STAGEVIEW_SQL_USER || !env.STAGEVIEW_SQL_PASSWORD)
  )
    throw new Error(
      "Configure synthetic local SQL credentials or Windows integrated authentication.",
    );
  if (
    Boolean(env.STAGEVIEW_ADMIN_EMAIL) !== Boolean(env.STAGEVIEW_ADMIN_PASSWORD)
  )
    throw new Error(
      "Administrator bootstrap requires both environment fields.",
    );
  const origins = env.STAGEVIEW_ORIGINS.split(",").map((origin) =>
    origin.trim(),
  );
  if (
    !origins.length ||
    origins.some((value) => {
      try {
        const url = new URL(value);
        return (
          url.origin !== value ||
          !["127.0.0.1", "localhost", "[::1]"].includes(url.hostname)
        );
      } catch {
        return true;
      }
    })
  )
    throw new Error(
      "Only explicit loopback web origins are supported in this phase.",
    );
  return { ...env, origins };
}
export type Environment = ReturnType<typeof environment>;

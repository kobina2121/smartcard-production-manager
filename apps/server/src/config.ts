// apps/server/src/config.ts
import "dotenv/config";

export const config = {
  port: Number(process.env.PORT ?? 4000),
  host: process.env.HOST ?? "0.0.0.0",
  databaseUrl: process.env.DATABASE_URL ?? "postgresql://scpm:scpm@localhost:5432/scpm",
  jwtSecret: process.env.JWT_SECRET ?? "change-me-in-production-please-use-a-long-random-secret",
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? "8h",
  refreshExpiresIn: process.env.REFRESH_EXPIRES_IN ?? "7d",
  corsOrigin: process.env.CORS_ORIGIN ?? true,
  nodeEnv: process.env.NODE_ENV ?? "development",
  isProd: process.env.NODE_ENV === "production",
};

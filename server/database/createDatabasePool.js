import pg from "pg";
import { parseIntoClientConfig } from "pg-connection-string";
import { z } from "zod";

const databaseUrl = z.url({ protocol: /^(postgres|postgresql)$/ });
const SSL_MODES = ["disable", "require", "verify-full"];

export function createDatabasePool(environmentVariableName) {
  const result = databaseUrl.safeParse(process.env[environmentVariableName]);

  if (!result.success) {
    throw new Error(`Set ${environmentVariableName} to a PostgreSQL URL.`);
  }

  const url = new URL(result.data);
  const isProduction = process.env.NODE_ENV === "production";
  const sslMode = url.searchParams.get("sslmode");
  const ca = process.env.SUPABASE_CA_CERT;

  if (!url.hostname || !url.username || !url.pathname.slice(1)) {
    throw new Error(`${environmentVariableName} must specify a host, role, and database.`);
  }

  for (const key of url.searchParams.keys()) {
    if (key !== "sslmode") {
      throw new Error(`${environmentVariableName} only supports the sslmode URL parameter.`);
    }
  }

  if (url.searchParams.getAll("sslmode").length > 1) {
    throw new Error(`${environmentVariableName} contains duplicate sslmode parameters.`);
  }

  if (sslMode !== null && !SSL_MODES.includes(sslMode)) {
    throw new Error(`${environmentVariableName} has an unsupported sslmode.`);
  }

  const hasVerifiedTls =
    sslMode === "verify-full" ||
    Boolean(ca && (!sslMode || sslMode === "require"));

  if (isProduction && !hasVerifiedTls) {
    throw new Error(`${environmentVariableName} requires verified TLS in production.`);
  }

  const isTlsEnabled =
    sslMode !== "disable" &&
    (sslMode === "verify-full" || sslMode === "require" || Boolean(ca));

  // TLS is configured explicitly below.
  url.searchParams.delete("sslmode");

  const pool = new pg.Pool({
    ...parseIntoClientConfig(url.href),
    ssl: isTlsEnabled
      ? {
          rejectUnauthorized: true,
          ...(ca ? { ca } : {}),
        }
      : false,
    connectionTimeoutMillis: 5000,
  });

  pool.on("error", (error) => {
    console.error("Database connection error:", error.code);
  });

  return pool;
}
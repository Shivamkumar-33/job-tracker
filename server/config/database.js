import pg from "pg";
import { parseIntoClientConfig } from "pg-connection-string";
import { z } from "zod";

const databaseUrl = z.url({ protocol: /^(postgres|postgresql)$/ });

export function createDatabasePool(variable) {
  const result = databaseUrl.safeParse(process.env[variable]);
  if (!result.success) throw new Error(`Set ${variable} to a PostgreSQL URL.`);

  const url = new URL(result.data);
  if (!url.hostname || !url.username || !url.pathname.slice(1)) {
    throw new Error(`${variable} must specify a host, role, and database.`);
  }

  const production = process.env.NODE_ENV === "production";
  const sslMode = url.searchParams.get("sslmode");
  const ca = process.env.SUPABASE_CA_CERT;
  if (
    production &&
    !(
      sslMode === "verify-full" ||
      (ca && !sslMode) ||
      (ca && sslMode === "require")
    )
  ) {
    throw new Error(`${variable} requires verified TLS in production.`);
  }

  // Accept TLS settings through the verified modes above and the server-only CA.
  for (const key of url.searchParams.keys()) {
    if (key !== "sslmode") {
      throw new Error(`${variable} only supports the sslmode URL parameter.`);
    }
  }
  if (sslMode && !["disable", "require", "verify-full"].includes(sslMode)) {
    throw new Error(`${variable} has an unsupported sslmode.`);
  }
  const config = parseIntoClientConfig(url.href);
  if (production || sslMode === "verify-full" || sslMode === "require" || ca) {
    config.ssl = { rejectUnauthorized: true, ...(ca ? { ca } : {}) };
  } else {
    config.ssl = false;
  }

  const pool = new pg.Pool({
    ...config,
    connectionTimeoutMillis: 5_000,
  });
  pool.on("error", (error) => {
    console.error("Database connection lost", error.code);
  });
  return pool;
}

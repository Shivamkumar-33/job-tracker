import { clearTimeout, setTimeout } from "node:timers";

import { app } from "./app.js";
import { pool, verifyRuntimeDatabase } from "./database/runtimeDatabase.js";

const port = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === "production";
const host = isProduction ? "0.0.0.0" : "127.0.0.1";

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("PORT must be a valid port number.");
}

await verifyRuntimeDatabase();

const server = app.listen(port, host, () => {
  console.log(`Roleward listening on port ${port}`);
});

let isShuttingDown = false;

function shutdown(signal) {
  if (isShuttingDown) return;

  isShuttingDown = true;
  console.log(`${signal} received. Shutting down server...`);

  const timeout = setTimeout(() => {
    console.error("Graceful shutdown timed out.");
    process.exit(1);
  }, 10_000);

  timeout.unref();

  server.close(async (error) => {
    try {
      await pool.end();

      if (error) throw error;

      console.log("Server and database connections closed.");
      process.exitCode = 0;
    } catch (error) {
      console.error("Shutdown failed:", error.message);
      process.exitCode = 1;
    } finally {
      clearTimeout(timeout);
    }
  });
}

server.on("error", (error) => {
  console.error("Server failed:", error.message);
  shutdown("Server error");
});

process.once("SIGTERM", () => shutdown("SIGTERM"));
process.once("SIGINT", () => shutdown("SIGINT"));

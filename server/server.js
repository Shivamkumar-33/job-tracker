import { app } from "./app.js";
import { pool, verifyRuntimeDatabase } from "./config/db.js";

await verifyRuntimeDatabase();
const port = Number(process.env.PORT || 3000);
const host = process.env.NODE_ENV === "production" ? "0.0.0.0" : "127.0.0.1";
const server = app.listen(port, host, () =>
  console.log(`CareerPilot listening on port ${port}`),
);

function shutdown() {
  server.close(() => pool.end());
}
process.once("SIGTERM", shutdown);
process.once("SIGINT", shutdown);

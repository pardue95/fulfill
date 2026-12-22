import type { HealthStatus } from "@fullfill/shared";
import { databaseStatus } from "./db.js";
import { version } from "./version.js";

export function health(): HealthStatus {
  const database = databaseStatus();
  return { ok: database === "connected" || database === "not-configured", version, database };
}

import mongoose from "mongoose";
import type { HealthStatus } from "@fullfill/shared";

const states: Record<number, HealthStatus["database"]> = {
  0: "disconnected",
  1: "connected",
  2: "connecting",
  3: "disconnected",
};

let configured = false;

export async function connectDatabase(uri: string | undefined): Promise<void> {
  if (!uri) {
    console.warn("MONGODB_URI is not set; starting without a database.");
    return;
  }
  configured = true;
  mongoose.set("strictQuery", true);
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10_000 });
  console.log("Connected to MongoDB");
}

export function databaseStatus(): HealthStatus["database"] {
  if (!configured) return "not-configured";
  return states[mongoose.connection.readyState] ?? "disconnected";
}

export async function disconnectDatabase(): Promise<void> {
  if (configured) await mongoose.disconnect();
  configured = false;
}

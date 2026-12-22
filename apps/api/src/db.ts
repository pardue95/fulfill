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
  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 10_000 });
  } catch (err) {
    // Say what's wrong in plain words instead of a driver stack trace.
    const where = new URL(uri).host || "the address in MONGODB_URI";
    throw new Error(
      `Couldn't connect to MongoDB at ${where}. Check that the database is running and that ` +
        `MONGODB_URI in .env is right. (${err instanceof Error ? err.message : String(err)})`,
      { cause: err },
    );
  }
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

// Types and constants shared by the API and the web app.

export const APP_NAME = "FULLfill";

/** What GET /healthz and the `health` GraphQL query report. */
export interface HealthStatus {
  ok: boolean;
  version: string;
  /** "not-configured" until MONGODB_URI is set. */
  database: "connected" | "connecting" | "disconnected" | "not-configured";
}

export const BABY_GENDERS = ["Girl", "Boy", "N/A"] as const;
export type BabyGender = (typeof BABY_GENDERS)[number];

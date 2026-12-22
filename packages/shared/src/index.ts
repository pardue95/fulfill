// Types, constants and input rules shared by the API and the web app.
export * from "./validation.js";

export const APP_NAME = "FULLfill";

/** What GET /healthz and the `health` GraphQL query report. */
export interface HealthStatus {
  ok: boolean;
  version: string;
  /** "not-configured" when MONGODB_URI is unset (allowed only in tests). */
  database: "connected" | "connecting" | "disconnected" | "not-configured";
}

export const ROLES = ["mother", "gifter"] as const;
export type Role = (typeof ROLES)[number];

export const BABY_GENDERS = ["girl", "boy", "surprise"] as const;
export type BabyGender = (typeof BABY_GENDERS)[number];

export const LIMITS = {
  giftsPerWishlist: 200,
  wishlistsPerUser: 20,
} as const;

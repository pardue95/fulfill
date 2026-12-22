import type { HealthStatus } from "@fullfill/shared";
import { databaseStatus } from "./db.js";
import { version } from "./version.js";

// The skeleton's schema. The registry's types (users, wishlists, gifts) arrive in phase 2.
export const typeDefs = /* GraphQL */ `
  enum DatabaseStatus {
    connected
    connecting
    disconnected
    not_configured
  }

  type Health {
    ok: Boolean!
    version: String!
    database: DatabaseStatus!
  }

  type Query {
    hello: String!
    health: Health!
  }
`;

export function health(): HealthStatus {
  const database = databaseStatus();
  return { ok: database === "connected" || database === "not-configured", version, database };
}

export const resolvers = {
  Query: {
    hello: () => "Hello from the FULLfill API",
    health: () => {
      const status = health();
      // GraphQL enum values can't contain "-"
      return { ...status, database: status.database.replace("-", "_") };
    },
  },
};

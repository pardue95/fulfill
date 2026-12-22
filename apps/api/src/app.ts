import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import { ApolloServer } from "@apollo/server";
import { expressMiddleware } from "@as-integrations/express5";
import { ApolloServerPluginLandingPageDisabled } from "@apollo/server/plugin/disabled";
import type { Config } from "./config.js";
import { health, resolvers, typeDefs } from "./schema.js";

const webDist = fileURLToPath(new URL("../../web/dist", import.meta.url));

/** Builds the Express app: GraphQL, the health check, and (in production) the web app. */
export async function createApp(config: Config) {
  const apollo = new ApolloServer({
    typeDefs,
    resolvers,
    introspection: config.NODE_ENV !== "production",
    plugins: config.NODE_ENV === "production" ? [ApolloServerPluginLandingPageDisabled()] : [],
  });
  await apollo.start();

  const app = express();
  app.disable("x-powered-by");

  // Used by the host to decide whether a deploy is healthy.
  app.get("/healthz", (_req, res) => {
    const status = health();
    res.status(status.ok ? 200 : 503).json(status);
  });

  app.use("/graphql", express.json({ limit: "100kb" }), expressMiddleware(apollo));

  if (config.NODE_ENV === "production" && existsSync(webDist)) {
    app.use(express.static(webDist, { index: false, maxAge: "1h" }));
    // Client-side routes all get the app shell.
    app.get("/{*path}", (_req, res) => res.sendFile(path.join(webDist, "index.html")));
  }

  return { app, apollo };
}

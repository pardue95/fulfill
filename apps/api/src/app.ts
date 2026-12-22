import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import { rateLimit } from "express-rate-limit";
import { ApolloServer } from "@apollo/server";
import { expressMiddleware } from "@as-integrations/express5";
import { ApolloServerPluginLandingPageDisabled } from "@apollo/server/plugin/disabled";
import { sessionSecret, type Config } from "./config.js";
import { health } from "./health.js";
import { typeDefs } from "./graphql/typeDefs.js";
import { resolvers } from "./graphql/resolvers.js";
import { buildContext, type Context } from "./graphql/context.js";

const webDist = fileURLToPath(new URL("../../web/dist", import.meta.url));

/** Builds the Express app: GraphQL, the health check, and (in production) the web app. */
export async function createApp(config: Config) {
  const production = config.NODE_ENV === "production";
  const apollo = new ApolloServer<Context>({
    typeDefs,
    resolvers,
    introspection: !production,
    plugins: production ? [ApolloServerPluginLandingPageDisabled()] : [],
    // Hide stack traces and internals from clients in production.
    includeStacktraceInErrorResponses: !production,
  });
  await apollo.start();

  const app = express();
  app.disable("x-powered-by");
  // Render (and most hosts) sit one proxy in front of the app; needed for real client IPs.
  if (production) app.set("trust proxy", 1);

  // Used by the host to decide whether a deploy is healthy.
  app.get("/healthz", (_req, res) => {
    const status = health();
    res.status(status.ok ? 200 : 503).json(status);
  });

  app.use(
    "/graphql",
    rateLimit({ windowMs: 15 * 60 * 1000, limit: 600, standardHeaders: "draft-8", legacyHeaders: false }),
    express.json({ limit: "100kb" }),
    expressMiddleware(apollo, {
      context: buildContext({ secret: sessionSecret(config), secure: production }),
    }),
  );

  if (production && existsSync(webDist)) {
    app.use(express.static(webDist, { index: false, maxAge: "1h" }));
    // Client-side routes all get the app shell.
    app.get("/{*path}", (_req, res) => res.sendFile(path.join(webDist, "index.html")));
  }

  return { app, apollo };
}

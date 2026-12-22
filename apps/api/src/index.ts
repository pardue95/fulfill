import { loadConfig } from "./config.js";
import { connectDatabase, disconnectDatabase } from "./db.js";
import { createApp } from "./app.js";

let config;
try {
  config = loadConfig();
  await connectDatabase(config.MONGODB_URI);
} catch (err) {
  console.error(`\nFULLfill API couldn't start:\n${err instanceof Error ? err.message : String(err)}\n`);
  process.exit(1);
}
const { app, apollo } = await createApp(config);

const server = app.listen(config.PORT, () => {
  console.log(`FULLfill API listening on http://localhost:${config.PORT} (GraphQL at /graphql)`);
});

// Hosts stop the process with SIGTERM on every deploy; finish open requests first.
const shutdown = async (signal: string) => {
  console.log(`${signal} received, shutting down`);
  server.close();
  await apollo.stop();
  await disconnectDatabase();
  process.exit(0);
};
process.once("SIGTERM", () => void shutdown("SIGTERM"));
process.once("SIGINT", () => void shutdown("SIGINT"));

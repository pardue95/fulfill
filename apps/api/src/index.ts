import { loadConfig } from "./config.js";
import { connectDatabase, disconnectDatabase } from "./db.js";
import { createApp } from "./app.js";

const config = loadConfig();
await connectDatabase(config.MONGODB_URI);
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

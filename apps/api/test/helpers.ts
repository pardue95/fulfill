import { randomBytes } from "node:crypto";
import mongoose from "mongoose";
import request from "supertest";
import type TestAgent from "supertest/lib/agent.js";
import { loadConfig } from "../src/config.js";
import { connectDatabase, disconnectDatabase } from "../src/db.js";
import { createApp } from "../src/app.js";
import { CatalogGift, User, Wishlist } from "../src/models/index.js";

export type Agent = InstanceType<typeof TestAgent>;

/** Starts the app against a fresh database of its own. Call stop() when done. */
export async function startTestApp() {
  const base = process.env.TEST_MONGODB_URI!;
  const url = new URL(base);
  url.pathname = `/fullfill_test_${randomBytes(4).toString("hex")}`;
  await connectDatabase(url.toString());
  await Promise.all([User.init(), Wishlist.init(), CatalogGift.init()]);

  const { app, apollo } = await createApp(loadConfig({ NODE_ENV: "test" }));
  return {
    app,
    /** A client that keeps its own cookies, like one browser. */
    client: (): Agent => request.agent(app),
    stop: async () => {
      await apollo.stop();
      await mongoose.connection.dropDatabase();
      await disconnectDatabase();
    },
  };
}

export interface GqlResult<T = Record<string, any>> {
  data: T | null;
  error?: { message: string; code?: string };
  cookie?: string;
}

export async function gql<T = Record<string, any>>(
  client: Agent,
  query: string,
  variables: Record<string, unknown> = {},
): Promise<GqlResult<T>> {
  const res = await client.post("/graphql").set("content-type", "application/json").send({ query, variables });
  const first = res.body.errors?.[0];
  return {
    data: res.body.data ?? null,
    error: first && { message: first.message, code: first.extensions?.code },
    cookie: ([] as string[]).concat(res.headers["set-cookie"] ?? [])[0],
  };
}

let counter = 0;
/** Signs up a fresh user on the given client and returns their id. */
export async function signUp(client: Agent, role: "MOTHER" | "GIFTER", name?: string) {
  const username = name ?? `user${++counter}`;
  const res = await gql<{ signUp: { id: string } }>(
    client,
    `mutation($input: SignUpInput!) { signUp(input: $input) { id } }`,
    { input: { username, email: `${username}@example.com`, password: "correct horse battery", role } },
  );
  if (!res.data) throw new Error(`signUp failed: ${res.error?.message}`);
  return res.data.signUp.id;
}

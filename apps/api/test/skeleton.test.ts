import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { loadConfig } from "../src/config.js";
import { createApp } from "../src/app.js";

describe("API skeleton", () => {
  let app: Awaited<ReturnType<typeof createApp>>;

  beforeAll(async () => {
    app = await createApp(loadConfig({ NODE_ENV: "test" }));
  });
  afterAll(async () => {
    await app.apollo.stop();
  });

  it("reports health without a database configured", async () => {
    const res = await request(app.app).get("/healthz");
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ ok: true, database: "not-configured" });
  });

  it("answers GraphQL queries", async () => {
    const res = await request(app.app)
      .post("/graphql")
      .set("content-type", "application/json")
      .send({ query: "{ hello health { ok database } }" });
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({
      hello: "Hello from the FULLfill API",
      health: { ok: true, database: "not_configured" },
    });
  });
});

describe("configuration", () => {
  it("refuses to start in production without JWT_SECRET", () => {
    expect(() => loadConfig({ NODE_ENV: "production", MONGODB_URI: "mongodb://db" })).toThrow(/JWT_SECRET is required/);
  });

  it("rejects a database address that isn't MongoDB", () => {
    expect(() => loadConfig({ NODE_ENV: "test", MONGODB_URI: "https://example.com" })).toThrow(/MONGODB_URI/);
  });

  it("requires a database outside of tests", () => {
    expect(() => loadConfig({ NODE_ENV: "development" })).toThrow(/MONGODB_URI is required/);
  });

  it("treats empty values as unset", () => {
    expect(loadConfig({ NODE_ENV: "test", MONGODB_URI: "", PORT: "" })).toMatchObject({ PORT: 3001 });
  });
});

import { z } from "zod";

// Every setting the server reads, checked once at startup so a missing or
// malformed value stops the server with a clear message instead of failing later.
const schema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    PORT: z.coerce.number().int().positive().default(3001),
    MONGODB_URI: z.url({ protocol: /^mongodb(\+srv)?$/ }).optional(),
    JWT_SECRET: z.string().min(32, "JWT_SECRET must be at least 32 characters").optional(),
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV === "production" && !env.JWT_SECRET) {
      ctx.addIssue({ code: "custom", path: ["JWT_SECRET"], message: "JWT_SECRET is required in production" });
    }
    if (env.NODE_ENV !== "test" && !env.MONGODB_URI) {
      ctx.addIssue({
        code: "custom",
        path: ["MONGODB_URI"],
        message: "MONGODB_URI is required (see .env.example for a local example)",
      });
    }
  });

export type Config = z.infer<typeof schema>;

export function loadConfig(source: NodeJS.ProcessEnv = process.env): Config {
  // Treat empty strings (common in hosting dashboards) as unset.
  const cleaned = Object.fromEntries(Object.entries(source).filter(([, value]) => value !== ""));
  const result = schema.safeParse(cleaned);
  if (!result.success) {
    const problems = result.error.issues.map((issue) => `  - ${issue.path.join(".")}: ${issue.message}`);
    throw new Error(`Invalid configuration:\n${problems.join("\n")}`);
  }
  return result.data;
}

/** The secret that signs login cookies. Development and tests get a fixed throwaway one. */
export const sessionSecret = (config: Config) =>
  config.JWT_SECRET ?? "development-only-session-secret-not-for-production";

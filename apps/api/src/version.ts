import { readFileSync } from "node:fs";

const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")) as { version: string };

/** The API package version, or the deployed git commit when the host provides it. */
export const version = process.env.RENDER_GIT_COMMIT?.slice(0, 7) ?? pkg.version;

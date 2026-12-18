import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const env = { ...process.env };
delete env.DATABASE_URL;
const result = spawnSync("npx", ["vitest", "run"], { cwd: root, env, stdio: "inherit" });
process.exit(result.status ?? 1);

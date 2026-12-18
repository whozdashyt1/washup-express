import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const databaseUrl = `file:${path.join(root, "prisma", "test.db")}`;
const env = { ...process.env, DATABASE_URL: databaseUrl };

function run(command, args) {
  const result = spawnSync(command, args, { cwd: root, env, stdio: "inherit" });
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

run("npx", ["prisma", "db", "push", "--skip-generate", "--accept-data-loss"]);
run("npx", ["vitest", "run"]);

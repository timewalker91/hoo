import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import process from "node:process";

/**
 * Minimal .env.local loader for CLI scripts (Next.js loads it automatically
 * in the app, but plain `node scripts/...` does not). No dependency needed.
 */
export function loadEnvLocal(envPath: string = path.resolve(process.cwd(), ".env.local")): void {
  if (!existsSync(envPath)) return;
  for (const line of readFileSync(envPath, "utf-8").split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (!match) continue;
    const [, key, rawValue] = match;
    if (process.env[key] !== undefined) continue;
    process.env[key] = rawValue.replace(/^["']|["']$/g, "");
  }
}

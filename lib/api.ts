/**
 * OpenBot's own local HTTP API (the one the bundled openbot-cli uses): Local scripts server,
 * Bearer token, both written by the running app into <profile>/automation/{url,token} (0600).
 *
 * Where the folder is: OPENBOT_AUTOMATION_DIR, else <--user-data-dir of the running app>/automation,
 * else the default profile (~/Library/Application Support/OpenBot/automation). The token is read
 * fresh for every call and never printed.
 */
import { homedir } from "node:os";
import { join } from "node:path";
import { appProcess } from "./cdp";

export interface Agent { id: string; name: string; title?: string; model?: string; provider?: string; reasoningEffort?: string }
export interface Delivery { id: string; status: string; state?: string; error?: string | null; answer?: string | null }

/** --user-data-dir of the running OpenBot main process, if it was started with one. */
export function runningUserDataDir(): string | undefined {
  const p = Bun.spawnSync(["pgrep", "-f", "OpenBot.app/Contents/MacOS/OpenBot"], { stdout: "pipe" });
  for (const pid of p.stdout.toString().split("\n").filter(Boolean)) {
    const cmd = Bun.spawnSync(["ps", "-o", "command=", "-p", pid], { stdout: "pipe" }).stdout.toString();
    const m = cmd.match(/--user-data-dir=(\S+)/);
    if (m) return m[1];
  }
  return undefined;
}

export function automationDir(): string {
  if (process.env.OPENBOT_AUTOMATION_DIR) return process.env.OPENBOT_AUTOMATION_DIR;
  const ud = runningUserDataDir();
  if (ud) return join(ud, "automation");
  return join(homedir(), "Library", "Application Support", "OpenBot", "automation");
}

async function connection(): Promise<{ url: string; token: string }> {
  const dir = automationDir();
  try {
    const [url, token] = await Promise.all([Bun.file(join(dir, "url")).text(), Bun.file(join(dir, "token")).text()]);
    return { url: url.trim(), token: token.trim() };
  } catch {
    const app = await appProcess();
    throw new Error(app.running
      ? `no OpenBot automation files in ${dir} — turn on Settings → Local scripts in the app`
      : "OpenBot is not running — run `maw openbot launch`");
  }
}

export async function api<T = unknown>(method: "GET" | "POST", path: string, body?: unknown): Promise<T> {
  const c = await connection();
  let res: Response;
  try {
    res = await fetch(c.url + path, {
      method,
      headers: { authorization: `Bearer ${c.token}`, ...(body === undefined ? {} : { "content-type": "application/json" }) },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      signal: AbortSignal.timeout(30_000),
    });
  } catch {
    throw new Error(`OpenBot does not answer at ${c.url}`);
  }
  const text = await res.text();
  if (!res.ok) throw new Error(`OpenBot ${method} ${path} → HTTP ${res.status}${text ? `: ${text.slice(0, 200)}` : ""}`);
  // generic boundary: the API returns JSON whose shape the caller's T owns
  return (text ? JSON.parse(text) : null) as T;
}

export async function listAgents(): Promise<Agent[]> {
  const v = await api<unknown>("GET", "/v1/agents");
  if (!Array.isArray(v)) throw new Error("unexpected /v1/agents payload");
  return v.filter((a): a is Agent => typeof a === "object" && a !== null && typeof a.id === "string" && typeof a.name === "string");
}

/** exact name (case-insensitive) or id; then a unique prefix of the name. */
export function pickAgent(agents: Agent[], ref: string): Agent | undefined {
  const r = ref.trim().toLowerCase();
  const exact = agents.find(a => a.id === ref || a.name.toLowerCase() === r);
  if (exact) return exact;
  const pre = agents.filter(a => a.name.toLowerCase().startsWith(r));
  return pre.length === 1 ? pre[0] : undefined;
}

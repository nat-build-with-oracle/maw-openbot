/**
 * maw openbot agents — the sidebar list of the running OpenBot window, and which of them the
 * local /v1 API can reach (only those can `chat`).
 */
import { listAgents } from "../lib/api";
import { Cdp } from "../lib/cdp";
import type { CommandMeta } from "../lib/command-types";
import { rows } from "../lib/ui";

export const meta: CommandMeta = {
  name: "agents",
  help: "agents                       sidebar agents and channels (api = reachable for chat)",
};

export async function run(log: (s: string) => void) {
  const cdp = await Cdp.connect();
  try {
    const list = await rows(cdp);
    const api = await listAgents().catch(() => []);
    for (const r of list) {
      const a = api.find(x => x.name === r.name);
      log(`${a ? a.id.slice(0, 12).padEnd(13) : "-".padEnd(13)}${r.name}${a ? "" : "   (no api: channel, or not reachable)"}`);
    }
    log(`${list.length} in the sidebar, ${api.length} over the api`);
  } finally {
    cdp.close();
  }
}

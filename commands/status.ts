/** maw openbot status — app process and profile, CDP port, the local /v1 API, agent counts. */
import { automationDir, listAgents, runningUserDataDir } from "../lib/api";
import { Cdp, appProcess, cdpEndpoint, cdpPort, pageTarget } from "../lib/cdp";
import type { CommandMeta } from "../lib/command-types";
import { rows } from "../lib/ui";

export const meta: CommandMeta = {
  name: "status",
  help: "status                       app, profile, CDP port, /v1 api, agent counts",
};

export async function run(log: (s: string) => void) {
  const p = await appProcess();
  log(`app      : ${p.running ? `running (pid ${p.pid})` : "not running — maw openbot launch"}`);
  if (!p.running) return 1;
  const ud = runningUserDataDir();
  log(`profile  : ${ud ? ud.replace(process.env.HOME ?? "~", "~") : "default"}`);
  log(`cdp flag : ${p.withCdpPort ? `--remote-debugging-port=${cdpPort()}` : "missing — maw openbot launch --restart"}`);
  try {
    const t = await pageTarget();
    log(`cdp      : ${cdpEndpoint()} → ${t.url}`);
    const cdp = await Cdp.connect(t);
    try { log(`sidebar  : ${(await rows(cdp)).length} agents/channels`); } finally { cdp.close(); }
  } catch (e) { log(`cdp      : ${e instanceof Error ? e.message : String(e)}`); }
  try {
    const a = await listAgents();
    log(`api      : ${a.length} agents with Local scripts on (${automationDir().replace(process.env.HOME ?? "~", "~")})`);
  } catch (e) { log(`api      : ${e instanceof Error ? e.message : String(e)}`); }
  return 0;
}

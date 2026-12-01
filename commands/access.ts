/**
 * maw openbot access <name> --local-scripts on|off — the agent's Permissions switch that lets the local
 * /v1 API (and the bundled openbot-cli) reach it. A new agent has it OFF, so `chat` cannot see it until
 * this is on; with no agent switched on, OpenBot stops the server and removes its automation files.
 */
import { Cdp } from "../lib/cdp";
import type { CommandMeta } from "../lib/command-types";
import { flagValue, positionals } from "../lib/names";
import { closePanel, openPanel, setSwitch } from "../lib/panel";

export const meta: CommandMeta = {
  name: "access",
  help: "access <name> --local-scripts on|off   let chat / openbot-cli reach the agent",
};

export async function run(log: (s: string) => void, args: string[]) {
  const name = positionals(args, ["--local-scripts"]).join(" ").trim();
  const v = flagValue(args, "--local-scripts");
  if (!name || (v !== "on" && v !== "off")) { log("usage: maw openbot access <name> --local-scripts on|off"); return 2; }
  const cdp = await Cdp.connect();
  try {
    await openPanel(cdp, name);
    const on = await setSwitch(cdp, "Local scripts", v === "on");
    await closePanel(cdp);
    log(`${name}: Local scripts ${on ? "on" : "off"}`);
  } finally {
    cdp.close();
  }
}

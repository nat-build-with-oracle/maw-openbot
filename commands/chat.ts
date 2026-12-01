/**
 * maw openbot chat <name> <text...> — send one message to an agent and print its answer.
 *
 * Uses OpenBot's own local API, the one the bundled openbot-cli speaks: POST /v1/agents/<id>/messages
 * {text, clientMessageId} → a delivery; GET …/deliveries/<id> until it ends. The agent must have
 * Permissions → Local scripts on (`maw openbot access <name> --local-scripts on`).
 */
import { api, listAgents, pickAgent, type Delivery } from "../lib/api";
import type { CommandMeta } from "../lib/command-types";
import { flagValue, positionals } from "../lib/names";
import { sleep } from "../lib/ui";

export const meta: CommandMeta = {
  name: "chat",
  help: "chat <name> <text...> [--timeout S]   send, wait for the answer, print it (default 180s)",
};

const ENDED = new Set(["completed", "failed", "interrupted", "cancelled"]);

export async function run(log: (s: string) => void, args: string[]) {
  const pos = positionals(args, ["--timeout"]);
  const ref = pos[0], text = pos.slice(1).join(" ").trim();
  if (!ref || !text) { log('usage: maw openbot chat <name> "<text>" [--timeout S]'); return 2; }
  const timeout = Number(flagValue(args, "--timeout") ?? 180);
  const agents = await listAgents();
  const agent = pickAgent(agents, ref);
  if (!agent) {
    log(`no agent "${ref}" over the api — reachable: ${agents.map(a => a.name).join(", ") || "none"}`);
    log(`(turn it on: maw openbot access "${ref}" --local-scripts on)`);
    return 1;
  }
  const t0 = Date.now();
  const receipt = await api<{ messageId: string; deliveries: { id: string; recipientAgentId: string }[] }>(
    "POST", `/v1/agents/${encodeURIComponent(agent.id)}/messages`, { text, clientMessageId: crypto.randomUUID() });
  const d0 = receipt.deliveries.find(d => d.recipientAgentId === agent.id) ?? receipt.deliveries[0];
  if (!d0) throw new Error("OpenBot accepted the message but returned no delivery");
  log(`sent ✓ to ${agent.name} (delivery ${d0.id.slice(0, 12)})`);
  let last = "";
  while (Date.now() - t0 < timeout * 1000) {
    const d = await api<Delivery>("GET", `/v1/agents/${encodeURIComponent(agent.id)}/deliveries/${encodeURIComponent(d0.id)}`);
    if (d.status !== last) { last = d.status; }
    if (d.state === "needs-person") { log(`${agent.name} waits for a person: answer in the OpenBot window`); return 3; }
    if (ENDED.has(d.status)) {
      const s = ((Date.now() - t0) / 1000).toFixed(0);
      if (d.status !== "completed") { log(`${agent.name}: ${d.status}${d.error ? `: ${d.error}` : ""}`); return 1; }
      log(`reply ✓ in ${s}s`);
      log("");
      log((d.answer ?? "(no answer)").trim());
      return 0;
    }
    await sleep(1000);
  }
  log(`no answer in ${timeout}s (last status: ${last}); delivery ${d0.id} goes on in the app`);
  return 4;
}

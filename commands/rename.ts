/**
 * maw openbot rename <old> <new> [--oracle] — rename an agent through its settings panel
 * ("Edit agent" → the "Agent name" field), then wait for the sidebar row to carry the new name.
 */
import { Cdp } from "../lib/cdp";
import type { CommandMeta } from "../lib/command-types";
import { panelFieldExpr } from "../lib/dom";
import { oracleName, positionals } from "../lib/names";
import { closePanel, openPanel } from "../lib/panel";
import { findRow, sleep, waitFor, type Pt } from "../lib/ui";

export const meta: CommandMeta = {
  name: "rename",
  help: "rename <old> <new> [--oracle]   rename an agent (--oracle: name ends with \" Oracle\")",
};

export async function run(log: (s: string) => void, args: string[]) {
  const pos = positionals(args, []);
  if (pos.length < 2) { log('usage: maw openbot rename <old> <new> [--oracle]   (quote names with spaces)'); return 2; }
  const old = pos[0], want = args.includes("--oracle") ? oracleName(pos.slice(1).join(" ")) : pos.slice(1).join(" ").trim();
  const cdp = await Cdp.connect();
  try {
    if (!(await findRow(cdp, old))) { log(`no agent named "${old}"`); return 1; }
    if (old !== want && await findRow(cdp, want)) { log(`exists already: ${want}`); return 1; }
    await openPanel(cdp, old);
    const f = await cdp.ev<(Pt & { value: string }) | null>(panelFieldExpr("Agent name"));
    if (!f) throw new Error('no "Agent name" field');
    await cdp.clickAt(f.x, f.y);
    await cdp.selectAll();
    await cdp.insertText(want);
    await cdp.press("Enter");
    await sleep(300);
    await closePanel(cdp);   // the name is saved when the field loses focus: the row changes after the panel closes
    const row = await waitFor(() => findRow(cdp, want), 8000);
    if (!row) { log(`the row still reads "${old}" after 8 s`); return 1; }
    log(`renamed: ${old} → ${want}`);
  } finally {
    cdp.close();
  }
}

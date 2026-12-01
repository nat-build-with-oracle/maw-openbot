/**
 * maw openbot delete — delete OpenBot agents (and channels) for good.
 *
 * Same route a person takes, with trusted input: right-click the sidebar row → "Delete agent"
 * (or "Delete channel") → the alert dialog "Delete <name>?" → Delete → wait until the row is gone.
 * The dialog title must name the row we right-clicked (the list re-renders after each delete;
 * grokbot learned that on 2026-12-01). Without --yes it only lists what it would delete.
 */
import { Cdp } from "../lib/cdp";
import type { CommandMeta } from "../lib/command-types";
import { clickLabel, dialogs, matchRow, rows, sleep, waitFor, type Dialog, type Row } from "../lib/ui";

export const meta: CommandMeta = {
  name: "delete",
  help: "delete <name>... [--all] [--yes]   delete agents/channels for good (dry run without --yes)",
};

export async function run(log: (s: string) => void, args: string[]) {
  const yes = args.includes("--yes"), all = args.includes("--all");
  const wants = args.slice(1).filter(a => !a.startsWith("--"));
  if (!all && wants.length === 0) { log("usage: maw openbot delete <name>... [--all] [--yes]"); return 2; }
  const cdp = await Cdp.connect();
  try {
    const list = await rows(cdp);
    const targets: Row[] = all ? list : wants.map(w => matchRow(list, w)).filter((r): r is Row => !!r);
    for (const w of wants) if (!matchRow(list, w)) log(`no agent named "${w}"`);
    if (targets.length === 0) { log("nothing to delete"); return 1; }
    if (!yes) {
      log(`would delete ${targets.length} (rerun with --yes):`);
      for (const t of targets) log(`  ${t.name}`);
      return 0;
    }
    let ok = 0, fail = 0;
    for (const t of targets) {
      const row = matchRow(await rows(cdp), t.name);
      if (!row || row.name !== t.name) { log(`gone already: ${t.name}`); continue; }
      // the context menu animates in: a click on its item during the animation does nothing (2026-12-01:
      // 7 of 8 rows "confirm dialog did not open"), so let it settle and try the menu up to 3 times
      let item: string | null = null, dlg: Dialog | null = null;
      for (let attempt = 0; attempt < 3 && !dlg; attempt++) {
        await cdp.press("Escape"); await sleep(200);
        await cdp.rightClickAt(row.x, row.y);
        await sleep(450);
        item = await clickLabel(cdp, /^Delete (agent|channel|folder)$/, "[role=menuitem]");
        if (!item) continue;
        dlg = await waitFor(async () => (await dialogs(cdp)).find(d => d.role === "alertdialog" && /^Delete /.test(d.title)), 2500);
      }
      if (!item) { log(`no "Delete" in the menu, skipped: ${t.name}`); await cdp.press("Escape"); fail++; continue; }
      if (!dlg) { log(`confirm dialog did not open, skipped: ${t.name}`); fail++; continue; }
      if (dlg.title !== `Delete ${t.name}?`) {
        log(`dialog says ${JSON.stringify(dlg.title)}, not "Delete ${t.name}?" — cancelled`);
        const c = dlg.buttons.find(b => b.label === "Cancel"); if (c) await cdp.clickAt(c.x, c.y);
        fail++; continue;
      }
      const del = dlg.buttons.find(b => b.label === "Delete");
      if (!del) { log(`no Delete button in the dialog: ${t.name}`); fail++; continue; }
      await cdp.clickAt(del.x, del.y);
      const gone = await waitFor(async () => !(await rows(cdp)).some(r => r.name === t.name), 10000);
      if (gone) { log(`deleted ${t.name} (${item.replace("Delete ", "")})`); ok++; } else { log(`still listed after 10 s: ${t.name}`); fail++; }
      await sleep(700);
    }
    log(`done: ${ok} deleted, ${fail} failed`);
    return fail ? 1 : 0;
  } finally {
    cdp.close();
  }
}

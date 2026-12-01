/** The agent settings side panel: right-click the row → "Edit agent". rename / avatar / access use it. */
import type { Cdp } from "./cdp";
import { panelFieldExpr } from "./dom";
import { clickLabel, findRow, sleep, waitFor } from "./ui";

export async function openPanel(cdp: Cdp, name: string): Promise<void> {
  const row = await findRow(cdp, name);
  if (!row) throw new Error(`no agent named "${name}"`);
  for (let attempt = 0; attempt < 3; attempt++) {
    await cdp.rightClickAt(row.x, row.y);
    await sleep(450);   // the context menu animates in (see delete)
    if (await clickLabel(cdp, /^Edit (agent|channel)$/, "[role=menuitem]", 1500)) break;
    await cdp.press("Escape"); await sleep(200);
  }
  const f = await waitFor(() => cdp.ev<{ value: string } | null>(panelFieldExpr("Agent name")), 5000);
  if (!f) throw new Error(`the settings panel of "${name}" did not open`);
  if (f.value !== name) throw new Error(`the panel shows "${f.value}", not "${name}"`);
}

export async function closePanel(cdp: Cdp): Promise<void> {
  await clickLabel(cdp, "Close side panel", "button", 1000);
  await sleep(300);
}

/** set a switch in Permissions ("Local scripts", "Computer Use"); returns its state after */
export async function setSwitch(cdp: Cdp, label: string, on: boolean): Promise<boolean> {
  const state = () => cdp.ev<string | null>(`(() => { const e = [...document.querySelectorAll('[role=switch]')].find(e => e.offsetParent && e.getAttribute('aria-label') === ${JSON.stringify(label)}); return e ? e.getAttribute('aria-checked') : null; })()`);
  if (!(await waitFor(state, 300))) {
    if (!(await clickLabel(cdp, /^Permissions/, "button", 3000))) throw new Error('no "Permissions" in the panel');
    if (!(await waitFor(state, 3000))) throw new Error(`no "${label}" switch in Permissions`);
  }
  if ((await state()) !== String(on)) {
    await clickLabel(cdp, label, "[role=switch]", 1000);
    if (!(await waitFor(async () => (await state()) === String(on), 3000))) throw new Error(`"${label}" did not turn ${on ? "on" : "off"}`);
  }
  return (await state()) === "true";
}

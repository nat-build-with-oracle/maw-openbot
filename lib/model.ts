/**
 * The model picker shared by the New agent page and the agent panel: a button "Agent model: <model> · <effort>"
 * opens a popover with one tab per provider ("ChatGPT: 0.172.0 (Codex CLI)") and [role=option] rows per model.
 */
import type { Cdp } from "./cdp";
import { clickLabel, sleep, waitFor, type Pt } from "./ui";

interface Tab extends Pt { label: string }
interface Opt extends Pt { label: string }

const tabsExpr = `[...document.querySelectorAll('[role=tab]')].filter(e => e.offsetParent && /: /.test(e.getAttribute('aria-label') || '')).map(e => { const r = e.getBoundingClientRect();
  return { label: e.getAttribute('aria-label'), x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2) }; })`;
const optsExpr = `[...document.querySelectorAll('[role=option]')].filter(e => e.offsetParent).map(e => { const r = e.getBoundingClientRect();
  return { label: (e.getAttribute('aria-label') || e.innerText || '').trim().replace(/, default$/, ''), x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2) }; })`;
export const modelButtonExpr = `(() => { const b = [...document.querySelectorAll('button')].find(b => b.offsetParent && (b.getAttribute('aria-label') || '').startsWith('Agent model:'));
  return b ? b.getAttribute('aria-label').replace('Agent model: ', '').trim() : null; })()`;

// Escape would also leave the New agent page (2026-12-01), so close the popover by clicking its button again
async function closePicker(cdp: Cdp) {
  if (await cdp.ev<boolean>(`[...document.querySelectorAll('[role=tab]')].some(e => e.offsetParent && /: /.test(e.getAttribute('aria-label') || ''))`))
    await clickLabel(cdp, /^Agent model:/, "button", 1000);
  await sleep(300);
}

/** pick a model by name (case-insensitive, exact or prefix); returns the label now on the button */
export async function pickModel(cdp: Cdp, want: string): Promise<string> {
  if (!(await clickLabel(cdp, /^Agent model:/, "button", 3000))) throw new Error('no "Agent model" button');
  const tabs = await waitFor(async () => { const t = await cdp.ev<Tab[]>(tabsExpr); return t.length ? t : null; }, 3000);
  if (!tabs) throw new Error("the model picker did not open");
  // the popover slides in: a tab read mid-slide sat 52 px above where it stops (2026-12-01), so wait until
  // two reads 150 ms apart agree before clicking anything
  await waitFor(async () => { const a = JSON.stringify(await cdp.ev<Tab[]>(tabsExpr)); await sleep(150); return a === JSON.stringify(await cdp.ev<Tab[]>(tabsExpr)); }, 2000, 0);
  const w = want.trim().toLowerCase(), seen: string[] = [];
  for (const t0 of tabs) {
    // re-read the tab (the popover can shift), click it, then wait until it is the SELECTED tab and the list
    // changed: the previous tab's models stay on screen while the next ones load (2026-12-01)
    const tab = (await cdp.ev<Tab[]>(tabsExpr)).find(t => t.label === t0.label) ?? t0;
    const selected = (label: string) => cdp.ev<boolean>(`[...document.querySelectorAll('[role=tab]')].some(e => e.offsetParent && e.getAttribute('aria-label') === ${JSON.stringify(label)} && e.getAttribute('aria-selected') === 'true')`);
    let opts: Opt[];
    if (await selected(tab.label)) opts = await cdp.ev<Opt[]>(optsExpr);   // never click the selected tab
    else {
      const before = (await cdp.ev<Opt[]>(optsExpr)).map(o => o.label).join("|");
      opts = [];
      // the first click right after the popover opens can be lost (it is still animating): click up to twice
      for (let k = 0; k < 2 && !opts.length; k++) {
        await cdp.clickAt(tab.x, tab.y);
        opts = (await waitFor(async () => {
          const o = await cdp.ev<Opt[]>(optsExpr);
          return (await selected(tab.label)) && o.map(x => x.label).join("|") !== before ? o : null;
        }, 1500, 150)) ?? [];
      }
    }
    seen.push(`${tab.label.split(":")[0]}: ${opts.map(o => o.label).join(", ") || "-"}`);
    const hit = opts.find(o => o.label.toLowerCase() === w) ?? opts.find(o => o.label.toLowerCase().startsWith(w));
    if (hit) {
      await cdp.clickAt(hit.x, hit.y);
      await sleep(400);
      await closePicker(cdp);
      const now = await cdp.ev<string | null>(modelButtonExpr);
      if (!now?.toLowerCase().startsWith(hit.label.toLowerCase())) throw new Error(`picked ${hit.label}, but the button reads ${JSON.stringify(now)}`);
      return now;
    }
  }
  await closePicker(cdp);
  throw new Error(`no model "${want}". Models by provider:\n  ${seen.join("\n  ")}`);
}

/** a visible "Connect <Provider> to continue." on the page (the chosen model's provider is not signed in) */
export const connectNeededExpr = `(() => { const e = [...document.querySelectorAll('*')].find(e => e.offsetParent && e.children.length === 0 && /^Connect \\S+ to continue\\.$/.test((e.innerText || '').trim()));
  return e ? e.innerText.trim() : null; })()`;

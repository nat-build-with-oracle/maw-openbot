/** Small UI helpers shared by the commands: polling, rows by name, dialogs. */
import type { Cdp } from "./cdp";
import { dialogsExpr, rowsExpr } from "./dom";

export interface Pt { x: number; y: number }
export interface Row extends Pt { name: string; label: string }
export interface Dialog { role: string; title: string; buttons: (Pt & { label: string })[] }

export const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

export async function waitFor<T>(f: () => Promise<T | null | undefined | false>, ms: number, step = 200): Promise<T | null> {
  for (let t = 0; t <= ms; t += step) { const v = await f(); if (v) return v; await sleep(step); }
  return null;
}

export const rows = (cdp: Cdp) => cdp.ev<Row[]>(rowsExpr);
export const dialogs = (cdp: Cdp) => cdp.ev<Dialog[]>(dialogsExpr);

/** the row whose name matches exactly (case-insensitive) */
export async function findRow(cdp: Cdp, name: string): Promise<Row | undefined> {
  const n = name.trim().toLowerCase();
  const row = (await rows(cdp)).find(r => r.name.toLowerCase() === n);
  if (!row) return undefined;
  // a long sidebar puts rows below the window; a click there lands on nothing, so scroll the row in first
  const inView = await cdp.ev<boolean>(`${row.y} > 130 && ${row.y} < innerHeight - 20`);
  if (inView) return row;
  await cdp.ev(`(() => { const b = [...document.querySelectorAll('button[aria-label]')].find(b => (b.getAttribute('aria-label') || '').startsWith(${JSON.stringify(row.label)})); if (b) b.scrollIntoView({ block: 'center' }); })()`);
  await sleep(300);
  return (await rows(cdp)).find(r => r.name.toLowerCase() === n);
}

/** names in the sidebar that match a reference: exact name, else a unique prefix */
export function matchRow(all: Row[], ref: string): Row | undefined {
  const r = ref.trim().toLowerCase();
  return all.find(x => x.name.toLowerCase() === r) ?? (() => { const p = all.filter(x => x.name.toLowerCase().startsWith(r)); return p.length === 1 ? p[0] : undefined; })();
}

/** click a visible menu item / button by its exact text or aria-label */
export async function clickLabel(cdp: Cdp, label: string | RegExp, css = "button,[role=menuitem]", ms = 3000): Promise<string | null> {
  const src = typeof label === "string" ? `(t === ${JSON.stringify(label)})` : `${label.toString()}.test(t)`;
  const hit = await waitFor(() => cdp.ev<(Pt & { t: string }) | null>(`(() => { const e = [...document.querySelectorAll(${JSON.stringify(css)})].find(e => { const t = (e.getAttribute('aria-label') || e.innerText || '').trim(); return e.offsetParent && ${src}; });
    if (!e) return null; { const q = e.getBoundingClientRect(); if (q.top < 0 || q.bottom > innerHeight) e.scrollIntoView({ block: 'center' }); } const r = e.getBoundingClientRect(); return { x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2), t: (e.getAttribute('aria-label') || e.innerText || '').trim() }; })()`), ms);
  if (!hit) return null;
  await cdp.clickAt(hit.x, hit.y);
  return hit.t;
}

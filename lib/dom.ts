/**
 * Page-side expressions for the OpenBot main window (0.80.0, mapped 2026-12-01).
 * Every export named …Expr is a JS expression string (or a builder returning one); tests compile them all.
 * Selectors are the app's own aria-labels, so they read like the UI.
 */

const J = (v: unknown) => JSON.stringify(v);

/** sidebar rows: the chat list (x 80-470, below the tabs); aria-label is "<name>, <title>. <last message>" */
export const ROWS_Expr = `[...document.querySelectorAll('button[aria-label]')]
  .filter(b => { const r = b.getBoundingClientRect(); return b.offsetParent && r.x > 40 && r.x + r.width < 480 && r.y > 130 && r.width > 180 && r.height > 40; })
  .map(b => { const r = b.getBoundingClientRect(); const l = b.getAttribute('aria-label') || '';
    const line = (b.innerText || '').split('\\n').map(t => t.trim()).find(t => t && !/^\\+?\\d+$/.test(t)) || l.split(/[,.] /)[0];
    return { name: line.trim(), label: l.slice(0, 120), x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2) }; })
  .filter(r => r.name && !/^(Add to Chrome|Dismiss|Your agents|Restart|Update|Create your first agent)/.test(r.label))`;
export const rowsExpr = ROWS_Expr;

/** centre of the first visible element matching css, optionally filtered by a JS predicate on `e` */
export function centerExpr(css: string, filter = "true"): string {
  return `(() => { const e = [...document.querySelectorAll(${J(css)})].find(e => e.offsetParent && (${filter}));
    if (!e) return null; const r = e.getBoundingClientRect(); return { x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2) }; })()`;
}

/** the visible button/menuitem whose aria-label or text equals `label` */
export function byLabelExpr(label: string, css = "button,[role=menuitem]"): string {
  return centerExpr(css, `((e.getAttribute('aria-label') || e.innerText || '').trim() === ${J(label)})`);
}

export const NEW_BTN = 'button[aria-label="New agent, channel or folder"]';

/** the New agent page: name input + help textarea + Create button, all beside the "Create agent" button */
export const newFormExpr = `(() => {
  const create = [...document.querySelectorAll('button')].find(b => b.offsetParent && b.innerText.trim() === 'Create agent');
  if (!create) return null;
  const c = (e) => { const r = e.getBoundingClientRect(); return { x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2) }; };
  const name = [...document.querySelectorAll('input:not([type]),input[type=text]')].find(i => i.offsetParent && i.getBoundingClientRect().x > 470);
  const help = [...document.querySelectorAll('textarea')].find(t => t.offsetParent && t.getBoundingClientRect().x > 470);
  return { create: c(create), disabled: create.disabled || create.getAttribute('aria-disabled') === 'true',
    name: name ? c(name) : null, nameValue: name ? name.value : null, help: help ? c(help) : null, helpValue: help ? help.value : null };
})()`;

/** Edit-agent side panel fields */
export function panelFieldExpr(aria: "Agent name" | "Agent title" | "Agent description"): string {
  return `(() => { const e = [...document.querySelectorAll('input,textarea')].find(e => e.offsetParent && e.getAttribute('aria-label') === ${J(aria)});
    if (!e) return null; const r = e.getBoundingClientRect(); return { x: Math.round(r.x + Math.min(r.width / 2, 120)), y: Math.round(r.y + Math.min(r.height / 2, 14)), value: e.value }; })()`;
}

/** visible dialogs: role, first line, and the buttons inside (label + centre) */
export const dialogsExpr = `[...document.querySelectorAll('[role=dialog],[role=alertdialog]')].filter(d => d.offsetParent).map(d => ({
  role: d.getAttribute('role'), title: (d.innerText || '').split('\\n')[0].trim(),
  buttons: [...d.querySelectorAll('button')].filter(b => b.offsetParent).map(b => { const r = b.getBoundingClientRect();
    return { label: (b.getAttribute('aria-label') || b.innerText || '').trim(), x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2) }; }) }))`;

/** the avatar editor's <input type=file> (a real element: DOM.setFileInputFiles fills it, no OS dialog) */
export const AVATAR_FILE_Expr = `[...document.querySelectorAll('[role=dialog] input[type=file]')].find(i => /image\\/png/.test(i.accept))`;
export const avatarFileExpr = AVATAR_FILE_Expr;

/** the agent row's avatar <img> src (or "" when it is a drawn face), to verify a change */
export function rowAvatarExpr(name: string): string {
  return `(() => { const b = [...document.querySelectorAll('button[aria-label]')].find(b => b.offsetParent && b.getBoundingClientRect().x < 470 && (b.innerText || '').split('\\n').map(t => t.trim()).find(t => t && !/^\\+?\\d+$/.test(t)) === ${J(name)});
    if (!b) return null; const i = b.querySelector('img'); return i ? 'photo ' + i.src.slice(0, 60) : (b.querySelector('svg') ? 'drawn' : ''); })()`;
}

export const COLORS = ["Red", "Orange", "Yellow", "Lime", "Green", "Cyan", "Sky blue", "Blue", "Navy", "Indigo", "Violet", "Magenta", "Pink", "Wine", "Brown", "Sand", "Gray"] as const;

/** "violet" / "sky-blue" / "Sky blue" → "Sky blue"; undefined when unknown */
export function colorName(v: string): string | undefined {
  const k = v.trim().toLowerCase().replace(/[-_]/g, " ");
  return COLORS.find(c => c.toLowerCase() === k);
}

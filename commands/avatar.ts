/**
 * maw openbot avatar — an agent's face: a photo from a file, or the drawn face (shape, eyes, colour, plush/flat).
 *
 *   avatar <name> <image.png>                                     upload a photo (PNG/JPEG/GIF/WebP, square crop)
 *   avatar <name> [--shape 1-13] [--eyes 1-16] [--color <c>] [--flat|--plush]   the drawn face
 *   avatar <name> --reset                                         back to the face OpenBot derives from the id
 *
 * Settings panel → "Edit agent avatar" → the Avatar editor popover. Changes apply at once (no Save).
 * The file goes into the editor's own <input type=file> via DOM.setFileInputFiles, so no OS dialog opens.
 * A photo hides the drawn face, so a shape/eyes/colour change first presses "Remove" (grokbot #9 lesson).
 * Verified on the sidebar row: a photo is an <img src="openbot-avatar://…">, a drawn face an <svg>.
 */
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { Cdp } from "../lib/cdp";
import type { CommandMeta } from "../lib/command-types";
import { avatarFileExpr, colorName, COLORS, rowAvatarExpr } from "../lib/dom";
import { flagValue, positionals } from "../lib/names";
import { closePanel, openPanel } from "../lib/panel";
import { clickLabel, sleep, waitFor } from "../lib/ui";

export const meta: CommandMeta = {
  name: "avatar",
  help: "avatar <name> <image> | [--shape 1-13] [--eyes 1-16] [--color <c>] [--flat|--plush] | --reset   set an agent's face",
};

const int = (v: string | undefined, max: number) => (v === undefined ? undefined : Number.isInteger(Number(v)) && +v >= 1 && +v <= max ? +v : NaN);

export async function run(log: (s: string) => void, args: string[]) {
  const pos = positionals(args, ["--shape", "--eyes", "--color"]);
  const name = pos[0];
  const image = pos[1] ? resolve(pos[1]) : undefined;
  const shape = int(flagValue(args, "--shape"), 13), eyes = int(flagValue(args, "--eyes"), 16);
  const colorArg = flagValue(args, "--color"), color = colorArg ? colorName(colorArg) : undefined;
  const style = args.includes("--flat") ? "Flat" : args.includes("--plush") ? "Plush" : undefined;
  const reset = args.includes("--reset");
  const drawn = shape !== undefined || eyes !== undefined || colorArg !== undefined || style !== undefined;
  if (!name || (!image && !drawn && !reset)) {
    log("usage: maw openbot avatar <name> <image> | [--shape 1-13] [--eyes 1-16] [--color <c>] [--flat|--plush] | --reset");
    return 2;
  }
  if (Number.isNaN(shape)) { log("--shape takes 1 to 13"); return 1; }
  if (Number.isNaN(eyes)) { log("--eyes takes 1 to 16"); return 1; }
  if (colorArg && !color) { log(`unknown colour "${colorArg}" — one of: ${COLORS.join(", ")}`); return 1; }
  if (image && !existsSync(image)) { log(`no such image: ${image}`); return 1; }

  const cdp = await Cdp.connect();
  try {
    await openPanel(cdp, name);
    if (!(await clickLabel(cdp, "Edit agent avatar", "button", 3000))) throw new Error('no "Edit agent avatar" button');
    if (!(await waitFor(() => cdp.ev<boolean>(`[...document.querySelectorAll('[role=dialog]')].some(d => d.offsetParent && /^Avatar editor/.test(d.innerText))`), 3000)))
      throw new Error("the Avatar editor did not open");
    await sleep(400);
    const before = await cdp.ev<string | null>(rowAvatarExpr(name));

    if (image) {
      if (!(await cdp.setFileInput(avatarFileExpr, [image]))) throw new Error("no image input in the Avatar editor");
      const ok = await waitFor(async () => { const now = await cdp.ev<string | null>(rowAvatarExpr(name)); return now?.startsWith("photo") && now !== before; }, 10000);
      if (!ok) throw new Error("the sidebar row did not change to the new photo within 10 s");
      log(`avatar set: ${name} ← ${pos[1]}`);
    }
    if (reset) {
      if (before?.startsWith("photo")) await clickLabel(cdp, "Remove", "button", 1500);
      if (!(await clickLabel(cdp, "Reset to ID", "button", 2000))) throw new Error('no "Reset to ID" button');
      log(`avatar: ${name} → reset to its id face`);
    }
    if (drawn) {
      if ((await cdp.ev<string | null>(rowAvatarExpr(name)))?.startsWith("photo")) {
        if (!(await clickLabel(cdp, "Remove", "button", 1500))) throw new Error('a photo is set and there is no "Remove"');
        if (!(await waitFor(async () => (await cdp.ev<string | null>(rowAvatarExpr(name))) === "drawn", 5000))) throw new Error("the photo did not go away");
        await sleep(300);
      }
      const pick = async (label: string) => { if (!(await clickLabel(cdp, label, "button", 2000))) throw new Error(`no "${label}" in the Avatar editor`); await sleep(250); };
      if (style) await pick(style);
      if (shape) await pick(`Shape ${shape}`);
      if (eyes) await pick(`Eyes ${eyes}`);
      if (color) await pick(`${color} avatar color`);
      log(`avatar: ${name} → ${[style, shape && `shape ${shape}`, eyes && `eyes ${eyes}`, color].filter(Boolean).join(", ")}`);
    }
    await cdp.press("Escape");
    await sleep(300);
    await closePanel(cdp);
  } finally {
    cdp.close();
  }
}

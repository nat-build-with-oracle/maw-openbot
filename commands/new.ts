/**
 * maw openbot new <name> — create an OpenBot agent from the terminal.
 *
 * The route a person takes, trusted input only: "+" (New agent, channel or folder) → "New agent" →
 * the New agent page: Name, "What should this agent help with?" (the soul goes here — unlike
 * Grok Bot, OpenBot has a real field for it), colour, face → "Create agent" → wait for the row.
 */
import { readFileSync } from "node:fs";
import { Cdp } from "../lib/cdp";
import type { CommandMeta } from "../lib/command-types";
import { colorName, COLORS, NEW_BTN, centerExpr, newFormExpr } from "../lib/dom";
import { flagValue, oracleName, positionals } from "../lib/names";
import { closePanel, openPanel, setSwitch } from "../lib/panel";
import { connectNeededExpr, modelButtonExpr, pickModel } from "../lib/model";
import { clickLabel, findRow, sleep, waitFor, type Pt } from "../lib/ui";

export const meta: CommandMeta = {
  name: "new",
  help: "new <name> [--oracle] [--soul <text> | --soul-file <path>] [--color <c>] [--face 1-12] [--model <m>] [--local-scripts]   create an agent",
};

interface Form { create: Pt; disabled: boolean; name: Pt | null; nameValue: string | null; help: Pt | null; helpValue: string | null }

export async function run(log: (s: string) => void, args: string[]) {
  const pos = positionals(args, ["--soul", "--soul-file", "--color", "--face", "--model"]);
  const modelArg = flagValue(args, "--model");
  if (!pos[0]) { log('usage: maw openbot new <name> [--oracle] [--soul "<text>" | --soul-file <path>] [--color <c>] [--face 1-12] [--model <m>] [--local-scripts]'); return 2; }
  const name = args.includes("--oracle") ? oracleName(pos.join(" ")) : pos.join(" ").trim();
  const soulFile = flagValue(args, "--soul-file");
  const soul = soulFile ? readFileSync(soulFile, "utf8").trim() : (flagValue(args, "--soul") ?? "");
  const colorArg = flagValue(args, "--color"), faceArg = flagValue(args, "--face");
  const color = colorArg ? colorName(colorArg) : undefined;
  if (colorArg && !color) { log(`unknown colour "${colorArg}" — one of: ${COLORS.join(", ")}`); return 1; }
  const face = faceArg ? Number(faceArg) : undefined;
  if (faceArg && !(Number.isInteger(face) && face! >= 1 && face! <= 12)) { log(`--face takes 1 to 12, got "${faceArg}"`); return 1; }

  const cdp = await Cdp.connect();
  try {
    if (await findRow(cdp, name)) { log(`exists already: ${name} (not creating a second one)`); return 1; }
    await cdp.press("Escape");
    const plus = await waitFor(() => cdp.ev<Pt | null>(centerExpr(NEW_BTN)), 5000);
    if (!plus) throw new Error('no "New agent, channel or folder" button visible');
    await cdp.clickAt(plus.x, plus.y);
    await sleep(400);
    if (!(await clickLabel(cdp, "New agent", "[role=menuitem]"))) throw new Error('no "New agent" in the + menu');
    if (!(await waitFor(async () => (await cdp.ev<Form | null>(newFormExpr))?.name, 5000))) throw new Error("the New agent page did not open");
    await sleep(700);   // the page slides in: a click during the slide lands on the old position (2026-12-01)
    // model first: its popover covers the form, and it must close without Escape (Escape leaves the page)
    const model = modelArg ? await pickModel(cdp, modelArg) : await cdp.ev<string | null>(modelButtonExpr);
    const form = await cdp.ev<Form | null>(newFormExpr);
    if (!form?.name) throw new Error("the New agent page did not open");

    // focus the Name field (verify: a missed click leaves focus on <body>), replace "New agent"
    let focused = false;
    for (let i = 0; i < 3 && !focused; i++) {
      await cdp.clickAt(form.name.x, form.name.y);
      focused = await cdp.ev<boolean>(`document.activeElement?.tagName === 'INPUT' && document.activeElement.getBoundingClientRect().x > 470`);
      if (!focused) await sleep(400);
    }
    if (!focused) throw new Error("could not focus the Name field");
    await cdp.selectAll();
    await cdp.insertText(name);
    if (soul) {
      if (!form.help) throw new Error('no "What should this agent help with?" field');
      await cdp.clickAt(form.help.x, form.help.y);
      await cdp.insertText(soul);
    }
    if (color && !(await clickLabel(cdp, `${color} agent color`, "button", 2000))) throw new Error(`no ${color} colour button`);
    if (face && !(await clickLabel(cdp, `Agent face ${face}`, "button", 2000))) throw new Error(`no face ${face} button`);
    await sleep(300);
    const needs = await cdp.ev<string | null>(connectNeededExpr);
    if (needs) throw new Error(`${needs} (model ${model}) — pick a connected one with --model, e.g. --model GPT-6-Luna`);

    const check = await cdp.ev<Form | null>(newFormExpr);
    if (check?.nameValue !== name) throw new Error(`the Name field reads ${JSON.stringify(check?.nameValue)}, not "${name}"`);
    if (soul && (check.helpValue ?? "").trim() !== soul) throw new Error("the help field does not hold the whole soul");
    if (check.disabled) throw new Error('"Create agent" is disabled');
    await cdp.clickAt(check.create.x, check.create.y);

    // "Connect <Provider> to continue." shows only AFTER Create is pressed (capture 43, 2026-12-01): watch for it
    // while waiting for the row, and leave the page with Cancel so the next command starts clean
    const row = await waitFor(async () => (await findRow(cdp, name)) ?? ((await cdp.ev<string | null>(connectNeededExpr)) ? "connect" : null), 10000);
    if (row === "connect" || !row) {
      const why = (await cdp.ev<string | null>(connectNeededExpr)) ?? `no "${name}" row 10 s after Create`;
      await clickLabel(cdp, "Cancel", "button", 1500);
      log(`not created: ${why}${why.startsWith("Connect") ? ` (model ${model}) — pick a connected model with --model, e.g. --model GPT-6-Luna` : ""}`);
      return 1;
    }
    log(`created: ${name}`);
    if (soul) log(`soul: ${soul.split("\n")[0].slice(0, 100)}${soul.length > 100 || soul.includes("\n") ? "…" : ""} (${soul.length} chars, in "What should this agent help with?")`);
    if (color || face) log(`avatar: ${color ?? "automatic colour"}, face ${face ?? 1}`);
    log(`model: ${model}`);
    if (args.includes("--local-scripts")) {
      await sleep(800);
      await openPanel(cdp, name);
      const on = await setSwitch(cdp, "Local scripts", true);
      await closePanel(cdp);
      log(`local scripts: ${on ? "on (chat can reach it)" : "OFF"}`);
    }
  } finally {
    cdp.close();
  }
}

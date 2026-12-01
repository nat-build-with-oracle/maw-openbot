/**
 * maw openbot launch [--profile <dir>] [--restart] — start OpenBot with the CDP port open.
 *
 * --profile (or OPENBOT_PROFILE) passes --user-data-dir, so a demo profile can run beside nothing private.
 * --restart quits a running OpenBot with SIGTERM (a normal quit, no osascript) and starts it again.
 * Ready = CDP answers AND the sidebar has rendered (CDP opens before the UI: grokbot 2026-12-01).
 */
import { spawn } from "node:child_process";
import { Cdp, appPath, appProcess, cdpEndpoint, cdpPort, pageTarget } from "../lib/cdp";
import type { CommandMeta } from "../lib/command-types";
import { NEW_BTN } from "../lib/dom";
import { flagValue } from "../lib/names";
import { sleep } from "../lib/ui";

export const meta: CommandMeta = {
  name: "launch",
  help: "launch [--profile <dir>] [--restart]   start OpenBot with --remote-debugging-port (and --user-data-dir)",
};

const cdpUp = async () => { try { await pageTarget(); return true; } catch { return false; } };

export async function run(log: (s: string) => void, args: string[]) {
  const restart = args.includes("--restart");
  const profile = flagValue(args, "--profile") ?? process.env.OPENBOT_PROFILE;
  if (!restart && await cdpUp()) { log(`✓ CDP already open on ${cdpEndpoint()}`); return 0; }

  const proc = await appProcess();
  if (proc.running && !restart) {
    log(`OpenBot is running (pid ${proc.pid}) without the CDP port — use \`maw openbot launch --restart\``);
    return 1;
  }
  if (restart && proc.running && proc.pid) {
    log(`quitting OpenBot (pid ${proc.pid})…`);
    process.kill(proc.pid, "SIGTERM");
    for (let i = 0; i < 20 && (await appProcess()).running; i++) await sleep(500);
    if ((await appProcess()).running) { log("OpenBot did not quit within 10 s"); return 1; }
  }
  const argv = [`--remote-debugging-port=${cdpPort()}`, ...(profile ? [`--user-data-dir=${profile}`] : [])];
  log(`starting ${appPath()} ${argv.join(" ")}`);
  spawn(`${appPath()}/Contents/MacOS/OpenBot`, argv, { detached: true, stdio: "ignore" }).unref();

  for (let i = 0; i < 50 && !(await cdpUp()); i++) await sleep(500);
  if (!(await cdpUp())) { log("OpenBot started but CDP did not open within 25 s"); return 1; }
  const cdp = await Cdp.connect();
  let ready = false;
  for (let i = 0; i < 60 && !ready; i++) {
    ready = await cdp.ev<boolean>(`!!document.querySelector(${JSON.stringify(NEW_BTN)})`).catch(() => false);
    if (!ready) await sleep(500);
  }
  cdp.close();
  log(ready ? `✓ CDP open on ${cdpEndpoint()}, app ready` : `✓ CDP open on ${cdpEndpoint()} (UI still loading after 30 s)`);
  return 0;
}

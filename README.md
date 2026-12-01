# maw openbot

Run OpenBot agents from the terminal: create, rename, avatar, chat, delete — so Claude Code, Codex or any
AI CLI can look after an agent's whole life.

```
maw openbot launch --profile ~/.local/share/openbot-demo/userdata
maw openbot new Calliope --soul-file souls/calliope.txt --color Blue --face 3 --model GPT-6-Luna --local-scripts
maw openbot rename Calliope Calliope --oracle          # → "Calliope Oracle"
maw openbot avatar "Calliope Oracle" avatars/calliope.png
maw openbot chat "Calliope Oracle" "In one line: who are you?"
maw openbot delete "Calliope Oracle" --yes
```

![OpenBot's own agents, rendered by the app](docs/proof/plush.jpg)

## Proof — every command run for real (OpenBot 0.80.0, 2026-12-01)

Every picture below is the real terminal output or the real app screen from one run. Nothing is mocked.
The full walk-through is a 200-page book written from these captures.

### One agent's whole life, by hand (~21 s)

| command | real output | the app afterwards |
|---|---|---|
| `new` — name, soul, colour, face, model, Local scripts (5.0 s) | ![](docs/proof/30-new.png) | ![](docs/proof/S1-new-calliope.png) |
| `rename … --oracle` (1.2 s) | ![](docs/proof/32-rename.png) | ![](docs/proof/S2-renamed.png) |
| `avatar <image>` (3.4 s) | ![](docs/proof/33-avatar.png) | ![](docs/proof/S3-avatar.png) |
| `chat` over OpenBot's /v1 (reply in 10 s) | ![](docs/proof/34-chat.png) | ![](docs/proof/S4-chat.png) |
| `avatar --shape 2 --eyes 5 --color Pink` (3.2 s) | ![](docs/proof/36-avatar-face.png) | ![](docs/proof/S5-face.png) |
| `delete` dry run, then `--yes` (1.5 s) | ![](docs/proof/37-delete-dry.png) ![](docs/proof/38-delete-yes.png) | ![](docs/proof/S6-after.png) |

The New agent page that `new` fills in — OpenBot has a real field for the soul:

![New agent page](docs/proof/S0-new-page.png)

### Claude Code and Codex run the same 8 steps by themselves

| | real output |
|---|---|
| Claude Code (`claude -p`), Hermes — 8/8 in 45.5 s | ![](docs/proof/50-claude-life.png) |
| Codex (`codex exec`), Thor — 8/8 in 75.0 s, 30,968 tokens | ![](docs/proof/52-codex-life.png) |

### Honest failures and checks

| | real output |
|---|---|
| `access --local-scripts off`, then `chat` refuses and says how to fix it | ![](docs/proof/35-access-off.png) |
| default model's provider not signed in — `new` says so and cancels | ![](docs/proof/43-new-claude.png) |
| the bundled `openbot-cli` sees the same agents (it has no create/rename/avatar/delete) | ![](docs/proof/28-obcli-list.png) ![](docs/proof/29-obcli-run.png) |
| `bun run check` — tsc clean, 12 pass | ![](docs/proof/08-check.png) |
| `maw openbot --help` | ![](docs/proof/03-help.png) |

## How it reaches the app

| part | route |
|---|---|
| `new` `rename` `avatar` `delete` `access` | the real UI over CDP (`--remote-debugging-port=9334`), trusted Input-domain events, the app's own aria-labels |
| `chat` `agents` (api column) | OpenBot's local `/v1` API (the one the bundled `openbot-cli` uses): `<profile>/automation/{url,token}`, Bearer token, never printed |

An agent is reachable over `/v1` only with **Permissions → Local scripts** on (`--local-scripts` on `new`, or
`maw openbot access <name> --local-scripts on`). With no agent switched on, OpenBot stops the server and removes
the automation files.

## Commands

```
access <name> --local-scripts on|off
agents
avatar <name> <image> | [--shape 1-13] [--eyes 1-16] [--color <c>] [--flat|--plush] | --reset
chat <name> <text...> [--timeout S]
delete <name>... [--all] [--yes]
launch [--profile <dir>] [--restart]
new <name> [--oracle] [--soul <text> | --soul-file <path>] [--color <c>] [--face 1-12] [--model <m>] [--local-scripts]
rename <old> <new> [--oracle]
status
```

## Lessons kept in the code (2026-12-01, OpenBot 0.80.0)

- Menus, the New agent page and the model popover animate in: a click during the animation is lost or lands on
  the old position. Wait for positions to settle; re-check focus; retry the menu.
- Escape on the New agent page leaves the page: close the model popover by clicking its button again.
- The Name input has no `type` attribute (`input[type=text]` misses it).
- A rename is saved when the field loses focus: the row changes after the panel closes.
- A photo hides the drawn face: shape/eyes/colour first press "Remove".
- The default model's provider may not be signed in ("Connect Claude to continue."): pass `--model`.

`bun install && bun run check` = typecheck + tests.

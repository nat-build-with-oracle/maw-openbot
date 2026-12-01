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

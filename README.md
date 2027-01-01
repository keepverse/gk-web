# gk-web

The browser clients: the Keepverse game, and the older control room with its lawn
view, sheets and live HUD.

- **Working rules:** [AGENTS.md](AGENTS.md)
- **Design:** `gk-workflow/docs/design/`

## What belongs here

| Path | What it is |
|---|---|
| `web/keepverse-game/` | The game, drawn as a pop-up book. TypeScript and three.js, no framework. Every screen mounts alone in any page; its [README](web/keepverse-game/README.md) says how. |
| `web/fusion-rpg-web/src/` | React + TypeScript. Routes, components, the Phaser lawn scene. |
| `web/fusion-rpg-web/scripts/` | Build and verification scripts (card rendering, bundle checks). |
| `web/fusion-rpg-web/package.json` | Node toolchain, **developer only** — never shipped. |

## What does NOT belong here

- **Game logic** → `gk-core`. The web reads state; it does not decide it.
- **Injector/host code** → `gk-fusion`.
- **Content data** → `gk-content`, `gk-data`.

## Build the game

```bash
cd web/keepverse-game
npm ci
npm run dev       # plays in the browser on a built-in fight, no server needed
npm run build     # what Keepverse.Server in gk-core serves
```

## Build the control room

The build needs `gk-core`, `gk-data` and `gk-workflow` checked out around this repository.

```bash
cd web/fusion-rpg-web
npm ci
npm test          # vitest
npm run build     # tsc --noEmit + vite build — a type error fails the build
npm run check:bundle   # Phaser must stay out of the entry chunk
```

`@gk-data` imports read the content packs in `KEEPVERSE_PACKS`, the same list the server takes; unset
means `fantasy`. Tests read the full corpus, `sunpetal`.

**Node is a developer tool, not a runtime dependency.** Players get a static
build served by `FusionRpg.Server` from the same origin.

## Contributing

Issues and pull requests are welcome: [contributing guide](https://github.com/keepverse/gestatome-workspace/blob/main/CONTRIBUTING.md).

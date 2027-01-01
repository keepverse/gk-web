# keepverse-game

Keepverse as a pop-up book: a standalone browser game with one port to whoever runs the rules. AGPL-3.0-or-later.

```bash
npm ci
npm run dev      # http://localhost:5173 plays on the built-in fixture, no server
npm run play     # the same page on a running Keepverse.Server (KEEPVERSE_URL, default http://127.0.0.1:5090)
npm test         # a few seconds
npm run build    # type check, dist/app (the game), dist/lib (one file per screen)
```

`?page=battle` opens one screen. `?off=vfx,hud` leaves layers out (`world ground figures vfx hud overlay tooltip audio`).
`?calm` and `?text=1.3` try reduced motion and larger text. `/embed/battle.html` is the battle alone in an empty page;
`/embed/element.html` is a screen as a custom element inside a host with hostile styles.

## Who may import what

| Folder | Holds | May import |
|---|---|---|
| `src/port` | `GameClient`, view models, commands | nothing |
| `src/kit` | tokens, mount contract, paper, motion, sound, text | port |
| `src/stage` | three.js: cut-outs, puppets, book, camera, effects | kit, port |
| `src/art` | every drawing and how it moves, by content id | nothing |
| `src/screens/*` | one screen each | port, kit, stage, art. **Never another screen** |
| `src/fixture`, `src/remote` | the two clients: canned pages and a toy fight; a real server | port |
| `src/shell` | navigation and page turn; `main.ts` picks the client | everything |

Each folder is a TypeScript project, so a forbidden import does not compile.
Screens show and never decide: no rule, formula or guess. Ask `client.preview`.

## Add

- **A screen:** copy a small one in `src/screens`, export `mount = defineScreen(css, run)`. Read with `client.read`, leave
  with `emit({ type: 'go', place })`, register cleaning with `onLeave` or `signal`. Add it to `src/shell/index.ts` and
  `vite.lib.config.ts`.
- **A figure:** one file in `src/art/figures` and one line in `figures.ts`. Group the drawing with `part(name, pin, z)`: each
  part becomes a card with thickness, turning at its pin. Draw it looking right, feet at y = 495 of 520.
- **A hero:** a body in `src/art/figures`, a line in `species` of `figures.ts` and a home in `species.ts`. `armed(species, weapon)` is its kind
  with that weapon in hand, for every function of `#art`. A species alone holds its usual weapon.
- **A tree node:** an emblem and its rank in `nodes.ts`; an arm's wood, leaf and inks in `tree.ts`. Without them it is a plain leaf.
- **A ground, status or element:** an entry in `grounds.ts`, `icons.ts` or `effects.ts` (ink in `kit/tokens.ts`).
- **A skill:** an icon in `icons.ts` and how it is performed in `skills.ts`. Without them it follows its tags.
- **An effect:** a method in `stage/vfx.ts`, called from `screens/battle/director.ts`, which has one entry per port event.
- **A language:** one table with the keys of `kit/en.ts`, added in `locale.ts`. The fonts cover Vietnamese.
- **A server:** a function that returns a `GameClient`, chosen in `shell/main.ts`. `BattleEvent.beat` groups what happens at once.

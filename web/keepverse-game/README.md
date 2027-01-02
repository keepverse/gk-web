# keepverse-game

Keepverse as a pop-up book: a standalone browser game with one port to whoever runs the rules. AGPL-3.0-or-later.

```bash
npm ci
npm run dev      # http://localhost:5173 plays on the built-in fixture, no server
npm run play     # the same page on a running Keepverse.Server (KEEPVERSE_URL, default http://127.0.0.1:5090)
npm test         # a few seconds
npm run build    # type check, dist/app (the game), dist/lib (one file per screen)
```

`?page=battle` opens one screen. `?off=vfx,hud` leaves layers out (`world ground figures piles vfx hud overlay tooltip audio`).
`?calm` and `?text=1.3` try reduced motion and larger text. `/embed/alone.html?page=camp` is that screen alone in an empty page;
`/embed/element.html` is one as a custom element inside a host with hostile styles. In the built app `?fixture` needs no server.
`?page=map&living` is the sample's other land: a day with tracks, harm foretold, and herds that answer whoever comes near.
`tools/record.py URL SAVE` records the fixture anew from a real game.

`?still` is for pictures and tests: time runs as fast as it can and a scene is drawn only when asked, so a browser without
a graphics card gives a picture in seconds (`?still=high` with everything on). `tools/play.py` plays that way from the command line:
`open`, `look`, `click`, `key`, a picture after each. Its `--help` says the rest.

`tools/let_go.py` walks through every page twice and fails when anything of a page stays in memory after it was left. Run it after
a change to a screen's beginning or end, to `stage` or to the shell. What a screen makes goes with `onLeave`, `signal` or its stage.

## Who may import what

| Folder | Holds | May import |
|---|---|---|
| `src/port` | `GameClient`, view models, commands | nothing |
| `src/kit` | tokens, mount contract, paper, motion, sound, text | port |
| `src/stage` | three.js: cut-outs, puppets, book, camera, effects | kit, port |
| `src/art` | every drawing and how it moves, by content id | nothing |
| `src/board` | a field of hexes: ground, figures, labels, slips, marks of a choice, pointing | port, kit, stage, art |
| `src/people` | who obeys and why, the difference between two legions, how many, and the tabs of the legion's two pages: shared by the screens that deal with stacks; who somebody is, what ails them and what they did | port, kit, art |
| `src/places` | pieces of the world that several screens show: the fire, the gate of the dead with its linen, the shut book, the eye that looks up at them | port, kit, stage, art |
| `src/band` | goods with their numbers, how full the backs are, what a peddler wants and would take, what a contract would bring, what a pointer carries, where a fight leads: shared by the screens that show what is carried | port, kit, art |
| `src/screens/*` | one screen each | port, kit, stage, art, board, people, places, band. **Never another screen** |
| `src/fixture`, `src/remote` | the two clients: recorded pages and a toy fight; a real server | port |
| `src/shell` | navigation and page turn; `main.ts` picks the client | everything |

Each folder is a TypeScript project, so a forbidden import does not compile.
Screens show and never decide: no rule, formula or guess. Ask `client.preview`.

## Add

- **A screen:** copy a small one in `src/screens`, export `mount = defineScreen(css, run)`. Read with `client.read`, leave
  with `emit({ type: 'go', place })`, register cleaning with `onLeave` or `signal`, and say last whether it is the `cover`, a page
  of the `camp` or a `land`. The folder's name is its place: shell and builds find it. Only the type check wants a line, in
  `tsconfig.json`. Its page and commands join `Views` and `Commands` from a file of their own in `src/port`. One that is put together from several pages joins `Composed` instead. A place such as `hero/person-3` opens `hero` with `of` set to what follows the slash.
- **A figure:** one file in `src/art/figures` and one entry in `figures.ts`; a kind without one throws. Group the drawing with `part(name, pin, z)`: each
  part becomes a card with thickness, turning at its pin. Draw it looking right, feet at y = 495 of 520.
- **A rim, blur or shadow on a picture:** `rimmed`, `blurred` or `shaded` from `art/draw.ts`. A CSS filter around anything that
  moves is worked out again in every frame.
- **A people:** a body in `src/art/figures`, an entry in `peoples` of `figures.ts` and a home in `species.ts`. The body takes the weapon
  in hand; for human arms `arms.ts` draws it. The kind alone is one body of a stack, with the weapon it was born with;
  `armed(species, weapon)` is a hero, and `dressed(species, worn)` draws it in everything it wears. `wears` says where things sit.
- **A wild people:** besides that, what its feet leave behind, in `traces.ts`.
- **A thing on the land:** a drawing for each state it can be in, in `land.ts`, by the name of the state. One without a drawing throws.
- **An item:** its picture in `src/art/items` and a line in `items.ts`. A weapon is drawn once, upright around the grip, for hand and shelf.
- **A piece of gear for a whole stack, or a path:** a drawing of 240 x 240 in `outfits.ts`; paths that do alike share one. Without one the page throws.
- **A good:** one entry of 240 x 240 in `goods.ts`. A pack is a picture in `packs.ts` with the places where goods show on it; where a body wears it
  is `pack` in its `wears`. Something else that is borne hangs on a puppet's `hook`.
  A level of burden that makes a pack larger is a line in `sizes`; how one looks on the ground is `pilePicture`.
- **A peddler:** a face, a hat and colours in `peddlers.ts`, by name. A name without them borrows somebody's.
- **An attribute:** one record in `attributes.ts`: seal, inks, wood of its arm, and who moves when a point goes in.
- **A tree node:** an emblem and its rank in `nodes.ts`. Without them it is a plain leaf.
- **A land or an hour:** `places.ts`, chosen by the words of a contract's title, the same on the board and in the fight.
- **A screen with a board:** put `boardCss` before its own styles, add the layers it wants to a `Stage`, and give `Pointing` a `Hand`. `Framing` keeps
  those who stand on it large, on a field of any size. Marks and pieces
  make room by themselves, and shadows follow the camera: 640 hexes are 14 draw calls.
- **A ground, status or element:** an entry in `grounds.ts`, `icons.ts` or `effects.ts` (ink in `kit/tokens.ts`).
- **A skill:** an icon in `icons.ts` and how it is performed in `skills.ts`. Without them it follows its tags.
- **A rung of rarity:** one record in `altar.ts`: its place, its inks and the light behind the linen.
- **An effect:** a method in `stage/vfx.ts`, called from `screens/battle/director.ts`, which has one entry per port event.
- **A language:** one table with the keys of `kit/en.ts`, added in `locale.ts`. The fonts cover Vietnamese.
- **A server:** a function that returns a `GameClient`, chosen in `shell/main.ts`. `BattleEvent.beat` groups what happens at once.

## Good to know

- **What comes first after a fight, a rest or a night** is asked in one place, `placeAfter` in `people/bond.ts`: a farewell, a captive, then what
  was found or where the tale stands. `lastRites` is the part of it about the dead; the camp, the reward and the land ask it before they open.
- **Told once:** what a fight cost is remembered by the save and the number of the fight (`lastFight` in `people/farewell.ts`), a captive by
  who it was. Both stay in the browser. Who has had a farewell is kept by the rules.
- **Shared styles meet.** `peopleCss` and `bandCss` stand before a screen's own, so short names such as `.left`, `.gone`, `.fell` or
  `.things` are taken. Names of one's own, or the screen's class before them, save an hour.
- **A disabled button loses the focus**, and the page hears no key after that. Focus the `main` of the page, with `tabindex="-1"`, before it goes.
- **Leaving while a page opens:** after the last `await`, ask `signal.aborted` before anything starts.
- **A moment that can be skipped** sets `stage.clock.hurry`, and `1` again at its end. What is held by hand, like the screw of the press, goes
  by the time of a frame and not by the clock of the stage.
- **Ask the refusal too.** `client.preview` also refuses for want of souls; that is no answer to what the thing would do.

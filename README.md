[![make.fun](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600)
[![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/alina-dev626/emberdeep-deckbuilder/rank.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600)
[![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/alina-dev626/emberdeep-deckbuilder/reward.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600)

# Emberdeep

A roguelike deckbuilder: carry the last lantern down nine floors of hungry
dark, draft a deck from the cards you win, read every enemy's telegraphed
intent, claim relics from elites — and slay the Hollow King.

## Play

The game is plain static files under `game/` with no build step and no
network requests. Serve that folder with any static HTTP server, or use
the bundled one (Node 22+):

```sh
node serve.ts
# then open http://localhost:8080
```

## How it plays

- **Battle:** each turn draw 5 cards and gain 3 Energy. Click a card to
  play it; attack cards ask for a target when several enemies stand.
  Unplayed cards are discarded, and the discard pile is shuffled back in
  when the draw pile empties.
- **Intents:** the badge above each enemy is its exact next move — damage
  (already counting Strength and Vulnerable), Block, buffs, debuffs,
  summons, or a charged heavy attack. Plan your Block around it.
- **Deckbuilding:** after each victory draft 1 of 3 cards or skip. There
  are 34 draftable cards across Attack / Skill / Power, with poison,
  Block-scaling, Strength, multi-hit and exhaust synergies. Rest sites
  heal or upgrade a card; shops sell cards, relics, healing and removal;
  elites and treasure grant one of 12 relics.
- **The run:** a branching map of 9 floors — battles, elites, rest sites,
  shops, treasure — ending at the Hollow King, who summons guards,
  charges a 23-damage Execution, and enrages below half health. Death
  ends the run; every run shuffles a new map and new drafts.

## Controls

- Mouse: click cards, then click an enemy to target.
- Keyboard: `1`–`9` play the card in that hand slot, `E` (or Space) ends
  the turn, `Esc` cancels targeting.
- Works at phone width (390px) as well as desktop.

## Layout

- `game/` — the game itself: `index.html` plus ES modules under
  `game/src/` (`cards.js`, `enemies.js`, `relics.js`, `combat.js` the
  pure battle engine, `run.js` the map and rewards, `art.js` the
  code-drawn SVG art, `render.js`, `audio.js`, `main.js`, `style.css`).
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to
  the output directory and writes `dossier.json` with the vendored
  `vendor/makefun-game.ts` (the kit's copy, unchanged).
- `screenshots/` — four real renders of the game (battle, map, reward,
  boss), the first being the cover.
- `tests/` — the automated test suite: `node tests/run-tests.mjs` drives
  the combat engine and full simulated runs; `node tests/browser-test.mjs`
  plays the real page in headless Chromium, desktop and 390px phone.

## License

MIT — see `LICENSE`.

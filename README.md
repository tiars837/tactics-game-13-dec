# Emberfall Banner

[![make.fun bounty](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/tiars837/tactics-game-13-dec/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/tiars837/tactics-game-13-dec/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)

A turn-based tactics game built for the make.fun bounty
**best-turn-based-tactics-game-20261213-1600**.

Five heroes — knight, rider, archer, mage and cleric — fight through three
missions against ash-raiders: a meadow ambush, a contested river ford, and an
assault on the ruined fort where Warchief Brakka holds the Ashen Standard.

- **Initiative turns** shown on a ribbon above the board; units act in speed order.
- **Movement and weapon ranges** over terrain that matters: forest and fort
  cover, hill high ground, bridges, ash fields.
- **Damage forecasts** before every strike — damage, hit chance, crit, ember
  splash and the counter — and misses that explain themselves in the log.
- **Abilities that combine**: Shieldwall, Ember Charge, Longshot, Ember Nova, Mend.
- Enemy AI that weighs cover, kills, wounded prey and counters.
- Heroes level up and carry wounds between missions. Seeded battles via `?seed=`.

## Play

Serve `game/` with any static HTTP server and open `index.html`, for example:

```sh
npx serve game
```

No build step, no network requests: every script, style and sound (synthesised
with WebAudio) ships inside `game/`.

## Hand-in

`node main.ts` copies `game/` and `screenshots/` to `/output` (or
`$MAKEFUN_OUTPUT_DIR`) and writes `dossier.json` with the kit's
`vendor/makefun-game.ts`.

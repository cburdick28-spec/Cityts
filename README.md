# Mayor for Sale

**Play it: https://mayor-for-sale.vercel.app**

You run Port Lenient. People walk into your office with terrible ideas and envelopes. Say yes and you get paid. Then look out of the window, because the city keeps the receipts.

A satirical 3D city game for the browser. Next.js, Tailwind and Three.js. No database, no accounts, no downloaded models or sounds: every building, face and noise is made in code.

## How it plays

1. **Desk.** Three or four visitors a month. Take the deal, refuse, haggle, or record them for blackmail. Honest projects can be funded properly or done on the cheap while you pocket the difference.
2. **After hours.** Two moves: shred evidence, plant it on your rival, confess, patch up a district, hand out hams, or skim the budget.
3. **The Lenient Ledger.** The front page shows what your deals led to. Tap a story to fly there.
4. **Elections.** Every 12 months, seven districts vote on what you did to them. Win four, twice.

Seven endings: prison, yacht, voted out, bankrupt, beloved crook, president, actually honest.

Read what visitors say. Some of them are wearing a wire.

## The city

It starts half gray. Good projects rebuild blocks in each district's own style: gables, mansards, courtyards, stepped towers, glass, green roofs and gothic, tilted gold. Bad ones leave casinos, smog, a green river, leaning towers and craters. Neglected districts get grubby, and angry ones protest by the river.

## Run it

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # what Vercel runs
npm run sim      # five bots play 2,000 games and report the balance
npm run preview  # the whole game as one file: dist/index.html
```

## Where things are

| Path | What |
| --- | --- |
| `src/game/content.ts` | Characters, deals, consequences, headlines, endings. Add jokes here. |
| `src/game/engine.ts` | Rules, as one pure function: `act(state, action)` |
| `src/city/buildings.ts` | Every building, made from colored boxes |
| `src/city/city.ts` | Scene, camera, traffic, and matching the city to the game |
| `src/ui/Game.tsx` | All the screens |

Saves live in the browser's local storage, one per device.

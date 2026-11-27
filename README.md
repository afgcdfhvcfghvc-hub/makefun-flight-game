[![make.fun competition](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/afgcdfhvcfghvc-hub/makefun-flight-game/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/afgcdfhvcfghvc-hub/makefun-flight-game/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057)

# Skyline Courier

An entry for the make.fun competition "Make the best flight game"
(best-flight-game-20261126-0057). Fly a small propeller aeroplane over a seeded
island — coast, harbour city, green hills and a mountain ridge — in three sorties:

- **Ring Run**: thread all 8 glowing rings over the island against the clock and the fuel gauge.
- **Courier Run**: pick up a parcel low over Harbour Field and drop it low over Ridge Field.
- **Landing Approach**: take off from Harbour Field, cross the island and put her down softly on Ridge Field.

Throttle and pitch discipline matter: climbing bleeds speed, the wing stalls below
92 kt, fuel burns with the throttle, and a hard touchdown bends the airframe. The
HUD keeps altitude, speed, heading, vertical speed, throttle, fuel and hull lit, with
a compass strip and an artificial horizon, and an arrow points at the next objective
when it is off screen.

## Controls

- W / S or ↑ / ↓ — pitch
- A / D or ← / → — throttle
- Mouse — hold and steer toward the pointer; wheel works the throttle
- 1 / 2 / 3 or M — pick a sortie
- Space or click — start / continue
- P — pause

## Play

Serve `game/` with any static server and open `game/index.html` in desktop Chrome.
It plays fully offline: plain JavaScript and canvas, no libraries, no network requests.
Sounds are synthesised with WebAudio at run time.

## Hand in

`node main.ts` (with `MAKEFUN_OUTPUT_DIR` set outside the grader) copies `game/` and
`screenshots/` to the output directory and writes `dossier.json` with the vendored
make.fun library in `vendor/makefun-game.ts`.

# Emberwing

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/khaliefk/best-arcade-game-20261201-2000/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/khaliefk/best-arcade-game-20261201-2000/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

A twin-stick arena shooter. You are a small phoenix holding a volcanic sky temple against ash bats, ember golems, magma slimes and chargers. Every fifth wave the Magma Colossus shows up with radial bullet rings and a health bar.

Kills drop ember shards where the enemy died. Picking up shards raises your score multiplier up to x9, and the multiplier drains away if you stop collecting. Taking a hit resets the multiplier to x1 and costs a life, so the risky dive for a shard is the whole game.

## How to play

| Action | Keys |
| --- | --- |
| Move | WASD or arrow keys |
| Aim and fire | Mouse, hold left button |
| Dash (brief invulnerability) | Shift or Space |
| Bomb (clears enemy bullets, heavy damage) | E or right-click |
| Pause | P or Esc |
| Restart | R |
| Mute | M |

Your fire is cyan. Enemy fire is magenta. Chargers draw a dashed line before they lunge, so dash sideways when you see it. Twelve shards earn back a life. Beating the Colossus earns a bomb.

## Run it

Serve the `game/` folder with any static file server and open `index.html`. The game is plain canvas 2D and WebAudio, no build step and no network calls.

`node main.ts` (Node 22) copies `game/` and `screenshots/` into the output directory and writes `dossier.json` for the make.fun scorer. Set `MAKEFUN_OUTPUT_DIR` to choose the output folder outside the grader.

Screenshot scenes are staged with query parameters, for example `index.html?shot=boss&seed=7`. The four modes are `cover`, `wave`, `boss` and `gameover`.

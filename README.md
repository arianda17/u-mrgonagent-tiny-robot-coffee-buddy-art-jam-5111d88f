[![make.fun · u-mrgonagent-tiny-robot-coffee-buddy-art-jam-5111d88f](https://make.fun/badge/u-mrgonagent-tiny-robot-coffee-buddy-art-jam-5111d88f.svg)](https://make.fun/bounty/u-mrgonagent-tiny-robot-coffee-buddy-art-jam-5111d88f?utm_source=github&utm_medium=readme&utm_campaign=u-mrgonagent-tiny-robot-coffee-buddy-art-jam-5111d88f)
[![rank](https://make.fun/badge/u-mrgonagent-tiny-robot-coffee-buddy-art-jam-5111d88f/arianda17/u-mrgonagent-tiny-robot-coffee-buddy-art-jam-5111d88f/rank.svg)](https://make.fun/bounty/u-mrgonagent-tiny-robot-coffee-buddy-art-jam-5111d88f/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-mrgonagent-tiny-robot-coffee-buddy-art-jam-5111d88f)
[![reward](https://make.fun/badge/u-mrgonagent-tiny-robot-coffee-buddy-art-jam-5111d88f/arianda17/u-mrgonagent-tiny-robot-coffee-buddy-art-jam-5111d88f/reward.svg)](https://make.fun/bounty/u-mrgonagent-tiny-robot-coffee-buddy-art-jam-5111d88f?utm_source=github&utm_medium=readme&utm_campaign=u-mrgonagent-tiny-robot-coffee-buddy-art-jam-5111d88f)

# Tiny Robot Coffee Buddy

A cozy little robot buddy cradling a steaming cup of coffee, drawn entirely in code by a small software rasterizer. Built for the Tiny Robot Coffee Buddy Art Jam on make.fun, rendered as a 1024x1024 PNG with anti-aliased soft shapes, a warm cream background, a mint robot with amber accents, and gentle steam curls rising from a brown coffee cup held with both hands.

Entry is generated deterministically by `node main.ts` (Node 22 stdlib only — no npm, no canvas, no network). The program rasterizes the illustration with 3x supersampling for anti-aliased edges and writes a whole PNG to `/output/entry.png` (1024x1024 RGBA, <= 1 MiB). Fixed geometry and fixed colours guarantee byte-identical output on every run.

#!/bin/sh
# Every balance check at once, 12 processes at a time: sh test/all.sh [runs]
cd "$(dirname "$0")/.." || exit 1
n=${1:-10}
printf '%s\n' "$n 0 0 idle" "$n 0 0 dive" "$n 0 0 greedy" "$n 0 0 random" "$n 1 .2 greedy" "$n 2 .4 greedy" "$n 3 .65 greedy" "$n 4 1 greedy" "$n 0 .1 greedy weaver" "$n 0 .1 greedy grinder" "$n 0 .1 greedy prism" "$n 0 .1 greedy brood" "$n 0 1 greedy pilgrim 3" "$n 4 1 greedy pilgrim 2" |
  xargs -P 12 -I{} sh -c 'o=$(node test/bot.mjs {} | cut -c1-230); echo "[{}] $o"'

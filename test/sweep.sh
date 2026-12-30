#!/bin/sh
# Compare balance sets: sh test/sweep.sh runs '{rock:5}' '{rock:6}' ...
cd "$(dirname "$0")/.." || exit 1
n=$1; shift
for b in "$@"; do for q in "0 0 dive" "0 0 greedy" "0 0 random" "2 .4 greedy" "4 1 greedy"; do printf '%s|%s\n' "$b" "$n $q"; done; done |
  xargs -P 8 -d '\n' -I{} sh -c 'x="{}"; b="${x%%|*}"; a="${x#*|}"; echo "$b [$a] $(BAL="$b" node test/bot.mjs $a | head -1 | sed "s/wins at .* depth/depth/" | cut -c1-190)"' | sort

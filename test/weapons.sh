#!/bin/sh
# All weapons at once: sh test/weapons.sh
cd "$(dirname "$0")/.." || exit 1
printf "%s\n" cannon spiral bomb bolt saw rail swarm beam | xargs -P 8 -I{} node test/weapons.mjs {}

#!/bin/sh
# Every planet challenge, on every planet at the workshop level a player has there: sh test/goals.sh [runs]
cd "$(dirname "$0")/.." || exit 1
for g in thrift quiet graves solo bare gas fast close nests clean burn press; do for p in "0 0" "0 .3" "1 .2" "2 .4" "3 .65" "4 1" "4 1 1"; do
  case "$g $p" in burn\ 3*|press\ 4\ 1\ 1) ;; burn*|press*|*"4 1 1") continue ;; esac; echo "${1:-16} $g $p"; done; done | xargs -P 16 -I{} sh -c 'node test/goals.mjs {}' | sort

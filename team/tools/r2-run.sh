#!/bin/bash
set -eu
run_case(){
  echo "$(date -Iseconds) $1"
  node team/tools/r2-browser.mjs "team/tools/$2.mjs" --gpu --url "$3" > "team/reports/$1.log" 2>&1
}
run_case T6-moves t6-motion "http://127.0.0.1:5189/?test&q=high"
run_case T6-before t6-old 'http://127.0.0.1:5190/?test&q=high'
echo "$(date -Iseconds) net"
GAME_URL='http://127.0.0.1:5189/?test&q=low&res=0.65&fixedres' node team/tools/t6-net.mjs >team/reports/T6-network.log 2>&1
for q in high low; do
run_case "T7-$q" t7 "http://127.0.0.1:5189/?test&q=$q&autoRes=false&fixedres&res=1"
done
run_case T8 t8 'http://127.0.0.1:5189/?test&q=high'

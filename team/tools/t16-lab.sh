#!/bin/bash
taskset -c 8,9 node team/tools/t16-driver.mjs team/tools/t16-$1.mjs --gpu --size 730x540 --url http://localhost:5173/team/tools/t16-lab.html?$2 >team/reports/T16-$1-lab.log 2>&1

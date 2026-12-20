#!/bin/bash
taskset -c 8,9,10 node team/tools/t16-driver.mjs team/tools/t16-$1.mjs --gpu --size 730x540 --url 'http://localhost:5173/?test&q=low&res=0.6&t=12' >"team/reports/T16-$1.log" 2>&1

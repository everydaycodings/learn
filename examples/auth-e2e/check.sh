#!/bin/sh
# Checks the end-to-end authentication lessons' listings against real libraries.
# Each line of sets.txt is "<lesson dir under content/lessons/computer-science/authentication> <set>".
# The lesson's code/<set>.ts and code/<set>.py are copied into node/src and python/app, then
# node/test/<set>.test.ts and python/tests/test_<set>.py run against them. Results go to code/<set>.verified.json.
# Needs network on first run (npm install, pip install). Not part of npm test or CI.
# Run: sh examples/auth-e2e/check.sh [set...]
set -u
cd "$(dirname "$0")"; E=$(pwd); ROOT=$(cd ../.. && pwd); L=$ROOT/content/lessons/computer-science/authentication
[ -d node/node_modules ] || (cd node && npm install --no-audit --no-fund --silent) || { echo "FAIL npm install"; exit 1; }
[ -x python/.venv/bin/python ] || { python3 -m venv python/.venv && python/.venv/bin/pip install -q -r python/requirements.txt; } || { echo "FAIL pip install"; exit 1; }
mkdir -p node/src python/app; touch python/app/__init__.py
bad=0
while read -r dir set; do
  [ -z "$dir" ] && continue
  [ $# -gt 0 ] && ! echo " $* " | grep -q " $set " && continue
  cp "$L/$dir/code/$set.ts" node/src/ && cp "$L/$dir/code/$set.py" python/app/ || { echo "FAIL $set: missing listing"; bad=1; continue; }
  ts=false; py=false
  (cd node && node --test "test/$set.test.ts") > /tmp/e2e-$set-ts.log 2>&1 && ts=true
  (cd python && .venv/bin/python -m pytest -q "tests/test_$set.py") > /tmp/e2e-$set-py.log 2>&1 && py=true
  printf '{"ts":%s,"python":%s}\n' $ts $py > "$L/$dir/code/$set.verified.json"
  if [ $ts = true ] && [ $py = true ]; then echo "ok    $set"; else
    bad=1; echo "FAIL  $set ts=$ts python=$py"
    [ $ts = false ] && tail -15 /tmp/e2e-$set-ts.log | cut -c1-200
    [ $py = false ] && tail -15 /tmp/e2e-$set-py.log | cut -c1-200
  fi
done < sets.txt
exit $bad

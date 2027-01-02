set -u
cd "$(git rev-parse --show-toplevel)"
npm install --no-save --ignore-scripts --package-lock=false playwright@1.57.0 >/dev/null 2>&1
npx playwright install --with-deps chromium firefox webkit >/tmp/pw.log 2>&1 || tail -5 /tmp/pw.log
mkdir -p out
for e in chromium firefox webkit; do (timeout 240 node .scratch/check.mjs $e > out/$e.log 2>&1) & done
wait
cat out/*.log
rm -rf node_modules

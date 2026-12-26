set -eux
SUEDE_SITE=skills node scripts/build-vercel.mjs
mkdir -p out /tmp/pw && cp .scratch/shots.mjs /tmp/pw/ && (cd /tmp/pw && npm init -y >/dev/null && npm install --ignore-scripts playwright@1.57.0 && npx playwright install --with-deps chromium)
(cd dist/out && python3 -m http.server 8125 >/dev/null 2>&1 &) ; sleep 2
ln -sfn "$PWD/out" /tmp/pw/out
(cd /tmp/pw && timeout 200 node shots.mjs | tee out/log.txt)

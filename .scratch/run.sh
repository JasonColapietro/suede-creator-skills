set -eux
mkdir -p ~/.fonts out && cp .scratch/fonts/* ~/.fonts/ && fc-cache -f
mkdir -p /tmp/pw && cp .scratch/check.mjs /tmp/pw/ && (cd /tmp/pw && npm init -y >/dev/null && npm install --ignore-scripts playwright@1.57.0 && npx playwright install --with-deps chromium)
(cd .scratch && python3 -m http.server 8123 >/dev/null 2>&1 &) ; sleep 2
ln -sfn "$PWD/out" /tmp/pw/out
(cd /tmp/pw && timeout 200 node check.mjs)

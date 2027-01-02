set -eux
mkdir -p ~/.fonts ~/.config/fontconfig out && cp .scratch/fonts/* ~/.fonts/
cat > ~/.config/fontconfig/fonts.conf <<'X'
<?xml version="1.0"?><!DOCTYPE fontconfig SYSTEM "fonts.dtd"><fontconfig>
<match target="pattern"><test name="family"><string>system-ui</string></test><edit name="family" mode="assign" binding="strong"><string>Inter</string></edit></match>
<match target="pattern"><test name="family"><string>sans-serif</string></test><edit name="family" mode="prepend" binding="strong"><string>Inter</string></edit></match>
</fontconfig>
X
fc-cache -f
mkdir -p /tmp/pw && (cd /tmp/pw && npm init -y >/dev/null && npm install --ignore-scripts playwright@1.57.0 && npx playwright install --with-deps chromium)
export NODE_PATH=/tmp/pw/node_modules
ln -s /tmp/pw/node_modules .scratch/node_modules
for v in .scratch/site/*/; do PASS_MD=.scratch/dashboard-pass.md node .scratch/check.mjs "$v" "$(basename "$v")" out || echo "CRASH $v" >> out/crash.txt; done
rm .scratch/node_modules

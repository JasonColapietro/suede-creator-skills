set -eux
mkdir -p ~/.fonts ~/.config/fontconfig out && cp .scratch/fonts/* ~/.fonts/
cat > ~/.config/fontconfig/fonts.conf <<'X'
<?xml version="1.0"?><!DOCTYPE fontconfig SYSTEM "fonts.dtd"><fontconfig>
<match target="pattern"><test name="family"><string>system-ui</string></test><edit name="family" mode="assign" binding="strong"><string>Inter</string></edit></match>
<match target="pattern"><test name="family"><string>sans-serif</string></test><edit name="family" mode="prepend" binding="strong"><string>Inter</string></edit></match>
</fontconfig>
X
fc-cache -f
python3 -m venv /tmp/v && /tmp/v/bin/pip -q install fonttools brotli && PATH=/tmp/v/bin:$PATH node scripts/build-readme-art.mjs
node scripts/build-book-pdf.mjs
mkdir -p /tmp/pw && cp .scratch/*.mjs /tmp/pw/ && (cd /tmp/pw && npm init -y >/dev/null && npm install --ignore-scripts playwright@1.57.0 && npx playwright install --with-deps chromium)
(cp -r docs /tmp/docsroot; cd .scratch && python3 -m http.server 8123 >/dev/null 2>&1 &) ; (cd docs && python3 -m http.server 8124 >/dev/null 2>&1 &) ; sleep 2
ln -sfn "$PWD/out" /tmp/pw/out
(cd /tmp/pw && timeout 200 node check.mjs && timeout 100 node pages.mjs)

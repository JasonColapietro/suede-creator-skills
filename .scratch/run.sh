set -eux
rm -rf out; mkdir out
SUEDE_SITE=skills node scripts/build-vercel.mjs
cp .scratch/frame.html .scratch/preview.html dist/out/
(cd dist/out && python3 -m http.server 8123 >/dev/null 2>&1) & sleep 2
C="google-chrome --headless=new --no-sandbox --hide-scrollbars --virtual-time-budget=6000"
B=http://localhost:8123
$C --window-size=1280,2400 --screenshot=out/new-1280.png $B/skills/suede-design-guides.html
$C --force-device-scale-factor=2 --window-size=500,2600 --screenshot=out/new-390.png "$B/frame.html?w=390&h=2600&src=/skills/suede-design-guides.html"
$C --window-size=1280,2400 --screenshot=out/pv-1280.png $B/preview.html
$C --window-size=500,6600 --screenshot=out/pv-390.png "$B/frame.html?w=390&h=6600&src=/preview.html"

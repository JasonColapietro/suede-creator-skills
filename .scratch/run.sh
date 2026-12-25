set -eux
rm -rf out; mkdir out
SUEDE_SITE=skills node scripts/build-vercel.mjs
cp .scratch/frame.html .scratch/preview.html dist/out/
(cd dist/out && python3 -m http.server 8123 >/dev/null 2>&1) & sleep 2
C="google-chrome --headless=new --no-sandbox --hide-scrollbars --virtual-time-budget=6000"
B=http://localhost:8123
for p in suede-design-guides suede-unslop-ui; do
 $C --window-size=1280,3900 --screenshot=out/$p-1280.png $B/skills/$p.html
 $C --window-size=500,6600 --screenshot=out/$p-390.png "$B/frame.html?w=390&h=6600&src=/skills/$p.html"
 $C --window-size=500,1000 --dump-dom "$B/frame.html?w=390&src=/skills/$p.html" 2>/dev/null | grep -o 'MEASURE{.*END' | cut -c1-60 >> out/m.txt
 $C --window-size=500,1000 --dump-dom "$B/frame.html?w=320&src=/skills/$p.html" 2>/dev/null | grep -o 'MEASURE{.*END' | cut -c1-60 >> out/m.txt
done
$C --window-size=1280,900 --screenshot=out/top-1280.png $B/skills/suede-design-guides.html
$C --force-device-scale-factor=2 --window-size=500,844 --screenshot=out/top-390.png "$B/frame.html?w=390&h=844&src=/skills/suede-design-guides.html"
$C --window-size=1280,900 --screenshot=out/pv-1280.png $B/preview.html
$C --window-size=500,844 --screenshot=out/pv-390.png "$B/frame.html?w=390&h=844&src=/preview.html"

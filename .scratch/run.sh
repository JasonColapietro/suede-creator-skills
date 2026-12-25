set -eux
mkdir -p ~/.fonts ~/.config/fontconfig && cp .scratch/fonts/* ~/.fonts/
cat > ~/.config/fontconfig/fonts.conf <<'X'
<?xml version="1.0"?><!DOCTYPE fontconfig SYSTEM "fonts.dtd"><fontconfig>
<match target="pattern"><test name="family"><string>system-ui</string></test><edit name="family" mode="assign" binding="strong"><string>Inter</string></edit></match>
<match target="pattern"><test name="family"><string>sans-serif</string></test><edit name="family" mode="prepend" binding="strong"><string>Inter</string></edit></match>
</fontconfig>
X
fc-cache -f; fc-match system-ui; fc-match sans-serif
node scripts/build-book-pdf.mjs
python3 -m http.server 8123 >/dev/null 2>&1 & sleep 2
C="google-chrome --headless=new --no-sandbox --hide-scrollbars --virtual-time-budget=6000"
B=http://localhost:8123
mkdir -p out
for v in before after; do for w in 320 390 671 672 1280 1600; do
 $C --window-size=$((w>500?w:500)),1000 --dump-dom "$B/.scratch/frame.html?w=$w&src=/.scratch/trial/$v/index.html" 2>/dev/null | grep -o 'MEASURE.*END' | sed "s/^/$v $w /" >> out/measure.txt
done
$C --window-size=1280,760 --screenshot=out/$v-1280.png "$B/.scratch/trial/$v/index.html"
$C --window-size=500,900 --screenshot=out/$v-390.png "$B/.scratch/frame.html?w=390&h=900&src=/.scratch/trial/$v/index.html"
done
P=/docs/skills/suede-design-guides.html
$C --window-size=1280,3400 --screenshot=out/page-1280.png "$B$P"
$C --window-size=500,5200 --screenshot=out/page-390.png "$B/.scratch/frame.html?w=390&h=5200&src=$P"
$C --window-size=500,1000 --dump-dom "$B/.scratch/frame.html?w=390&src=$P" 2>/dev/null | grep -o 'MEASURE.*END' | cut -c1-60 >> out/measure.txt
$C --window-size=500,1400 --screenshot=out/catalog-390.png "$B/.scratch/frame.html?w=390&h=1400&y=1500&src=/docs/skills/index.html"
$C --window-size=1200,1500 --screenshot=out/pack-map.png "$B/docs/assets/readme/pack-map.svg"
$C --window-size=1200,400 --screenshot=out/hero.png "$B/docs/assets/readme/hero.svg"
$C --window-size=1200,480 --screenshot=out/how.png "$B/docs/assets/readme/how-it-works.svg"

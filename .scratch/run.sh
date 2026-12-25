set -eux
rm -rf out; mkdir out
python3 -m http.server 8123 >/dev/null 2>&1 & sleep 2
C="google-chrome --headless=new --no-sandbox --hide-scrollbars --virtual-time-budget=6000"
B=http://localhost:8123
$C --window-size=500,7000 --screenshot=out/p390.png "$B/.scratch/frame.html?w=390&h=7000&src=/.scratch/preview.html"
$C --window-size=500,1000 --dump-dom "$B/.scratch/frame.html?w=390&src=/.scratch/preview.html" 2>/dev/null | grep -o 'MEASURE{.*END' | cut -c1-60 > out/m.txt

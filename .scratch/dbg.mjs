import * as pw from "playwright";
for (const e of ["webkit", "chromium"]) {
  const b = await pw[e].launch();
  const V = {
    asIs: [".m{transition:opacity 140ms,visibility 0s}.m.c{opacity:0;visibility:hidden;pointer-events:none;transition:opacity 100ms,visibility 0s 100ms}", ""],
    noVis: [".m{transition:opacity 140ms}.m.c{opacity:0;transition:opacity 100ms}", ""],
    slow: [".m{transition:opacity 400ms,visibility 0s}.m.c{opacity:0;visibility:hidden;transition:opacity 400ms,visibility 0s 400ms}", ""],
    vis140: [".m{transition:opacity 400ms,visibility 400ms}.m.c{opacity:0;visibility:hidden}", ""],
    child: [".m{transition:opacity 400ms,visibility 0s}.m.c{opacity:0;visibility:hidden;transition:opacity 400ms,visibility 0s 400ms}", "<button>x</button>"],
  };
  for (const [name, [css, kid]] of Object.entries(V)) {
    const p = await b.newPage(); await p.setContent(`<style>.m{width:300px;height:300px;background:red}${css}</style><div class="m c" id=m>${kid}</div>`);
    const s = await p.evaluate(async () => { const run = async () => { const out = []; const t = performance.now(); while (performance.now() - t < 520) { await new Promise((r) => requestAnimationFrame(r)); out.push(`${Math.round(performance.now() - t)}:${(+getComputedStyle(m).opacity).toFixed(2)}${getComputedStyle(m).visibility[0]}`); } return out.filter((_, i) => i % 3 === 0).join(" "); }; await new Promise((r) => setTimeout(r, 200)); m.className = "m"; const a = await run(); m.className = "m c"; return [a, await run()]; });
    console.log(e, name, "\n  open ", s[0], "\n  close", s[1]); await p.close();
  }
  await b.close();
}

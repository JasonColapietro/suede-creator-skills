// The homepage owns the history. Mirror only its three newest text entries,
// leaving artwork, element IDs and the full archive on the homepage.
export function syncCatalogLog(home, catalog) {
  const version = home.match(/class="clog-fresh[^"]*">Version ([^ ]+)/)?.[1];
  const items = [...home.matchAll(/<li class="clog-item"([^>]*)>([\s\S]*?)<\/li>/g)].slice(0, 3);
  if (!version || !items.length) throw new Error('Missing homepage release version or changelog');
  const status = items[0][1].match(/data-status="(prepared|released)"/)?.[1] ?? 'released';
  const date = items[0][2].match(/class="clog-date">([\d-]+)</)?.[1];
  if (!date) throw new Error('Missing homepage changelog date');

  const entries = items.map(([, , body]) => {
    const meta = body.match(/<p class="clog-meta">[\s\S]*?<\/p>/)?.[0];
    const title = body.match(/<h3 class="clog-title">[\s\S]*?<\/h3>/)?.[0];
    const detail = body.match(/<p class="clog-detail">[\s\S]*?<\/p>/)?.[0];
    if (!meta || !title || !detail) throw new Error('Incomplete homepage changelog entry');
    const text = detail.replace(/href="(?![a-z]+:|\/)/gi, 'href="../');
    return ['        <li>', '          ' + meta, '          ' + title, '          ' + text, '        </li>'].join('\n');
  }).join('\n');

  function update(pattern, render) {
    if (!pattern.test(catalog)) throw new Error('Missing catalog changelog markup: ' + pattern);
    catalog = catalog.replace(pattern, render);
  }
  update(/(<a id="hero-shiplog"[^>]*href=")[^"]+"/, (_, start) => start + '../#changelog"');
  update(/(<a class="clog-more" href=")[^"]+"/, (_, start) => start + '../#changelog"');
  update(/<p class="clog-fresh">[^<]*<\/p>/, () => `<p class="clog-fresh">Version ${version} ${status} ${date}</p>`);
  update(/<ol class="clog reveal">[\s\S]*?<\/ol>/, () => `<ol class="clog reveal">\n${entries}\n      </ol>`);
  return catalog;
}

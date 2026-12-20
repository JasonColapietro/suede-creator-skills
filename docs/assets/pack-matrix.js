(() => {
  const matrix = document.querySelector("[data-pack-matrix]");
  if (!matrix) return;

  const rows = document.querySelectorAll(".spec .row");
  const tiles = document.createDocumentFragment();
  for (const row of rows) {
    const tile = document.createElement("span");
    tile.className = "pack-tile";
    tile.dataset.specialty = row.closest(".spec").id.replace(/^spec-/, "");
    tiles.append(tile);
  }

  matrix.replaceChildren(tiles);
  for (const total of document.querySelectorAll("[data-pack-total]")) {
    total.textContent = String(rows.length);
  }
})();

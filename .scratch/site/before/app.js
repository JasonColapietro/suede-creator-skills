const menuButton = document.querySelector("#filter-button");
const menu = document.querySelector("#filter-menu");
menuButton.addEventListener("click", () => {
  menu.hidden = !menu.hidden;
  menuButton.setAttribute("aria-expanded", String(!menu.hidden));
});
document.querySelector("#orders").addEventListener("click", (event) => {
  if (event.target.matches("button")) event.target.closest("li").remove();
});
document.querySelector("#charge").addEventListener("click", (event) => {
  event.target.hidden = true;
  document.querySelector("#paid").hidden = false;
});

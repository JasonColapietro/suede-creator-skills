const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");

// Motion timing lives in styles.css (:root). --motion-time must be in ms.
function motionTiming() {
  const root = getComputedStyle(document.documentElement);
  return {
    duration: parseFloat(root.getPropertyValue("--motion-time")),
    easing: root.getPropertyValue("--motion-ease").trim(),
  };
}

// Filter menu: styles.css does the movement.
const menuButton = document.querySelector("#filter-button");
const menu = document.querySelector("#filter-menu");
menuButton.addEventListener("click", () => {
  menu.hidden = !menu.hidden;
  menu.inert = menu.hidden; // no focus or clicks while it fades out
  menuButton.setAttribute("aria-expanded", String(!menu.hidden));
});

// Orders: the finished one slides out while everything below closes the gap.
const list = document.querySelector("#orders");
list.addEventListener("click", (event) => {
  if (event.target.matches("button")) removeOrder(event.target.closest("li"));
});

function removeOrder(order) {
  const rows = [...list.querySelectorAll("li:not([inert])")];
  const index = rows.indexOf(order);
  if (index === -1) return; // already leaving
  const nextRow = rows[index + 1] ?? rows[index - 1];
  const nextFocus = nextRow?.querySelector("button") ?? document.querySelector("#orders-title");
  const hadFocus = order.contains(document.activeElement);

  if (reduceMotion.matches) {
    order.remove();
    if (hadFocus) nextFocus.focus();
    return;
  }

  // Measure where things are on screen now, even if they are still sliding.
  const around = [...list.parentElement.children].filter((element) => element !== list);
  const movers = [...rows.filter((row) => row !== order), ...around];
  const before = new Map(movers.map((element) => [element, element.getBoundingClientRect().top]));
  const start = order.getBoundingClientRect();
  for (const element of [order, ...movers]) {
    element.getAnimations().forEach((animation) => animation.cancel());
  }

  // Take the order out of the layout but keep it where it was.
  order.inert = true;
  Object.assign(order.style, { position: "absolute", left: "0", width: `${start.width}px` });
  if (hadFocus) nextFocus.focus();
  order.style.top = `${start.top - list.getBoundingClientRect().top}px`;

  const timing = motionTiming();
  const shifts = movers.map((element) => before.get(element) - element.getBoundingClientRect().top);
  movers.forEach((element, i) => {
    if (shifts[i]) element.animate({ translate: [`0 ${shifts[i]}px`, "0 0"] }, timing);
  });
  order.animate(
    { opacity: [1, 0], translate: ["0 0", "24px 0"] },
    { ...timing, fill: "forwards" },
  ).onfinish = () => order.remove();
}

// Payment: the message shows at once; the designer's animation joins it.
document.querySelector("#charge").addEventListener("click", (event) => {
  event.target.hidden = true;
  document.querySelector("#paid").hidden = false;
  document.querySelector("#paid p").focus();
  playSuccess(document.querySelector("#success")).catch(console.error);
}, { once: true });

async function playSuccess(container) {
  const [{ default: lottie }, animationData] = await Promise.all([
    import("./vendor/lottie_light.js"),
    fetch(new URL("assets/success.json", import.meta.url)).then((response) => response.json()),
  ]);
  const reduce = reduceMotion.matches;
  const player = lottie.loadAnimation({
    container,
    animationData,
    renderer: "svg",
    loop: false,
    autoplay: !reduce,
  });
  if (reduce) player.goToAndStop(player.totalFrames - 1, true);
}

// Delivery diagram: bakery, line, courier, line, customer, once, when in view.
function animateDiagram(diagram) {
  if (reduceMotion.matches) return;
  const [bakery, courier, customer] = diagram.querySelectorAll(".node");
  const [toCourier, toCustomer] = diagram.querySelectorAll(".line");
  const fade = { opacity: [0, 1] };
  const draw = { strokeDasharray: ["1 1", "1 1"], strokeDashoffset: [1, 0] };
  const { duration, easing } = motionTiming();
  const steps = [[bakery, fade], [toCourier, draw], [courier, fade], [toCustomer, draw], [customer, fade]]
    .map(([part, keyframes], i) => {
      const step = part.animate(keyframes, { duration, easing, delay: i * duration, fill: "backwards" });
      step.pause();
      return step;
    });
  new IntersectionObserver((entries, observer) => {
    if (!entries.some((entry) => entry.isIntersecting)) return;
    observer.disconnect();
    steps.forEach((step) => step.play());
  }, { threshold: 0.5 }).observe(diagram);
  // Printing before scrolling down must not leave the diagram blank.
  addEventListener("beforeprint", () => steps.forEach((step) => step.finish()), { once: true });
}
animateDiagram(document.querySelector("#diagram"));

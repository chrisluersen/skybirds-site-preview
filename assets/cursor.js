/* Skybirds — pointer choreography.
   A lagging ring, a magnetic pull on buttons, a shallow tilt on cards and
   tiers. Everything here is decoration on a page that is complete without it,
   so it returns immediately on touch, on a coarse pointer, and under reduced
   motion — there is no fallback state to maintain. */
(() => {
  const fine = window.matchMedia("(pointer: fine)");
  const hoverable = window.matchMedia("(hover: hover)");
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (!fine.matches || !hoverable.matches || reduce.matches) return;

  const dot = document.createElement("div");
  dot.className = "cursor";
  dot.setAttribute("aria-hidden", "true");
  const ring = document.createElement("div");
  ring.className = "cursor cursor--ring";
  ring.setAttribute("aria-hidden", "true");
  document.body.append(dot, ring);
  document.documentElement.classList.add("has-cursor");

  let mouseX = window.innerWidth / 2;
  let mouseY = window.innerHeight / 2;
  let ringX = mouseX;
  let ringY = mouseY;
  let seen = false;
  let frame = 0;

  const tick = () => {
    frame = 0;
    ringX += (mouseX - ringX) * 0.14;
    ringY += (mouseY - ringY) * 0.14;
    dot.style.transform = `translate3d(${mouseX}px,${mouseY}px,0)`;
    ring.style.transform = `translate3d(${ringX}px,${ringY}px,0)`;
    if (Math.abs(mouseX - ringX) > 0.2 || Math.abs(mouseY - ringY) > 0.2) {
      frame = requestAnimationFrame(tick);
    }
  };

  window.addEventListener(
    "pointermove",
    (event) => {
      mouseX = event.clientX;
      mouseY = event.clientY;
      if (!seen) {
        seen = true;
        dot.style.opacity = "1";
        ring.style.opacity = "1";
      }
      if (!frame) frame = requestAnimationFrame(tick);
    },
    { passive: true },
  );

  window.addEventListener("pointerdown", () => ring.classList.add("is-down"), { passive: true });
  window.addEventListener("pointerup", () => ring.classList.remove("is-down"), { passive: true });

  /* Magnetic buttons: the label leans toward the pointer, at most 5px. */
  const magnet = (element) => {
    let box = null;
    const clamp = (value) => Math.max(-5, Math.min(5, value));
    element.addEventListener(
      "pointerenter",
      () => {
        box = element.getBoundingClientRect();
        element.classList.add("is-magnet");
      },
      { passive: true },
    );
    element.addEventListener(
      "pointermove",
      (event) => {
        if (!box) box = element.getBoundingClientRect();
        const dx = event.clientX - (box.left + box.width / 2);
        const dy = event.clientY - (box.top + box.height / 2);
        element.style.transform = `translate3d(${clamp(dx * 0.12)}px,${clamp(dy * 0.12)}px,0)`;
      },
      { passive: true },
    );
    element.addEventListener(
      "pointerleave",
      () => {
        element.style.transform = "";
        element.classList.remove("is-magnet");
        box = null;
      },
      { passive: true },
    );
  };

  /* Shallow tilt: 3.5 degrees at the corners, never more, never on touch. */
  const tilt = (element) => {
    let box = null;
    element.addEventListener(
      "pointerenter",
      () => {
        box = element.getBoundingClientRect();
        element.classList.add("is-tilt");
      },
      { passive: true },
    );
    element.addEventListener(
      "pointermove",
      (event) => {
        if (!box) box = element.getBoundingClientRect();
        const px = (event.clientX - box.left) / box.width - 0.5;
        const py = (event.clientY - box.top) / box.height - 0.5;
        element.style.transform = `perspective(900px) rotateX(${(-py * 3.5).toFixed(2)}deg) rotateY(${(px * 3.5).toFixed(2)}deg)`;
      },
      { passive: true },
    );
    element.addEventListener(
      "pointerleave",
      () => {
        element.style.transform = "";
        element.classList.remove("is-tilt");
        box = null;
      },
      { passive: true },
    );
  };

  document.querySelectorAll(".btn").forEach(magnet);
  document.querySelectorAll(".card, .tier").forEach(tilt);
})();

/* Skybirds — motion layer.
   Vanilla, no dependencies, no CDN (the CSP is `script-src 'self'`).
   Rules it holds itself to:
     1. Nothing is hidden unless this file has run and set .motion on <html>,
        so a JS failure or a no-JS visitor sees the whole page.
     2. Only transform and opacity animate. No layout, no blur on scroll.
     3. prefers-reduced-motion: reduce returns immediately — no splitting,
        no parallax, no counters, no header movement.
     4. Every listener is passive; scroll work happens inside one rAF. */

(() => {
  const root = document.documentElement;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (reduce.matches) {
    return;
  }

  const CURVE = "cubic-bezier(.22,.61,.2,1)";

  /* ---- 1. word masks on display headings ------------------------------- */
  const splitWords = (el) => {
    const label = el.textContent.replace(/\s+/g, " ").trim();
    if (!label) return;
    el.setAttribute("aria-label", label);
    const words = label.split(" ");
    el.textContent = "";
    words.forEach((word, i) => {
      const outer = document.createElement("span");
      outer.className = "w";
      outer.setAttribute("aria-hidden", "true");
      const inner = document.createElement("span");
      inner.className = "w__i";
      inner.textContent = word;
      inner.style.transitionDelay = `${40 + i * 55}ms`;
      outer.appendChild(inner);
      el.appendChild(outer);
      if (i < words.length - 1) el.appendChild(document.createTextNode(" "));
    });
    el.classList.add("is-split");
  };

  /* ---- 2. reveal targets ----------------------------------------------- */
  const REVEAL = [
    "h2:not(.is-split)",
    ".lead",
    ".eyebrow",
    ".card",
    ".tier",
    ".fact",
    ".step",
    ".note",
    ".deflist > div",
    ".portrait",
    ".actions",
    ".tiers",
    ".facts",
    "form.contact > *",
  ].join(",");

  const stagger = new Map();
  const markUp = (el) => {
    el.classList.add("fx");
    const parent = el.parentElement;
    const n = (stagger.get(parent) || 0) + 1;
    stagger.set(parent, n);
    el.style.setProperty("--i", String(Math.min(n - 1, 5)));
    // Elements already in the first screen animate on load instead of waiting.
    const box = el.getBoundingClientRect();
    if (box.top < window.innerHeight * 0.9) {
      requestAnimationFrame(() => el.classList.add("in"));
    } else {
      el.dataset.waiting = "1";
    }
  };

  const boot = () => {
    const headings = document.querySelectorAll(".hero h1, h2");
    headings.forEach(splitWords);
    // The pinned loop owns its own steps: they must never sit at opacity 0
    // waiting for an observer while the pin also drives their state.
    document
      .querySelectorAll(REVEAL)
      .forEach((el) => {
        if (el.closest(".loop-pin")) return;
        markUp(el);
      });

    const waiting = document.querySelectorAll('[data-waiting="1"]');
    if ("IntersectionObserver" in window) {
      const io = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            entry.target.classList.add("in");
            delete entry.target.dataset.waiting;
            io.unobserve(entry.target);
          });
        },
        { rootMargin: "0px 0px -10% 0px", threshold: 0.12 },
      );
      waiting.forEach((el) => io.observe(el));
    } else {
      waiting.forEach((el) => el.classList.add("in"));
    }

    // Anything the visitor scrolls past instantly — an anchor jump, a fling, a
    // restored scroll position — never intersects the observer, so it would sit
    // at opacity 0 forever. A cheap sweep catches everything above the fold.
    const sweep = () => {
      document.querySelectorAll('[data-waiting="1"]').forEach((el) => {
        if (el.getBoundingClientRect().top < window.innerHeight * 0.95) {
          el.classList.add("in");
          delete el.dataset.waiting;
        }
      });
    };
    window.addEventListener("scroll", sweep, { passive: true });
    window.addEventListener("hashchange", () => setTimeout(sweep, 350), { passive: true });
    setTimeout(sweep, 120);
    setTimeout(sweep, 900);

    // Headline masks land a frame later, so the words have somewhere to travel.
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        document.querySelectorAll(".is-split").forEach((el) => el.classList.add("is-shown"));
      });
    });

    headerBehaviour();
    parallax();
    pinLoop();
  };

  /* ---- 3. no counters, on purpose ------------------------------------- */
  // Prices and altitudes were briefly counted up on entry. A number that
  // reads $1,681 for 400ms before settling on $1,950 is a number a
  // procurement officer screenshots and asks about. Figures fade in with
  // their block and never change value.

  /* ---- 4. sticky header, scroll direction, progress ------------------- */
  const headerBehaviour = () => {
    const header = document.querySelector("header.site");
    if (!header) return;
    const bar = document.createElement("div");
    bar.className = "scrollbar-progress";
    bar.setAttribute("aria-hidden", "true");
    document.body.appendChild(bar);

    let last = window.scrollY;
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        const y = window.scrollY;
        const max = document.documentElement.scrollHeight - window.innerHeight;
        header.classList.toggle("is-stuck", y > 8);
        const nearBottom = max > 0 && y > max - 240;
        if (nearBottom) header.classList.remove("is-hidden");
        else if (y > 320 && y > last + 4) header.classList.add("is-hidden");
        else if (y < last - 4 || y < 160) header.classList.remove("is-hidden");
        bar.style.transform = `scaleX(${max > 0 ? Math.min(1, y / max) : 0})`;
        last = y;
        ticking = false;
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  };

  /* ---- 5. hero parallax (transform only) ------------------------------ */
  const parallax = () => {
    const media = document.querySelector(".hero__video");
    const poster = document.querySelector(".hero--media");
    if (!media && !poster) return;
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        const y = Math.min(window.scrollY, window.innerHeight);
        if (media) media.style.transform = `translate3d(0,${y * 0.12}px,0) scale(1.04)`;
        if (poster) poster.style.setProperty("--hero-shift", `${y * -0.03}px`);
        ticking = false;
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
  };

  /* ---- 6. pinned loop: scroll position wakes each step ----------------- */
  const pinLoop = () => {
    const pin = document.querySelector(".loop-pin");
    if (!pin) return;
    const steps = [...pin.querySelectorAll(".step")];
    if (!steps.length) return;
    let ticking = false;
    const update = () => {
      ticking = false;
      const box = pin.getBoundingClientRect();
      // Progress is measured across the real pinned distance, so the three steps
      // are spread over the whole pin instead of all waking up in its first third.
      const span = box.height - window.innerHeight;
      if (span <= 0) return;
      const progress = Math.min(1, Math.max(0, -box.top / span));
      const index = Math.min(steps.length - 1, Math.floor(progress * steps.length));
      steps.forEach((step, i) => step.classList.toggle("awake", i <= index));
    };
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(update);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    update();
  };

  /* ---- 7. smooth in-page anchors -------------------------------------- */
  document.addEventListener("click", (event) => {
    const link = event.target.closest('a[href^="#"]');
    if (!link) return;
    const id = link.getAttribute("href");
    if (!id || id === "#") return;
    const target = document.querySelector(id);
    if (!target) return;
    event.preventDefault();
    target.scrollIntoView({ behavior: "smooth", block: "start" });
    history.pushState(null, "", id);
    target.setAttribute("tabindex", "-1");
    target.focus({ preventScroll: true });
  });

  try {
    // Set before anything is tagged: every hidden state in style.css is gated
    // on .motion, so flipping it back off restores a fully visible page.
    root.style.setProperty("--fx-curve", CURVE);
    root.classList.add("motion");
    boot();
  } catch (error) {
    root.classList.remove("motion");
    document.querySelectorAll(".fx").forEach((el) => el.classList.add("in"));
  }
})();

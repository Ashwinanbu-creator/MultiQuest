/* MultiQuest landing page: scroll scenes, app window, download button. */
(() => {
  "use strict";

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const ease = (t) => 1 - Math.pow(1 - t, 3);
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------------- App windows ---------------- */
  const tpl = $("#app-window");
  $$("[data-window]").forEach((slot) => {
    slot.appendChild(tpl.content.cloneNode(true));
    slot.setAttribute("aria-hidden", "true"); // a picture of the app, not real controls
  });

  /* Scale each 1200×760 window to fit its box. */
  function fitWindows() {
    $$("[data-fit]").forEach((fit) => {
      const box = fit.parentElement;
      const cs = getComputedStyle(box);
      const w = box.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      let h = box.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
      const inReveal = box.classList.contains("reveal-stage");
      const mobile = window.innerWidth <= 900;
      const maxW = inReveal ? Math.min(w * 0.94, 1240) : w;
      if (inReveal) h = h * 0.9;
      if (!inReveal && mobile) h = Math.max(220, h - 20);
      const s = Math.min(maxW / 1200, h / 760, 1.05);
      fit.style.setProperty("--s", s.toFixed(4));
      if (inReveal) {
        // Start with the window's top edge just below the hero buttons.
        const cta = document.querySelector(".hero-copy .hero-meta");
        const heroBottom = cta ? cta.offsetTop + cta.offsetHeight + 36 : window.innerHeight * 0.8;
        const flatTop = parseFloat(cs.paddingTop) + (h / 0.9 - 760 * s) / 2;
        const start = Math.max(window.innerHeight * 0.55, heroBottom - flatTop);
        box.style.setProperty("--start", `${start.toFixed(0)}px`);
      }
    });
  }

  /* ---------------- Download button ---------------- */
  const release = window.MULTIQUEST_RELEASE || {};
  const toast = $(".toast");
  let toastTimer;
  function showToast(text) {
    toast.textContent = text;
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("show"), 3200);
  }

  function showOpenSteps() {
    const dialog = $("#open-steps");
    if (dialog && !dialog.open && dialog.showModal) dialog.showModal();
  }
  $$("[data-open-steps]").forEach((link) => link.addEventListener("click", (e) => { e.preventDefault(); showOpenSteps(); }));

  function setupDownload() {
    const ready = typeof release.dmgUrl === "string" && release.dmgUrl.trim() !== "";
    $$("[data-download]").forEach((btn) => {
      if (ready) {
        btn.href = release.dmgUrl;
        btn.setAttribute("download", "");
        btn.removeAttribute("aria-disabled");
        // The download starts, and the steps for opening it the first time show.
        btn.addEventListener("click", () => setTimeout(showOpenSteps, 300));
        $$("[data-download-soon]", btn).forEach((el) => el.remove());
      } else {
        btn.setAttribute("aria-disabled", "true");
        btn.addEventListener("click", (e) => {
          // The small nav button still scrolls down to the download section.
          if (btn.closest(".nav")) return;
          e.preventDefault();
          showToast("MultiQuest for Mac is almost ready. The download opens here soon.");
        });
      }
    });
    const parts = [];
    if (ready && release.version) parts.push(`Version ${release.version}`);
    if (ready && release.size) parts.push(release.size);
    parts.push(release.requirement || "macOS 14 Sonoma or later");
    if (!ready) parts.push("Uses your own Claude and ChatGPT plans");
    $$("[data-download-meta]").forEach((el) => (el.textContent = parts.join(" · ")));
    // Not signed by Apple yet: say how to open it the first time.
    $$("[data-download-help]").forEach((el) => (el.hidden = !ready));
  }

  /* ---------------- Scenes ---------------- */
  const scenes = $$("[data-scene]").map((el) => ({ el, name: el.dataset.scene, top: 0, len: 1, p: -1 }));

  function measure() {
    const vh = window.innerHeight;
    const track = $("[data-track]");
    const features = scenes.find((s) => s.name === "features");
    if (track && features) {
      const travel = Math.max(0, track.scrollWidth - window.innerWidth);
      features.travel = travel;
      features.el.style.height = `${travel + vh * 1.6}px`;
    }
    scenes.forEach((s) => {
      const r = s.el.getBoundingClientRect();
      s.top = r.top + window.scrollY;
      s.len = Math.max(1, s.el.offsetHeight - vh);
      s.p = -1;
    });
  }

  /* Reveal: the hero gives way and the window flattens into view. */
  const revealScene = scenes.find((s) => s.name === "reveal");
  function renderReveal(p) {
    const e = ease(clamp(p / 0.62));
    revealScene.el.style.setProperty("--p", p.toFixed(4));
    revealScene.el.style.setProperty("--e", e.toFixed(4));
    revealScene.el.classList.toggle("past-hero", p > 0.25);
  }

  /* Room: a scroll-scrubbed conversation. */
  const roomScene = scenes.find((s) => s.name === "room");
  const live = $('[data-window="live"]');
  const typed = $("[data-typed]", live);
  const fullText = typed.textContent;
  const liveTitle = $(".t-live", live);
  const liveSteps = $$(".step", live);
  const roomItems = $$(".room-steps li");
  const titles = ["ChatGPT is drafting", "Claude is reviewing", "ChatGPT is revising", "Claude approved"];
  let lastState = "";
  function renderRoom(p) {
    roomScene.el.style.setProperty("--p", p.toFixed(4));
    const step = p < 0.03 ? 0 : p < 0.27 ? 1 : p < 0.48 ? 2 : p < 0.76 ? 3 : 4;
    // Typing the question, character by character with the scroll.
    const typeP = clamp((p - 0.03) / 0.2);
    const chars = step >= 2 ? fullText.length : Math.round(fullText.length * typeP);
    typed.textContent = fullText.slice(0, chars);
    typed.classList.toggle("typing", step === 1 && chars < fullText.length);
    // The private conversation, one turn at a time.
    const inner = step === 3 ? clamp((p - 0.48) / 0.26) : step > 3 ? 1 : 0;
    const shown = step === 3 ? Math.min(4, 1 + Math.floor(inner * 4)) : step > 3 ? 4 : 0;
    liveSteps.forEach((el, i) => el.classList.toggle("on", i < shown));
    liveTitle.textContent = step === 2 ? "Picking a lead… ChatGPT leads" : titles[Math.max(0, shown - 1)];
    const state = `st-${step}`;
    if (state !== lastState) {
      live.classList.remove("st-0", "st-1", "st-2", "st-3", "st-4");
      live.classList.add(state);
      lastState = state;
    }
    const active = Math.max(0, step - 1);
    roomItems.forEach((li, i) => {
      li.classList.toggle("on", i === active);
      li.classList.toggle("done", i < active);
    });
  }

  /* Features: vertical scroll drives a horizontal track. */
  const featScene = scenes.find((s) => s.name === "features");
  const track = $("[data-track]");
  const featureCards = $$(".feature", track);
  const featIndex = $("[data-feature-index]");
  function renderFeatures(p) {
    // Hold briefly at both ends so the first and last cards can be read.
    const q = clamp((p - 0.06) / 0.88);
    const tx = -(featScene.travel || 0) * q;
    track.style.setProperty("--tx", tx.toFixed(1));
    const vw = window.innerWidth, center = vw / 2;
    let best = 0, bestD = Infinity;
    const rects = featureCards.map((card) => card.getBoundingClientRect());
    rects.forEach((r, i) => {
      const d = Math.abs(r.left + r.width / 2 - center);
      if (d < bestD) { bestD = d; best = i; }
    });
    if (q === 0) best = 0;
    if (q === 1) best = featureCards.length - 1;
    featureCards.forEach((card, i) => {
      const r = rects[i];
      card.classList.toggle("on", i === best || (r.left >= -10 && r.right <= vw + 10));
    });
    featIndex.textContent = String(best + 1).padStart(2, "0");
  }

  /* Access-mode radios cycle while that card is in view. */
  const radios = $$(".vis-access .radio");
  let radioIdx = 1;
  radios[radioIdx].classList.add("sel");
  setInterval(() => {
    if (reduceMotion) return;
    radios.forEach((r) => r.classList.remove("sel"));
    radioIdx = (radioIdx + 1) % radios.length;
    radios[radioIdx].classList.add("sel");
  }, 1800);

  /* Video: the pipeline lights up stage by stage. */
  const videoScene = scenes.find((s) => s.name === "video");
  const stages = $$(".stage", videoScene.el);
  const files = $$(".vp-file", videoScene.el);
  const frames = $$(".frame", videoScene.el);
  const goCard = $(".go-card", videoScene.el);
  const timeline = $("[data-timeline]", videoScene.el);
  const pipeLine = $(".pipe-line", videoScene.el);
  function renderVideo(p) {
    const n = clamp(Math.floor(p * 5.6), 0, 5); // stages lit
    pipeLine.style.setProperty("--line", clamp((p * 5.6 - 1) / 4).toFixed(3));
    stages.forEach((s, i) => s.classList.toggle("on", i < n));
    files.forEach((f, i) => {
      f.classList.toggle("on", i < n);
      f.classList.toggle("new", i === n - 1);
    });
    const frameCount = n >= 3 ? clamp(Math.floor((p * 5.6 - 2) * 4), 0, 4) : 0;
    frames.forEach((f, i) => f.classList.toggle("on", i < frameCount));
    goCard.classList.toggle("on", n >= 4);
    timeline.classList.toggle("on", n >= 4);
    timeline.classList.toggle("playing", n >= 5);
    goCard.classList.toggle("pressed", n >= 5);
    $(".go-btn", goCard).textContent = n >= 5 ? "Generating…" : "Go";
    $("b", goCard).textContent = n >= 5 ? "You said go" : "Ready to generate";
  }

  /* Team: people join one by one while the orbit turns. */
  const teamScene = scenes.find((s) => s.name === "team");
  const orbit = $(".orbit", teamScene.el);
  const people = $$(".person", teamScene.el);
  const teamCount = $("[data-team-count]");
  function renderTeam(p) {
    const n = 1 + Math.round(clamp(p / 0.8) * 7);
    people.forEach((el, i) => el.classList.toggle("on", i < n));
    teamCount.textContent = n;
    orbit.style.setProperty("--rot", `${(p * 150).toFixed(2)}deg`);
  }

  const renderers = { reveal: renderReveal, room: renderRoom, features: renderFeatures, video: renderVideo, team: renderTeam };

  /* ---------------- Scroll loop ---------------- */
  const nav = $(".nav");
  const progress = $(".scroll-progress");
  const navLinks = $$(".nav-links a");
  let lastY = window.scrollY;
  let ticking = false;

  function frame() {
    ticking = false;
    const y = window.scrollY;
    const vh = window.innerHeight;
    scenes.forEach((s) => {
      // Only render scenes near the viewport.
      if (y + vh < s.top - vh || y > s.top + s.len + vh) return;
      const p = clamp((y - s.top) / s.len);
      if (Math.abs(p - s.p) < 0.0005) return;
      s.p = p;
      renderers[s.name](p);
    });

    const max = document.documentElement.scrollHeight - vh;
    progress.style.setProperty("--sp", (y / Math.max(1, max)).toFixed(4));

    // Hide the nav when scrolling down, show it when scrolling up.
    if (y > vh * 0.6 && y > lastY + 4) nav.classList.add("hidden");
    else if (y < lastY - 4 || y < vh * 0.6) nav.classList.remove("hidden");
    lastY = y;

    // Highlight the section in view.
    let current = "";
    navLinks.forEach((a) => {
      const target = document.querySelector(a.getAttribute("href"));
      if (target && target.offsetTop - vh * 0.4 <= y) current = a.getAttribute("href");
    });
    navLinks.forEach((a) => a.classList.toggle("active", a.getAttribute("href") === current));
  }
  const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(frame); } };

  /* ---------------- Reveal on view ---------------- */
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); }
    });
  }, { threshold: 0.15, rootMargin: "0px 0px -8% 0px" });
  $$(".reveal-up").forEach((el) => io.observe(el));

  /* ---------------- Pointer effects ---------------- */
  const finePointer = window.matchMedia("(pointer: fine)").matches;
  if (finePointer && !reduceMotion) {
    $$(".tilt").forEach((card) => {
      card.addEventListener("pointermove", (e) => {
        const r = card.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        card.style.setProperty("--mx", `${x * 100}%`);
        card.style.setProperty("--my", `${y * 100}%`);
        card.style.transform = `perspective(900px) rotateX(${(0.5 - y) * 6}deg) rotateY(${(x - 0.5) * 8}deg) translateY(-4px)`;
      });
      card.addEventListener("pointerleave", () => { card.style.transform = ""; });
    });
    $$(".magnetic").forEach((btn) => {
      btn.addEventListener("pointermove", (e) => {
        const r = btn.getBoundingClientRect();
        const x = e.clientX - (r.left + r.width / 2), y = e.clientY - (r.top + r.height / 2);
        btn.style.transform = `translate(${x * 0.18}px, ${y * 0.3}px)`;
      });
      btn.addEventListener("pointerleave", () => { btn.style.transform = ""; });
    });
  }

  /* ---------------- Init ---------------- */
  $$("[data-year]").forEach((el) => (el.textContent = new Date().getFullYear()));
  setupDownload();

  function layout() {
    fitWindows();
    measure();
    frame();
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  let resizeTimer;
  window.addEventListener("resize", () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(layout, 120); });
  window.addEventListener("load", layout);
  layout();
})();

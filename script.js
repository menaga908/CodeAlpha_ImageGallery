(() => {
  const $ = id => document.getElementById(id);
  const DELAY = 3500; // slideshow ms per photo

  // ---------- Safe localStorage ----------
  const store = {
    get(k, d) { try { const v = localStorage.getItem("gallery:" + k); return v === null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem("gallery:" + k, JSON.stringify(v)); } catch {} },
  };

  const state = {
    category: "all", query: "", sort: "default",
    favs: new Set(store.get("favs", [])),
    list: [], index: 0, scale: 1, x: 0, y: 0, playing: false,
  };

  const grid = $("gallery"), emptyMsg = $("empty"), countEl = $("count"), filtersEl = $("filters");
  const lightbox = $("lightbox"), stage = $("stage"), lbImg = $("lbImg"), loader = $("loader");
  const thumbsEl = $("thumbs"), progress = $("progress"), themeBtn = $("themeBtn");
  let timer = null, lastFocus = null;

  // ---------- Theme ----------
  function setTheme(t) {
    document.documentElement.dataset.theme = t;
    store.set("theme", t);
    themeBtn.textContent = t === "dark" ? "\u2600" : "\u263E";
    themeBtn.setAttribute("aria-label", t === "dark" ? "Switch to light theme" : "Switch to dark theme");
  }
  setTheme(store.get("theme", matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"));
  themeBtn.addEventListener("click", () =>
    setTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark"));

  // ---------- Toast ----------
  let toastTimer;
  function toast(msg) {
    const el = $("toast");
    el.textContent = msg; el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 2200);
  }

  // ---------- Filters (built from data) ----------
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const cats = ["all", ...new Set(PHOTOS.map(p => p.category)), "favorites"];
  filtersEl.innerHTML = cats.map(c =>
    `<button class="chip${c === "all" ? " active" : ""}" data-filter="${c}">${c === "favorites" ? "\u2665 Favorites" : cap(c)}</button>`
  ).join("");
  filtersEl.addEventListener("click", e => {
    const chip = e.target.closest(".chip");
    if (!chip) return;
    filtersEl.querySelector(".active").classList.remove("active");
    chip.classList.add("active");
    state.category = chip.dataset.filter;
    renderGrid();
  });

  let searchTimer;
  $("search").addEventListener("input", e => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => { state.query = e.target.value; renderGrid(); }, 150);
  });
  $("sort").addEventListener("change", e => { state.sort = e.target.value; renderGrid(); });

  // ---------- Data -> visible list ----------
  function getVisible() {
    const q = state.query.trim().toLowerCase();
    const list = PHOTOS.filter(p => {
      const catOk = state.category === "all" ||
        (state.category === "favorites" ? state.favs.has(p.id) : p.category === state.category);
      const text = (p.title + " " + p.category + " " + p.tags.join(" ")).toLowerCase();
      return catOk && (!q || text.includes(q));
    });
    if (state.sort === "az") list.sort((a, b) => a.title.localeCompare(b.title));
    if (state.sort === "za") list.sort((a, b) => b.title.localeCompare(a.title));
    if (state.sort === "favs") list.sort((a, b) => state.favs.has(b.id) - state.favs.has(a.id));
    return list;
  }

  // ---------- Grid ----------
  function renderGrid() {
    state.list = getVisible();
    grid.innerHTML = "";
    grid.style.animation = "none"; void grid.offsetWidth; grid.style.animation = "";
    state.list.forEach((p, i) => {
      const card = document.createElement("div");
      card.className = "item";
      card.dataset.id = p.id;
      card.style.aspectRatio = `${p.w} / ${p.h}`;
      card.innerHTML =
        `<button class="open" aria-label="Open ${p.title}"><img src="${p.thumb}" alt="${p.title}" loading="lazy"><span class="cap">${p.title}</span></button>` +
        `<button class="fav" aria-label="Favorite ${p.title}"></button>`;
      const img = card.querySelector("img");
      const done = () => card.classList.add("loaded");
      if (img.complete && img.naturalWidth) done();
      else { img.addEventListener("load", done); img.addEventListener("error", done); }
      card.querySelector(".open").addEventListener("click", () => openLightbox(i));
      card.querySelector(".fav").addEventListener("click", () => toggleFav(p.id));
      grid.appendChild(card);
    });
    syncFavButtons();
    emptyMsg.hidden = state.list.length > 0;
    countEl.textContent = `${state.list.length} of ${PHOTOS.length} photos`;
  }

  // ---------- Favorites ----------
  function syncFavButtons() {
    grid.querySelectorAll(".item").forEach(card => {
      const on = state.favs.has(card.dataset.id);
      const b = card.querySelector(".fav");
      b.classList.toggle("on", on);
      b.textContent = "\u2665";
      b.setAttribute("aria-pressed", on);
    });
  }
  function toggleFav(id) {
    state.favs.has(id) ? state.favs.delete(id) : state.favs.add(id);
    store.set("favs", [...state.favs]);
    if (state.category === "favorites" && lightbox.hidden) return renderGrid();
    syncFavButtons();
    if (!lightbox.hidden) syncLbFav();
  }
  function syncLbFav() {
    const on = state.favs.has(state.list[state.index].id);
    $("lbFav").classList.toggle("on", on);
    $("lbFav").setAttribute("aria-pressed", on);
  }

  // ---------- Lightbox ----------
  function openLightbox(i) {
    lastFocus = document.activeElement;
    state.index = i;
    lightbox.hidden = false;
    document.body.style.overflow = "hidden";
    thumbsEl.innerHTML = state.list.map((p, n) =>
      `<button data-n="${n}" aria-label="Show ${p.title}"><img src="${p.thumb}" alt=""></button>`).join("");
    show();
    $("lbClose").focus();
  }
  function closeLightbox() {
    pause();
    lightbox.hidden = true;
    document.body.style.overflow = "";
    history.replaceState(null, "", location.pathname + location.search);
    if (document.fullscreenElement) document.exitFullscreen();
    if (state.category === "favorites") renderGrid();
    if (lastFocus && document.contains(lastFocus)) lastFocus.focus();
  }
  function show() {
    const p = state.list[state.index];
    resetZoom();
    lbImg.classList.remove("ready");
    loader.classList.remove("off");
    lbImg.onload = lbImg.onerror = () => { lbImg.classList.add("ready"); loader.classList.add("off"); };
    lbImg.src = p.full;
    lbImg.alt = p.title;
    $("lbTitle").textContent = p.title;
    $("lbCount").textContent = `${state.index + 1} / ${state.list.length}`;
    syncLbFav();
    thumbsEl.querySelectorAll("button").forEach((b, n) => b.classList.toggle("on", n === state.index));
    const active = thumbsEl.children[state.index];
    if (active) active.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });
    [1, -1].forEach(d => {                       // preload neighbours
      const n = state.list[(state.index + d + state.list.length) % state.list.length];
      new Image().src = n.full;
    });
    history.replaceState(null, "", "#photo=" + p.id);
    schedule();
  }
  const next = () => { state.index = (state.index + 1) % state.list.length; show(); };
  const prev = () => { state.index = (state.index - 1 + state.list.length) % state.list.length; show(); };

  // Zoom + pan
  function applyTransform() {
    lbImg.style.transform = `translate(${state.x}px, ${state.y}px) scale(${state.scale})`;
    stage.classList.toggle("zoomed", state.scale > 1);
  }
  function resetZoom() { state.scale = 1; state.x = 0; state.y = 0; applyTransform(); }
  function zoomTo(s) {
    state.scale = Math.min(5, Math.max(1, s));
    if (state.scale === 1) { state.x = 0; state.y = 0; }
    applyTransform();
  }
  stage.addEventListener("wheel", e => { e.preventDefault(); zoomTo(state.scale * (e.deltaY < 0 ? 1.15 : 1 / 1.15)); }, { passive: false });
  lbImg.addEventListener("dblclick", () => zoomTo(state.scale > 1 ? 1 : 2.5));

  // Drag to pan (zoomed) / swipe to navigate (not zoomed) / click backdrop to close
  let drag = null;
  stage.addEventListener("pointerdown", e => {
    if (e.target.closest("button")) return;
    drag = { sx: e.clientX, sy: e.clientY, ox: state.x, oy: state.y, moved: false, target: e.target };
    stage.setPointerCapture(e.pointerId);
  });
  stage.addEventListener("pointermove", e => {
    if (!drag) return;
    const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
    if (Math.abs(dx) + Math.abs(dy) > 4) drag.moved = true;
    if (state.scale > 1) { state.x = drag.ox + dx; state.y = drag.oy + dy; applyTransform(); }
  });
  stage.addEventListener("pointerup", e => {
    if (!drag) return;
    const dx = e.clientX - drag.sx;
    if (state.scale === 1 && Math.abs(dx) > 60) dx < 0 ? next() : prev();
    else if (!drag.moved && drag.target === stage) closeLightbox();
    drag = null;
  });
  stage.addEventListener("pointercancel", () => { drag = null; });

  // Slideshow
  function schedule() {
    clearTimeout(timer);
    progress.style.animation = "none";
    if (!state.playing) return;
    void progress.offsetWidth;
    progress.style.animation = `progress ${DELAY}ms linear forwards`;
    timer = setTimeout(next, DELAY);
  }
  function play() { state.playing = true; $("lbPlay").innerHTML = "&#10074;&#10074;"; $("lbPlay").setAttribute("aria-label", "Pause slideshow"); schedule(); }
  function pause() { state.playing = false; $("lbPlay").innerHTML = "&#9654;"; $("lbPlay").setAttribute("aria-label", "Start slideshow"); schedule(); }
  const togglePlay = () => (state.playing ? pause() : play());

  // Actions
  const toggleFs = () => document.fullscreenElement ? document.exitFullscreen() : lightbox.requestFullscreen?.();
  async function download() {
    const p = state.list[state.index];
    try {
      const blob = await (await fetch(p.full)).blob();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = p.title.toLowerCase().replace(/\s+/g, "-") + ".jpg";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    } catch { window.open(p.full, "_blank"); toast("Opened in a new tab. Right-click to save."); }
  }
  async function copyLink() {
    try { await navigator.clipboard.writeText(location.href); toast("Link copied"); }
    catch { toast("Copy failed. Copy the address bar instead."); }
  }

  $("lbNext").addEventListener("click", next);
  $("lbPrev").addEventListener("click", prev);
  $("lbClose").addEventListener("click", closeLightbox);
  $("lbZoomIn").addEventListener("click", () => zoomTo(state.scale * 1.4));
  $("lbZoomOut").addEventListener("click", () => zoomTo(state.scale / 1.4));
  $("lbPlay").addEventListener("click", togglePlay);
  $("lbFs").addEventListener("click", toggleFs);
  $("lbDl").addEventListener("click", download);
  $("lbLink").addEventListener("click", copyLink);
  $("lbFav").addEventListener("click", () => toggleFav(state.list[state.index].id));
  thumbsEl.addEventListener("click", e => {
    const b = e.target.closest("button");
    if (b) { state.index = +b.dataset.n; show(); }
  });

  // Keyboard shortcuts
  document.addEventListener("keydown", e => {
    if (lightbox.hidden) {
      if (e.key === "/" && document.activeElement.tagName !== "INPUT") { e.preventDefault(); $("search").focus(); }
      return;
    }
    const k = e.key.toLowerCase();
    if (k === "escape") closeLightbox();
    else if (k === "arrowright") next();
    else if (k === "arrowleft") prev();
    else if (k === "+" || k === "=") zoomTo(state.scale * 1.4);
    else if (k === "-") zoomTo(state.scale / 1.4);
    else if (k === "0") resetZoom();
    else if (k === " ") { e.preventDefault(); togglePlay(); }
    else if (k === "f") toggleFs();
    else if (k === "l") toggleFav(state.list[state.index].id);
  });

  // ---------- Init (supports shared #photo=id links) ----------
  renderGrid();
  const m = location.hash.match(/photo=(\w+)/);
  if (m) {
    const i = state.list.findIndex(p => p.id === m[1]);
    if (i > -1) openLightbox(i);
  }
})();
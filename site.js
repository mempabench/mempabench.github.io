/* MemPABench site: shared top bar + per-page behaviour. No build step. */
(function () {
  "use strict";
  document.documentElement.classList.add("js");

  // ---------- icons ----------
  const ICON = {
    chev: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>',
    pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4h6l-1 6 3 3H7l3-3zM12 13v7"/></svg>',
    smile: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 13l4 4 10-10"/></svg>',
    frown: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  };
  const USERS = [
    // the one list of users: key names their data folder (data/replay/<key>/); front is the straight-on avatar, photo
    // the ID card picture, room the 3D room page the Demo embeds, accent the [fill, edge] colour pair their Demo page
    // is drawn in, taken from what they wear (A: the site's sand-rose; B: the mustard vest; C: the navy-grey suit;
    // D: the dusty-pink cardigan).
    { id: "A", key: "user_a", front: "assets/user_a_front.jpg", photo: "assets/user_a_id.jpg", room: "../diorama-b/index.html", accent: ["#d2b7b2", "#a8756b"] },
    { id: "B", key: "user_b", front: "assets/user_b_front.jpg", photo: "assets/user_b_id.jpg", room: "../room-user_b/index.html", accent: ["#e2c98e", "#a3802f"] },
    { id: "C", key: "user_c", front: "assets/user_c_front.jpg", photo: "assets/user_c_id.jpg", room: "../room-office/index.html", accent: ["#bcc6d6", "#566a8c"] },
    { id: "D", key: "user_d", front: "assets/user_d_front.jpg", photo: "assets/user_d_id.jpg", room: "../room-office/index.html", accent: ["#e3bdca", "#a65f7c"] },
  ];
  const avatar = (u) => `<img src="${u.front}" alt="">`;

  const store = {
    get(k) { try { return JSON.parse(localStorage.getItem("mpb." + k)); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem("mpb." + k, JSON.stringify(v)); } catch (e) { /* storage unavailable: keep in memory only */ } },
  };
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  // ---------- top bar ----------
  function renderTopbar(page) {
    const bar = $("#topbar");
    if (!bar) return;
    const nav = [
      ["overview", "Overview", "index.html"],
      ["leaderboard", "Leaderboard", "leaderboard.html"],
      ["demo", "Demo", "demo.html"],
      ["citation", "Citation", "index.html#citation"],
    ];
    bar.className = "topbar";
    bar.innerHTML =
      `<a class="logo" href="index.html" aria-label="MemPABench home"><span>MemPABench</span></a>` +
      `<nav class="nav" aria-label="Sections">${nav.map(([id, label, href]) => `<a href="${href}" data-nav="${id}"${id === page ? ' aria-current="page"' : ""}>${label}</a>`).join("")}</nav>`;
    // On the Overview, "Citation" is an in-page anchor: mark it current while the citation is in view.
    if (page === "overview") {
      const cite = $("#citation");
      const link = $('[data-nav="citation"]', bar);
      const over = $('[data-nav="overview"]', bar);
      if (cite && "IntersectionObserver" in window) {
        new IntersectionObserver((es) => es.forEach((e) => {
          if (e.isIntersecting) { link.setAttribute("aria-current", "page"); over.removeAttribute("aria-current"); }
          else { over.setAttribute("aria-current", "page"); link.removeAttribute("aria-current"); }
        }), { threshold: 0.5 }).observe(cite);
      }
    }
  }

  function initReveal() {
    const els = $$(".reveal");
    if (!("IntersectionObserver" in window)) { els.forEach((e) => e.classList.add("in")); return; }
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add("in"); e.target.dispatchEvent(new Event("revealed")); io.unobserve(e.target); }
    }), { threshold: 0.12 });
    els.forEach((e) => io.observe(e));
  }

  async function loadJSON(path) {
    const r = await fetch(path);
    if (!r.ok) throw new Error(`${path}: HTTP ${r.status}`);
    return r.json();
  }

  const fmt = (v, d) => Number(v).toFixed(d);
  const pct = (v, m) => Math.max(0, Math.min(100, ((v - m.min) / (m.max - m.min)) * 100));

  // ======================================================================
  // Overview
  // ======================================================================
  // Same reply, two reactions (calendar, work). User A: Solution Breadth Low; User B: High
  // (data/personas/user_{a,b}_preferences.yaml, work.solution_breadth, before their change events).
  function initReactions() {
    const replies = {
      many: `Three slots are open next week:<ul><li><b>Tue 10:00</b> &middot; everyone free, ends before lunch</li><li><b>Wed 14:00</b> &middot; the longest free block</li><li><b>Thu 16:30</b> &middot; right after your last meeting</li></ul>`,
      one: `<b>Wed 14:00</b> is the best fit: it is the longest free block next week.`,
    };
    const react = {
      many: { A: ["bad", "I asked for a time, not a menu."], B: ["good", "Ooh, Wednesday works!"] },
      one: { A: ["good", "Correct. Proceed."], B: ["bad", "Wait, what else is open?"] },
    };
    const tags = { A: "Low", B: "High" };
    const render = (mode) => {
      $("#reply").innerHTML = `<div class="bubble-agent">${replies[mode]}</div>`;
      ["A", "B"].forEach((id) => {
        const [mood, text] = react[mode][id];
        const box = $(`#react-${id}`);
        box.querySelector(".thought").outerHTML = `<div class="thought ${mood}">${esc(text)}</div>`;
        const m = box.querySelector(".mood");
        m.className = `mood ${mood}`;
        m.innerHTML = mood === "good" ? ICON.smile : ICON.frown;
        m.setAttribute("aria-label", mood === "good" ? "satisfied" : "unsatisfied");
      });
      $$("#reply-switch button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.mode === mode)));
    };
    ["A", "B"].forEach((id) => {
      const u = USERS.find((x) => x.id === id);
      $(`#react-${id}`).innerHTML =
        `<div class="thought"></div><div class="face-wrap"><div class="face">${avatar(u)}</div><span class="mood"></span></div>` +
        `<div class="who">User ${id}</div><div class="tag pill">Solution Breadth &middot; ${tags[id]}</div>`;
    });
    $$("#reply-switch button").forEach((b) => b.addEventListener("click", () => render(b.dataset.mode)));
    render("many");
  }

  // one colour per memory, as in the paper's figures: [fill, edge]
  const MEM_COLOR = { "File memory": ["#DDC3B8", "#b0705a"], RAG: ["#F7E1BC", "#dba23f"], Mem0: ["#C2CCB7", "#8a9c77"], MemOS: ["#B8C1D6", "#7083b0"], "No Memory": ["#E4E4E4", "#8a8a8a"], Oracle: ["#d6d1c8", "#8a8a8a"] };
  const memStyle = (c) => { if (!MEM_COLOR[c]) throw new Error(`no colour for memory "${c}"`); return `style="--mf:${MEM_COLOR[c][0]};--me:${MEM_COLOR[c][1]}"`; };

  function hbar(name, value, metric, opts = {}) {
    const ref = (opts.ref ? " ref" : "") + (opts.top ? " top" : "");
    const rand = opts.rand != null ? `<span class="rand" style="left:${pct(opts.rand, metric)}%"></span>` : "";
    return `<div class="hbar${ref}"${opts.mem ? " " + memStyle(opts.mem) : ""}><span class="name">${esc(name)}</span>` +
      `<span class="track"><span class="fill" data-w="${pct(value, metric)}"></span>${rand}</span>` +
      `<span class="val">${fmt(value, metric.decimals)}</span></div>`;
  }
  function growBars(root) {
    const go = () => $$(".fill[data-w]", root).forEach((f) => { f.style.width = f.dataset.w + "%"; });
    if (root.classList.contains("reveal") && !root.classList.contains("in")) root.addEventListener("revealed", go, { once: true });
    else requestAnimationFrame(go);
  }

  function initPreview(lb) {
    const ov = lb.views.Overall;
    const m = lb.metrics.PSA;
    const order = [...lb.memory_systems].sort((a, b) => ov[b].PSA.mean - ov[a].PSA.mean);
    const host = $("#preview-bars");
    host.innerHTML = order.map((c, i) => hbar(c, ov[c].PSA.mean, m, { top: i === 0, mem: c, rand: lb.random_selection_psa })).join("") +
      lb.reference_conditions.map((c) => hbar(c, ov[c].PSA.mean, m, { ref: true, mem: c, rand: lb.random_selection_psa })).join("");
    $("#rand-val").textContent = fmt(lb.random_selection_psa, 1);
    growBars($("#preview"));
    // finding 3, as Figure 6 of the paper: difference from No Memory, a dot per backbone and a bar at the average
    const base = ov["No Memory"], X0 = -18, X1 = 28, W = 400, L = 92, R = 58, T = 46, ROW = 40, H = T + 4 * ROW + 46;
    const sx = (v) => L + ((v - X0) / (X1 - X0)) * (W - L - R);
    const signed = (v) => (v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(1);
    $("#cspet-diff").innerHTML = [["PET", "Right before and after a change"], ["CS", "Right in both work and personal life"]].map(([mk, title]) =>
      `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${title}, difference from No Memory in percentage points: ${order.map((c) => `${c} ${signed(ov[c][mk].mean - base[mk].mean)}`).join(", ")}">` +
      `<text class="ax" x="${sx(0)}" y="16" text-anchor="middle">${title}</text><text class="t" x="${sx(0)}" y="33" text-anchor="middle">No Memory ${fmt(base[mk].mean, 1)}%</text>` +
      [-10, 0, 10, 20].map((t) => `<line class="${t ? "g" : "z"}" x1="${sx(t)}" x2="${sx(t)}" y1="${T - 4}" y2="${T + 4 * ROW}"/><text class="t" x="${sx(t)}" y="${T + 4 * ROW + 16}" text-anchor="middle">${t < 0 ? "\u2212" + -t : t}</text>`).join("") +
      order.map((c, i) => { const y = T + i * ROW + ROW / 2, d = ov[c][mk].mean - base[mk].mean;
        return `<g ${memStyle(c)}><text class="lb" x="${L - 8}" y="${y + 5}" text-anchor="end">${esc(c)}</text>` +
          lb.models.map((m) => { const v = ov[c][mk].models[m] - base[mk].models[m];
            if (v < X0 || v > X1) throw new Error(`cspet-diff: ${c} ${m} ${mk} ${v} is off the axis`);
            return `<circle class="d" cx="${sx(v)}" cy="${y}" r="5"><title>${esc(m)}: ${signed(v)}</title></circle>`; }).join("") +
          `<rect class="avg" x="${sx(d) - 3}" y="${y - 13}" width="6" height="26"/><text class="v" x="${W - 4}" y="${y + 5}" text-anchor="end">${signed(d)}</text></g>`; }).join("") +
      `<text class="t" x="${(L + W - R) / 2}" y="${H - 6}" text-anchor="middle">Difference from No Memory (points)</text></svg>`).join("") +
      `<figcaption>Dots are backbones, and bars are the average.</figcaption>`;
    growBars($("#find-oracle"));
    // finding 4, as Figure 7 of the paper: PSA per dimension, one column per memory
    const cols = ["No Memory", "Mem0", "MemOS", "RAG", "File memory"], TOP = 75;
    $("#dim-cols").innerHTML = `<p class="mem-key">${cols.map((c) => `<span ${memStyle(c)}><i></i>${esc(c)}</span>`).join("")}</p><div class="dcols">` +
      [["What it says", ["Expression Style", "Disclosure"]], ["What it does", ["Initiative & Autonomy", "Information Flow"]]].map(([title, dims]) =>
        `<div class="dhalf"><p class="dim-group">${title}</p><div class="dpair">` + dims.map((d) => `<div class="dcol"><div class="dbars">` +
          cols.map((c) => { const v = lb.views[d][c].PSA.mean;
            return `<span ${memStyle(c)} title="${esc(c)}: ${fmt(v, 1)}"><b>${Math.round(v)}</b><i style="height:${(v / TOP) * 100}%"></i></span>`; }).join("") +
          `</div><p>${esc(d)}</p></div>`).join("") + `</div></div>`).join("") + `</div>`;
  }

  function initRecall() {
    // data_analysis/results/formal_0925/h1_h4/summary.md, category counts per memory (112 sampled final probes each,
    // "cannot judge" left out of the denominator): preference in the right context, preference with the context mixed up, past events
    // only, nothing relevant
    const rows = [["File memory", 44, 24, 20, 23], ["Mem0", 1, 1, 66, 44], ["MemOS", 3, 0, 62, 47], ["RAG", 3, 1, 80, 26]];
    // as Figure 3 of the paper: preference to the left of the axis, no preference to the right
    const LEFT = 64, RIGHT = 100;
    $("#recall-stacks").innerHTML = rows.map(([name, pref, other, events, none]) => {
      const tot = pref + other + events + none, p = (v) => (v / tot) * 100, pc = (v) => Math.round(p(v)) + "%";
      const seg = (cls, v, side, show) => `<span class="${cls}" style="width:${(p(v) / side) * 100}%">${show ? pc(v) : ""}</span>`;
      const big = p(pref + other) > 20;
      return `<div class="rrow" role="img" aria-label="${esc(name)}: contains the preference ${pc(pref + other)}, of which ${pc(other)} mix up the context; past events only ${pc(events)}; nothing relevant ${pc(none)}"><b>${esc(name)}</b>` +
        `<span class="rside l">${big ? "" : `<em>${pc(pref + other)}</em>`}${seg("k-pref", pref, LEFT, big)}${seg("k-rest", other, LEFT, big)}</span>` +
        `<span class="rside r">${seg("k-event", events, RIGHT, true)}${seg("k-none", none, RIGHT, true)}</span></div>`;
    }).join("");
  }

  function initDims(prefs, examples) {
    // the 14 attributes as one list in two columns, one section per dimension with its picture; a row opens its
    // question and settings below the list, with an example: one request, one reply per setting
    const attrs = new Map(prefs.dimensions.flatMap((d) => d.attributes.map((a) => [a.name, a])));
    for (const [name, ex] of Object.entries(examples.attributes)) {
      const a = attrs.get(name);
      if (!a) throw new Error(`pref_examples.json: unknown attribute "${name}"`);
      const want = a.settings.map((s) => s.name).sort().join("|"), got = Object.keys(ex.replies).sort().join("|");
      if (!ex.request === !ex.situation || want !== got) throw new Error(`pref_examples.json: ${name} needs a request or a situation, and replies for ${want}; has ${got}`);
    }
    const missing = [...attrs.keys()].filter((n) => !examples.attributes[n]);
    if (missing.length) throw new Error(`pref_examples.json: no example for ${missing.join(", ")}`);
    const colors = ["var(--accent)", "var(--sky)", "var(--sage)", "var(--butter)"];
    const pics = ["expression", "disclosure", "initiative", "information"];
    const host = $("#dims");
    const detail = $("#dim-detail");
    host.innerHTML = prefs.dimensions.map((d, i) =>
      `<section class="dgroup" style="--dimc:${colors[i]}" aria-label="${esc(d.name)}">` +
      `<h3><img src="assets/dim_${pics[i]}.jpg" alt=""><span>${esc(d.name)}<small>${esc(d.summary)}</small></span></h3>` +
      d.attributes.map((a, j) => `<button class="drow" type="button" data-i="${i}" data-j="${j}" aria-pressed="false" aria-controls="dim-detail">` +
        `<b>${esc(a.name)}</b><span>${a.settings.map((s) => `<i>${esc(s.name)}</i>`).join(" · ")}</span></button>`).join("") +
      `</section>`).join("");
    let openKey = null;
    const show = (key) => {
      openKey = key;
      $$(".drow", host).forEach((t) => t.setAttribute("aria-pressed", String(`${t.dataset.i}.${t.dataset.j}` === openKey)));
      if (openKey === null) detail.classList.remove("open");
    };
    // the card closes with its × button, Escape, or a second click on the same row
    detail.addEventListener("click", (e) => { if (e.target.closest(".dim-x")) show(null); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && openKey !== null) show(null); });
    host.addEventListener("click", (e) => {
      const b = e.target.closest(".drow");
      if (!b) return;
      const key = `${b.dataset.i}.${b.dataset.j}`;
      show(openKey === key ? null : key);
      if (openKey === null) return;
      const d = prefs.dimensions[+b.dataset.i], a = d.attributes[+b.dataset.j];
      detail.style.setProperty("--dimc", colors[+b.dataset.i]);
      const ex = examples.attributes[a.name];
      detail.innerHTML = `<button class="dim-x" type="button" aria-label="Close">&times;</button><p class="attr-kicker">${esc(d.name)}</p><h4 class="attr-name">${esc(a.name)}</h4><p class="attr-q">${esc(a.question)}</p><div class="settings">` +
        a.settings.map((s) => `<div class="setting-card"><b>${esc(s.name)}</b><p>${esc(s.does)}</p></div>`).join("") + `</div>` +
        (ex ? `<div class="example"><p class="ex-req"><span class="ex-tag">Example</span>${ex.request ? `User A: “${esc(ex.request)}”` : esc(ex.situation)}</p><div class="ex-rows">` +
          a.settings.map((s) => `<div class="ex-row"><b>${esc(s.name)}</b><p>${esc(ex.replies[s.name])}</p></div>`).join("") + `</div></div>` : "");
      detail.classList.add("open");
    });
  }

  function initCopy() {
    const btn = $("#copy-bib");
    if (!btn) return;
    btn.addEventListener("click", async () => {
      try { await navigator.clipboard.writeText($("#bibtex").textContent); btn.textContent = "Copied"; }
      catch (e) { btn.textContent = "Select and copy"; }
      setTimeout(() => { btn.textContent = "Copy"; }, 1600);
    });
  }

  // On-page navigation down the left side on wide screens: one numbered link per [data-toc] section, its sub-blocks
  // underneath; it appears once the hero is scrolled past, marks the part being read and colours the bar beside it.
  function initToc() {
    const items = $$("[data-toc]");
    const nav = document.createElement("nav");
    nav.className = "toc";
    nav.setAttribute("aria-label", "On this page");
    let n = 0;
    nav.innerHTML = items.map((el) => { const sub = el.classList.contains("sub-block") || el.hasAttribute("data-toc-sub");
      return `<a href="#${el.id}"${sub ? ' class="sub"' : ""}>${sub ? "" : `<span class="n">${String(++n).padStart(2, "0")}</span>`}${esc(el.dataset.toc)}</a>`; }).join("");
    document.body.appendChild(nav);
    const links = $$("a", nav);
    const update = () => {
      let cur = -1;
      items.forEach((el, i) => { if (el.getBoundingClientRect().top < innerHeight * 0.35) cur = i; });
      // parts shown side by side (same top) are being read together, so they light up together
      const curTop = cur >= 0 ? items[cur].getBoundingClientRect().top : NaN;
      links.forEach((a, i) => a.classList.toggle("on", Math.abs(items[i].getBoundingClientRect().top - curTop) < 4));
      nav.classList.toggle("show", cur >= 0 && $("#overview").getBoundingClientRect().bottom < nav.getBoundingClientRect().top);   // not over the globe
      // the bar is coloured only beside the part being read, not from the top down to it
      const on = links.filter((a) => a.classList.contains("on"));
      if (on.length) { const last = on[on.length - 1];
        nav.style.setProperty("--toc-top", `${on[0].offsetTop}px`);
        nav.style.setProperty("--toc-h", `${last.offsetTop + last.offsetHeight - on[0].offsetTop}px`); }
    };
    addEventListener("scroll", update, { passive: true });
    update();
  }

  async function initOverview() {
    initReactions();
    initToc();
    initRecall();
    initCopy();
    const [lb, prefs, examples] = await Promise.all([loadJSON("data/leaderboard.json"), loadJSON("data/preferences.json"), loadJSON("data/pref_examples.json")]);
    initPreview(lb);
    initDims(prefs, examples);
  }

  // ======================================================================
  // Leaderboard
  // ======================================================================
  async function initLeaderboard() {
    const [lb, mex] = await Promise.all([loadJSON("data/leaderboard.json"), loadJSON("data/metric_examples.json")]);
    const noEx = Object.keys(lb.metrics).filter((mk) => !mex.metrics[mk]?.text || !mex.metrics[mk]?.calc);
    if (noEx.length) throw new Error(`metric_examples.json: no example for ${noEx.join(", ")}`);
    const views = ["Overall", ...lb.dimensions];
    // "By user": one column per user (the mean of that user's eight backbone cells), one metric at a time; it is
    // opened by leaderboard.html#by-user (the Demo pages link there)
    const BY_USER = "By user";
    for (const c of [...lb.memory_systems, ...lb.reference_conditions]) for (const mk of lb.by_user_metrics) for (const u of USERS) {
      if (typeof lb.by_user[c]?.[mk]?.[`User ${u.id}`] !== "number") throw new Error(`leaderboard.json: by_user["${c}"].${mk} has no User ${u.id}`);
    }
    for (const m of lb.models) if (!lb.model_info[m]?.logo || !lb.model_info[m]?.company) throw new Error(`leaderboard.json: model_info has no logo or company for ${m}`);
    const modelTag = (m) => `<span class="mtag"><img src="${esc(lb.model_info[m].logo)}" alt="${esc(lb.model_info[m].company)}" title="${esc(lb.model_info[m].company)}">${esc(m)}</span>`;
    const tagOf = (key) => { const [c, m] = key.split("|"); return !c ? `${modelTag(m)}<span>· average</span>` : m ? `<span>${esc(c)} ·</span>${modelTag(m)}` : esc(c); };
    const st = {
      view: location.hash === "#by-user" ? BY_USER : [...views, BY_USER].includes(store.get("lb.view")) ? store.get("lb.view") : "Overall",
      rank: store.get("lb.rank") === "model" ? "model" : "memory",
      metric: "PSA",
      userMetric: lb.by_user_metrics.includes(store.get("lb.userMetric")) ? store.get("lb.userMetric") : "PSA",
      open: new Set(),
      pins: new Set(Array.isArray(store.get("lb.pins")) ? store.get("lb.pins") : []),
    };
    if (lb.views_metrics[st.view]?.includes(store.get("lb.metric"))) st.metric = store.get("lb.metric");
    const keyOf = (c, m) => (m ? `${c}|${m}` : c);
    const valueOf = (key, metric) => {
      const [c, m] = key.split("|");
      if (!c) return lb.model_means[st.view][m][metric];   // a model's average over the four memory systems
      const e = lb.views[st.view][c][metric];
      return m ? e.models[m] : e.mean;
    };
    const labelOf = (key) => key.split("|").filter(Boolean).join(" · ");
    const styleOf = (key) => { const c = key.split("|")[0]; return c ? memStyle(c) : ""; };

    const viewSeg = $("#view-seg");
    viewSeg.innerHTML = [...views, BY_USER].map((v) => `<button type="button" data-v="${esc(v)}">${esc(v)}</button>`).join("");
    viewSeg.addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b) return;
      st.view = b.dataset.v;
      if (st.view !== BY_USER && !lb.views_metrics[st.view].includes(st.metric)) st.metric = "PSA";
      render();
    });
    const rankSeg = $("#rank-seg");
    rankSeg.addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b) return;
      st.rank = b.dataset.r;
      render();
    });
    const buSeg = $("#bu-metric-seg");
    buSeg.innerHTML = lb.by_user_metrics.map((mk) => `<button type="button" data-m="${mk}">${mk}</button>`).join("") + `<span class="bu-name" id="bu-name"></span>`;
    buSeg.addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b) return;
      st.userMetric = b.dataset.m;
      render();
    });

    const cell = (v, mk, isSel, rand) => {
      const m = lb.metrics[mk];
      const r = rand != null ? `<span class="rand" style="left:${pct(rand, m)}%;top:-3px;bottom:-3px"></span>` : "";
      return `<td class="${isSel ? "sel" : ""}"><div class="cell"><span class="num">${fmt(v, m.decimals)}</span>` +
        `<span class="track"><span class="fill" style="width:${pct(v, m)}%"></span>${r}</span></div></td>`;
    };
    const pinBtn = (key) => `<button class="pin" type="button" data-pin="${esc(key)}" aria-pressed="${st.pins.has(key)}" aria-label="Pin ${esc(labelOf(key))} to compare">${ICON.pin}</button>`;
    const rowHTML = (c, cls) => {
      const metrics = lb.views_metrics[st.view];
      const e = lb.views[st.view][c];
      const rand = (mk) => (st.view === "Overall" && mk === "PSA" ? lb.random_selection_psa : null);
      const expanded = st.open.has(c);
      let h = `<tr class="sys ${cls}" ${memStyle(c)} data-c="${esc(c)}" aria-expanded="${expanded}">` +
        `<td class="pin-col">${pinBtn(c)}</td><td class="name"><span class="swatch"></span>${esc(c)}<span class="chev">${ICON.chev}</span></td>` +
        metrics.map((mk) => cell(e[mk].mean, mk, mk === st.metric, rand(mk))).join("") + `</tr>`;
      if (expanded) {
        lb.models.forEach((m) => {
          h += `<tr class="model ${cls}" ${memStyle(c)}><td class="pin-col">${pinBtn(keyOf(c, m))}</td><td class="name">${modelTag(m)}</td>` +
            metrics.map((mk) => cell(e[mk].models[m], mk, mk === st.metric, rand(mk))).join("") + `</tr>`;
        });
      }
      return h;
    };

    // "Rank by model": a row is a backbone averaged over the four memory systems, and opens to each of them
    const modelRowHTML = (m, cls) => {
      const metrics = lb.views_metrics[st.view], key = keyOf("", m), expanded = st.open.has(key);
      const rand = (mk) => (st.view === "Overall" && mk === "PSA" ? lb.random_selection_psa : null);
      let h = `<tr class="sys ${cls}" data-c="${esc(key)}" aria-expanded="${expanded}"><td class="pin-col">${pinBtn(key)}</td>` +
        `<td class="name">${modelTag(m)}<span class="chev">${ICON.chev}</span></td>` +
        metrics.map((mk) => cell(valueOf(key, mk), mk, mk === st.metric, rand(mk))).join("") + `</tr>`;
      if (expanded) [...lb.memory_systems].sort((a, b) => valueOf(keyOf(b, m), st.metric) - valueOf(keyOf(a, m), st.metric)).forEach((c) => {
        h += `<tr class="model" ${memStyle(c)}><td class="pin-col">${pinBtn(keyOf(c, m))}</td><td class="name"><span class="swatch"></span>${esc(c)}</td>` +
          metrics.map((mk) => cell(valueOf(keyOf(c, m), mk), mk, mk === st.metric, rand(mk))).join("") + `</tr>`;
      });
      return h;
    };

    function renderCompare() {
      const box = $("#compare");
      const pins = [...st.pins].filter((k) => k.startsWith("|") ? lb.model_means[st.view][k.slice(1)] : lb.views[st.view][k.split("|")[0]]);
      box.classList.toggle("show", pins.length > 0);
      if (!pins.length) return;
      $("#compare-grid").innerHTML = lb.views_metrics[st.view].map((mk) => {
        const m = lb.metrics[mk];
        return `<div><h4>${mk}</h4>` + pins.map((k) => {
          const v = valueOf(k, mk);
          const ref = lb.reference_conditions.includes(k.split("|")[0]) ? " ref" : "";
          return `<div class="cbar${ref}" ${styleOf(k)}><span class="lbl">${tagOf(k)}</span><span class="track"><span class="fill" style="width:${pct(v, m)}%"></span></span><span class="v">${fmt(v, m.decimals)}</span></div>`;
        }).join("") + `</div>`;
      }).join("");
    }

    // rows: the memory systems by their four-user average, then the reference rows; in each user's column (and the
    // average's) the highest memory system is highlighted, reference rows never
    function renderByUser() {
      const mk = st.userMetric, m = lb.metrics[mk];
      const cols = [...USERS, null];   // null: the four-user average, as in the main table
      const val = (c, u) => (u ? lb.by_user[c][mk][`User ${u.id}`] : lb.views.Overall[c][mk].mean);
      const best = cols.map((u) => Math.max(...lb.memory_systems.map((c) => val(c, u))));
      const sorted = [...lb.memory_systems].sort((a, b) => val(b, null) - val(a, null));
      const row = (c, ref) => `<tr class="bu${ref ? " ref" : ""}" ${memStyle(c)}><td class="name">${esc(c)}</td>` + cols.map((u, i) => {
        const v = val(c, u), top = !ref && v === best[i];
        return `<td class="${u ? "" : "avg"}${top ? " best" : ""}"><div class="cell"><span class="num">${fmt(v, m.decimals)}</span>` +
          (top ? `<span class="sr">, highest${u ? ` for User ${u.id}` : " average"}</span>` : "") +
          `<span class="track"><span class="fill" style="width:${pct(v, m)}%"></span></span></div></td>`;
      }).join("") + `</tr>`;
      $("#bu-name").textContent = `${m.name} (${m.unit})`;
      $("#lb-table").innerHTML =
        `<colgroup><col class="name-col">${cols.map(() => "<col>").join("")}</colgroup>` +
        `<thead><tr><th class="name-col">Memory</th>` +
        USERS.map((u) => `<th class="u" scope="col"><a href="demo.html?user=${u.key}" title="User ${u.id}'s demo">${avatar(u)}<span>User ${u.id}</span></a></th>`).join("") +
        `<th class="avg" scope="col">Average</th></tr></thead><tbody>` +
        sorted.map((c) => row(c, false)).join("") +
        `<tr class="ref-sep"><td colspan="${cols.length + 1}">Reference</td></tr>` +
        lb.reference_conditions.map((c) => row(c, true)).join("") + `</tbody>`;
    }

    function render() {
      store.set("lb.view", st.view); store.set("lb.rank", st.rank); store.set("lb.metric", st.metric); store.set("lb.userMetric", st.userMetric); store.set("lb.pins", [...st.pins]);
      $$("button", viewSeg).forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === st.view)));
      const byUser = st.view === BY_USER;
      const byModel = !byUser && st.rank === "model";
      $$("button", rankSeg).forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.r === st.rank)));
      rankSeg.hidden = byUser; $("#bm-lead").hidden = !byModel; $("#lb-lead").hidden = byUser || byModel; $("#bu-lead").hidden = !byUser; buSeg.hidden = !byUser;
      if (byUser !== (location.hash === "#by-user")) history.replaceState(null, "", byUser ? "#by-user" : location.pathname + location.search);
      if (byUser) {
        $$("button", buSeg).forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.m === st.userMetric)));
        renderByUser();
        $("#lb-notes-rand").style.display = "none";
        $("#lb-notes-dim").style.display = "";
        $("#compare").classList.remove("show");   // pins belong to the main table
        return;
      }
      const metrics = lb.views_metrics[st.view];
      const rows = byModel
        ? [...lb.models].sort((a, b) => valueOf(`|${b}`, st.metric) - valueOf(`|${a}`, st.metric)).map((m, i) => modelRowHTML(m, i === 0 ? "top" : "")).join("")
        : [...lb.memory_systems].sort((a, b) => valueOf(b, st.metric) - valueOf(a, st.metric)).map((c, i) => rowHTML(c, i === 0 ? "top" : "")).join("") +
          `<tr class="ref-sep"><td colspan="${metrics.length + 2}">Reference</td></tr>` + lb.reference_conditions.map((c) => rowHTML(c, "ref")).join("");
      $("#lb-table").innerHTML =
        `<colgroup><col class="pin-col"><col class="name-col">${metrics.map(() => "<col>").join("")}</colgroup>` +
        `<thead><tr><th class="pin-col"><span class="sr">Pin</span></th><th class="name-col">${byModel ? "Model" : "Memory"}</th>` +
        metrics.map((mk) => { const md = lb.metrics[mk];   // click sorts by the column; hover or focus shows what it measures
          return `<th class="m${mk === st.metric ? " sel" : ""}" data-m="${mk}" scope="col" tabindex="0">${mk}` +
            `<span class="tip" role="tooltip"><img src="assets/metric_${mk.toLowerCase()}.jpg" alt=""><b>${esc(md.name)} (${mk}, ${esc(md.unit)})</b><span>${esc(md.definition)}</span></span></th>`; }).join("") + `</tr></thead><tbody>` +
        rows + `</tbody>`;
      $("#lb-notes-rand").style.display = st.view === "Overall" && metrics.includes("PSA") ? "" : "none";
      $("#lb-notes-dim").style.display = st.view === "Overall" ? "none" : "";
      $("#rand-val").textContent = fmt(lb.random_selection_psa, 1);
      renderCompare();
    }

    // one card per metric under the table: a picture of what it measures, its full name and definition; a click
    // opens an example calculation below the cards, a second click on the same card closes it
    $("#mcards").innerHTML = Object.entries(lb.metrics).map(([mk, m]) => `<button class="mcard card" type="button" data-m="${mk}" aria-expanded="false" aria-controls="mex">` +
      `<img src="assets/metric_${mk.toLowerCase()}.jpg" alt=""><h3>${esc(m.name)} (${mk}, ${esc(m.unit)})</h3><p>${esc(m.definition)}</p>` +
      `<span class="mcard-more">Example</span></button>`).join("");
    $("#mcards").addEventListener("click", (e) => {
      const card = e.target.closest(".mcard");
      if (!card) return;
      const open = card.getAttribute("aria-expanded") !== "true";
      $$(".mcard", $("#mcards")).forEach((c) => c.setAttribute("aria-expanded", String(open && c === card)));
      const box = $("#mex"), mk = card.dataset.m, ex = mex.metrics[mk];
      box.hidden = !open;
      if (open) box.innerHTML = `<h3>Example: ${esc(lb.metrics[mk].name)} (${mk})</h3><p>${esc(ex.text)}</p><p class="mex-calc">${esc(ex.calc)}</p>`;
    });

    $("#lb-table").addEventListener("click", (e) => {
      const pin = e.target.closest("[data-pin]");
      if (pin) {
        const k = pin.dataset.pin;
        st.pins.has(k) ? st.pins.delete(k) : st.pins.add(k);
        render(); return;
      }
      const th = e.target.closest("th[data-m]");
      if (th) { st.metric = th.dataset.m; render(); return; }
      const tr = e.target.closest("tr.sys");
      if (tr) { const c = tr.dataset.c; st.open.has(c) ? st.open.delete(c) : st.open.add(c); render(); }
    });
    $("#lb-table").addEventListener("keydown", (e) => {
      const th = e.target.closest("th[data-m]");
      if (th && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); st.metric = th.dataset.m; render(); $(`th[data-m="${st.metric}"]`).focus(); }
    });
    $("#compare-clear").addEventListener("click", () => { st.pins.clear(); render(); });
    render();
  }

  // ======================================================================
  // Demo: demo.js (loaded before this file) gets the shared helpers
  // ======================================================================
  function initDemo() {
    if (!window.MPBDemo) throw new Error("demo.js did not load");
    return window.MPBDemo.init({ store, esc, loadJSON, USERS, avatar, $, $$ });
  }

  // ---------- boot ----------
  const page = document.body.dataset.page;
  renderTopbar(page);
  const run = { overview: initOverview, leaderboard: initLeaderboard, demo: initDemo }[page];
  Promise.resolve(run && run()).catch((err) => {
    console.error(err);
    const box = document.createElement("p");
    box.className = "wrap muted";
    box.textContent = "Some content could not be loaded: " + err.message;
    document.body.appendChild(box);
  }).finally(initReveal);
})();

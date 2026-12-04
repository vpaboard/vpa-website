/* Venice Pier Association - data layer and page behavior. No dependencies. */
(function () {
  "use strict";
  var CFG = window.VPA_CONFIG || {};
  var SHEETS = CFG.sheets || {};
  var CACHE_MIN = typeof CFG.cacheMinutes === "number" ? CFG.cacheMinutes : 5;
  var MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  var MONTHS_LONG = ["January","February","March","April","May","June","July","August","September","October","November","December"];
  var DAYS_LONG = ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
  var SETTINGS = {};

  /* ---------- helpers ---------- */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function el(tag, attrs, kids) {
    var n = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      if (attrs[k] === null || attrs[k] === undefined || attrs[k] === false) return;
      if (k === "text") n.textContent = attrs[k];
      else n.setAttribute(k, attrs[k] === true ? "" : attrs[k]);
    });
    (kids || []).forEach(function (c) { if (c) n.appendChild(typeof c === "string" ? document.createTextNode(c) : c); });
    return n;
  }
  function clear(n) { while (n.firstChild) n.removeChild(n.firstChild); }
  function safeUrl(u) {
    if (!u) return "";
    u = String(u).trim();
    if (!/^https?:\/\//i.test(u)) return "";
    try { var p = new URL(u); return (p.protocol === "http:" || p.protocol === "https:") ? p.href : ""; } catch (e) { return ""; }
  }
  // Website or Instagram cell -> {href, label} or null
  function webLink(v) {
    v = (v || "").trim();
    if (!v) return null;
    if (v.charAt(0) === "@") {
      var h = v.slice(1).replace(/[^A-Za-z0-9._]/g, "");
      return h ? { href: "https://instagram.com/" + h, label: "@" + h } : null;
    }
    if (!/^https?:\/\//i.test(v)) {
      if (/\s/.test(v) || /^[a-z][a-z0-9+.\-]*:/i.test(v)) return null;
      if (v.indexOf(".") === -1) { var h2 = v.replace(/[^A-Za-z0-9._]/g, ""); return h2 ? { href: "https://instagram.com/" + h2, label: "@" + h2 } : null; }
      v = "https://" + v;
    }
    var href = safeUrl(v);
    if (!href) return null;
    var label = href.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "");
    return { href: href, label: label };
  }
  function parseDate(s) {
    s = (s || "").trim();
    var m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s);
    var y, mo, d;
    if (m) { y = +m[1]; mo = +m[2]; d = +m[3]; }
    else {
      m = /^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/.exec(s);
      if (!m) return null;
      mo = +m[1]; d = +m[2]; y = +m[3]; if (y < 100) y += 2000;
    }
    var dt = new Date(y, mo - 1, d);
    return (dt.getFullYear() === y && dt.getMonth() === mo - 1 && dt.getDate() === d) ? dt : null;
  }
  function iso(d) { return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
  function today() { var n = new Date(); return new Date(n.getFullYear(), n.getMonth(), n.getDate()); }
  function initials(name) {
    var w = String(name || "").replace(/[^A-Za-z0-9 ]/g, " ").split(/\s+/).filter(Boolean);
    return ((w[0] || "?").charAt(0) + (w[1] ? w[1].charAt(0) : "")).toUpperCase();
  }
  function notNo(v) { return String(v || "").trim().toLowerCase() !== "no"; }

  /* ---------- CSV ---------- */
  function parseCSV(text) {
    var rows = [], row = [], f = "", q = false, i = 0, c;
    text = String(text || "").replace(/^﻿/, "");
    while (i < text.length) {
      c = text.charAt(i);
      if (q) {
        if (c === '"') { if (text.charAt(i + 1) === '"') { f += '"'; i++; } else q = false; }
        else f += c;
      } else if (c === '"') q = true;
      else if (c === ",") { row.push(f); f = ""; }
      else if (c === "\n" || c === "\r") {
        if (c === "\r" && text.charAt(i + 1) === "\n") i++;
        row.push(f); f = ""; rows.push(row); row = [];
      } else f += c;
      i++;
    }
    if (f !== "" || row.length) { row.push(f); rows.push(row); }
    return rows.filter(function (r) { return r.some(function (x) { return String(x).trim() !== ""; }); });
  }
  function toObjects(rows) {
    if (!rows.length) return [];
    var head = rows[0].map(function (h) { return String(h).trim().toLowerCase(); });
    return rows.slice(1).map(function (r) {
      var o = {};
      head.forEach(function (h, i) { o[h] = (r[i] === undefined ? "" : String(r[i])).trim(); });
      return o;
    });
  }

  /* ---------- sample data (used when a sheet URL is empty or fails) ---------- */
  function sampleEvents() {
    var t = today(), out = [];
    var defs = [
      ["[Sample] Second Saturdays", "Community", 9],
      ["[Sample] Open member meeting", "Members", 16],
      ["[Sample] Quarterly member mixer", "Members", 30],
      ["[Sample] Friends of the Venice Pier beach cleanup", "Friends of the Pier", 44]
    ];
    defs.forEach(function (d) {
      var dt = new Date(t.getFullYear(), t.getMonth(), t.getDate() + d[2]);
      out.push({ date: iso(dt), "start time": "[Time]", "end time": "", title: d[0], location: "[Place]", type: d[1], description: "[Sample event. Add real events in the Events tab of the VPA sheet.]", link: "", show: "Yes" });
    });
    return out;
  }
  var SAMPLE = {
    settings: [],
    events: sampleEvents,
    news: [
      { date: "", title: "[Issue] Parking and access", summary: "[One-line summary of where this stands and what members can do.]", link: "", show: "Yes" },
      { date: "", title: "[Issue] Pier area cleanliness", summary: "[One-line summary of where this stands and what members can do.]", link: "", show: "Yes" },
      { date: "", title: "[Update] Second Saturdays returning", summary: "[One-line summary of the dates and how to take part.]", link: "", show: "Yes" }
    ],
    board: [
      { name: "[Name]", role: "President", business: "[Business]" },
      { name: "[Name]", role: "Vice President", business: "[Business]" },
      { name: "[Name]", role: "Treasurer", business: "[Business]" },
      { name: "[Name]", role: "Secretary", business: "[Business]" }
    ],
    testimonials: [
      { quote: "[Quote from a member business owner about why they joined and what it has done for them.]", name: "[Owner name]", business: "[Business name]", street: "Washington Blvd" },
      { quote: "[Quote from a second member, ideally a different type of business.]", name: "[Owner name]", business: "[Business name]", street: "Pacific Ave" }
    ],
    directory: [
      { "business name": "[Member business]", category: "Food & drink", address: "Washington Blvd", "website or instagram": "", "member discount": "[10% off for VPA members]", "photo file": "" },
      { "business name": "[Member business]", category: "Retail", address: "Pacific Ave", "website or instagram": "", "member discount": "", "photo file": "" },
      { "business name": "[Member business]", category: "Wellness", address: "Ocean Front Walk", "website or instagram": "", "member discount": "[details]", "photo file": "" },
      { "business name": "[Member business]", category: "Services", address: "Speedway", "website or instagram": "", "member discount": "", "photo file": "" },
      { "business name": "[Member business]", category: "Hospitality", address: "Venice Way", "website or instagram": "", "member discount": "[details]", "photo file": "" },
      { "business name": "[Member business]", category: "Food & drink", address: "Lincoln Blvd", "website or instagram": "", "member discount": "", "photo file": "" }
    ]
  };

  /* ---------- fetch + cache ---------- */
  var memo = {};
  function getData(name) {
    if (memo[name]) return memo[name];
    var url = SHEETS[name];
    var fallback = function (why) {
      if (window.console && console.info) console.info("[VPA] Using sample data for '" + name + "' (" + why + ").");
      var s = SAMPLE[name];
      return typeof s === "function" ? s() : s;
    };
    if (!url) { memo[name] = Promise.resolve(fallback("no sheet URL set in config.js")); return memo[name]; }
    var key = "vpa:" + url, cached = null;
    try {
      var raw = sessionStorage.getItem(key);
      if (raw) cached = JSON.parse(raw);
      if (cached && Date.now() - cached.t < CACHE_MIN * 60000) { memo[name] = Promise.resolve(toObjects(parseCSV(cached.csv))); return memo[name]; }
    } catch (e) { cached = null; }
    memo[name] = fetch(url).then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.text();
    }).then(function (csv) {
      try { sessionStorage.setItem(key, JSON.stringify({ t: Date.now(), csv: csv })); } catch (e) {}
      return toObjects(parseCSV(csv));
    }).catch(function (err) {
      if (cached) return toObjects(parseCSV(cached.csv));
      return fallback("fetch failed: " + err.message);
    });
    return memo[name];
  }

  /* ---------- settings ---------- */
  function applySettings(rows) {
    SETTINGS = {};
    rows.forEach(function (r) { var k = (r.key || "").trim().toLowerCase(); if (k) SETTINGS[k] = (r.value || "").trim(); });
    $$("[data-setting]").forEach(function (n) { var v = SETTINGS[n.getAttribute("data-setting")]; if (v) n.textContent = v; });
    $$("[data-setting-href]").forEach(function (n) {
      var k = n.getAttribute("data-setting-href"), v = SETTINGS[k], href = "";
      if (!v) return;
      if (/_email$/.test(k)) {
        if (/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(v)) {
          href = "mailto:" + v;
          var subj = n.getAttribute("data-subject");
          if (subj) href += "?subject=" + encodeURIComponent(subj);
        }
      } else if (/_phone$/.test(k)) {
        var digits = v.replace(/[^\d+]/g, ""); if (digits) href = "tel:" + digits;
      } else href = safeUrl(v);
      if (href) { n.setAttribute("href", href); n.removeAttribute("hidden"); }
    });
  }

  /* ---------- renderers ---------- */
  function fmtTime(e) {
    var a = e["start time"], b = e["end time"];
    return a && b ? a + " to " + b : (a || "");
  }
  function renderEvents(box, rows) {
    var limit = parseInt(box.getAttribute("data-limit"), 10) || 0, full = box.getAttribute("data-full") === "1";
    var t = today();
    var list = rows.map(function (r) { r._d = parseDate(r.date); return r; }).filter(function (r) {
      return r._d && r._d >= t && notNo(r.show) && r.title;
    }).sort(function (a, b) { return a._d - b._d; });
    if (limit) list = list.slice(0, limit);
    clear(box);
    if (!list.length) { box.appendChild(el("li", null, [el("p", { class: "empty", text: "No upcoming events are listed right now. Check back soon." })])); return; }
    list.forEach(function (e) {
      var d = e._d, meta = [fmtTime(e), e.location].filter(Boolean).join(" · ");
      var info = [
        el("h3", { class: "h3", text: e.title }),
        el("p", { text: meta || "Details to come" })
      ];
      if (full && e.description) info.push(el("p", { class: "ev-desc", text: e.description }));
      var link = safeUrl(e.link);
      if (full && link) info.push(el("p", { class: "ev-more" }, [el("a", { href: link, rel: "noopener noreferrer", text: "More information" })]));
      var li = el("li", { class: "ev" }, [
        el("div", { class: "ev-date" }, [
          el("div", { class: "ev-mon", "aria-hidden": "true", text: MONTHS[d.getMonth()] }),
          el("div", { class: "ev-day", "aria-hidden": "true", text: String(d.getDate()) }),
          el("time", { class: "sr", datetime: iso(d), text: DAYS_LONG[d.getDay()] + ", " + MONTHS_LONG[d.getMonth()] + " " + d.getDate() + ", " + d.getFullYear() })
        ]),
        el("div", null, info),
        e.type ? el("span", { class: "ev-type", text: e.type }) : null
      ]);
      box.appendChild(li);
    });
  }

  function renderNews(box, rows) {
    var limit = parseInt(box.getAttribute("data-limit"), 10) || 3;
    var list = rows.filter(function (r) { return notNo(r.show) && r.title; }).map(function (r) { r._d = parseDate(r.date); return r; })
      .sort(function (a, b) { return (b._d ? b._d.getTime() : 0) - (a._d ? a._d.getTime() : 0); }).slice(0, limit);
    var section = box.closest("section");
    if (!list.length) { if (section) section.hidden = true; return; }
    if (section) section.hidden = false;
    clear(box);
    list.forEach(function (n) {
      var d = n._d ? MONTHS[n._d.getMonth()] + " " + n._d.getDate() + ", " + n._d.getFullYear() : "[Date]";
      var kids = [el("p", { class: "date num", text: d }), el("h3", { class: "h3", text: n.title })];
      if (n.summary) kids.push(el("p", { text: n.summary }));
      var link = safeUrl(n.link);
      if (link) kids.push(el("p", null, [el("a", { href: link, rel: "noopener noreferrer", text: "Read more" })]));
      box.appendChild(el("article", { class: "card news-card" }, kids));
    });
  }

  function renderBoard(box, rows) {
    var list = rows.filter(function (r) { return r.name; });
    var wrap = box.closest("[data-board-wrap]") || box;
    if (!list.length) { wrap.hidden = true; return; }
    clear(box);
    list.forEach(function (b) {
      var sub = [b.role, b.business].filter(Boolean).join(" · ");
      box.appendChild(el("li", null, [el("strong", { text: b.name }), sub ? el("br") : null, sub ? el("span", { text: sub }) : null]));
    });
    wrap.hidden = false;
  }

  function renderTestimonials(box, rows) {
    var list = rows.filter(function (r) { return r.quote; });
    var holder = $("[data-testimonials-wrap]");
    if (!list.length) { if (holder) holder.hidden = true; fromMembersCheck(); return; }
    clear(box);
    list.forEach(function (t) {
      var who = [t.business, t.street].filter(Boolean).join(", ");
      var cap = el("figcaption", null, [el("strong", { text: t.name || "A member" })]);
      if (who) cap.appendChild(document.createTextNode(", " + who));
      box.appendChild(el("figure", { class: "quote" }, [el("blockquote", { text: "“" + t.quote + "”" }), cap]));
    });
    if (holder) holder.hidden = false;
    fromMembersCheck();
  }
  function fromMembersCheck() {
    var sec = $("[data-from-members]");
    if (!sec) return;
    var t = $("[data-testimonials-wrap]"), m = $("[data-member-names-wrap]");
    sec.hidden = (!t || t.hidden) && (!m || m.hidden);
  }
  function renderMemberNames(box, rows) {
    var names = rows.map(function (r) { return r["business name"]; }).filter(Boolean).slice(0, 8);
    var holder = $("[data-member-names-wrap]");
    if (!names.length) { if (holder) holder.hidden = true; fromMembersCheck(); return; }
    clear(box);
    names.forEach(function (n) { box.appendChild(el("li", { text: n })); });
    if (holder) holder.hidden = false;
    fromMembersCheck();
  }

  function memberCard(r) {
    var name = r["business name"] || "[Member business]";
    var photo = (r["photo file"] || "").trim();
    var photoBox;
    if (photo && /^[A-Za-z0-9][A-Za-z0-9._ \-]*$/.test(photo) && photo.indexOf("..") === -1) {
      photoBox = el("div", { class: "member-photo has-img" }, [el("img", { src: "assets/members/" + encodeURIComponent(photo), alt: "Photo of " + name, loading: "lazy", width: "400", height: "150" })]);
    } else {
      photoBox = el("div", { class: "member-photo", "aria-hidden": "true" }, [el("span", { class: "initials", text: initials(name) })]);
    }
    var body = [];
    if (r.category) body.push(el("p", { class: "member-cat", text: r.category }));
    body.push(el("h3", { text: name }));
    if (r.address) body.push(el("p", { text: r.address }));
    var w = webLink(r["website or instagram"]);
    if (w) body.push(el("p", { class: "m-link" }, [el("a", { href: w.href, rel: "noopener noreferrer", text: w.label })]));
    var disc = (r["member discount"] || "").trim();
    if (disc) body.push(el("p", { class: "tag", text: "Member discount: " + disc }));
    return el("article", { class: "member" }, [photoBox, el("div", { class: "member-body" }, body)]);
  }

  function renderDirectory(box, rows) {
    var limit = parseInt(box.getAttribute("data-limit"), 10) || 0;
    var chipsBox = $("[data-dir-chips]"), search = $("[data-dir-search]"), status = $("[data-dir-status]");
    var list = rows.filter(function (r) { return r["business name"]; });
    var seen = {}, cats = [];
    list.forEach(function (r) {
      var c = (r.category || "").trim(), k = c.toLowerCase();
      if (c && !seen[k]) { seen[k] = c; cats.push(c); }
    });
    cats.sort(function (a, b) { return a.localeCompare(b); });
    var state = { cat: "", q: "" };

    function draw() {
      var q = state.q.toLowerCase();
      var shown = list.filter(function (r) {
        if (state.cat && (r.category || "").trim().toLowerCase() !== state.cat) return false;
        if (!q) return true;
        return [r["business name"], r.category, r.address, r["member discount"]].join(" ").toLowerCase().indexOf(q) !== -1;
      });
      var total = shown.length;
      if (limit) shown = shown.slice(0, limit);
      clear(box);
      if (!shown.length) box.appendChild(el("p", { class: "empty", text: "No member businesses match. Try another category or search." }));
      shown.forEach(function (r) { box.appendChild(memberCard(r)); });
      if (status) status.textContent = total === list.length && !state.cat && !q ? list.length + " member businesses" : "Showing " + total + " of " + list.length + " member businesses";
      if (chipsBox) $$("button", chipsBox).forEach(function (b) { b.setAttribute("aria-pressed", String((b.getAttribute("data-cat") || "") === state.cat)); });
    }
    if (chipsBox) {
      clear(chipsBox);
      [""].concat(cats).forEach(function (c) {
        var b = el("button", { type: "button", class: "chip", "data-cat": c.toLowerCase(), "aria-pressed": "false", text: c || "All" });
        b.addEventListener("click", function () { state.cat = c.toLowerCase(); draw(); });
        chipsBox.appendChild(b);
      });
    }
    if (search) search.addEventListener("input", function () { state.q = search.value.trim(); draw(); });
    draw();
  }

  /* ---------- page wiring ---------- */
  function init() {
    var jobs = [];
    if ($("[data-setting],[data-setting-href]")) jobs.push(getData("settings").then(applySettings));
    var map = [
      ["[data-vpa=events]", "events", renderEvents],
      ["[data-vpa=news]", "news", renderNews],
      ["[data-vpa=board]", "board", renderBoard],
      ["[data-vpa=testimonials]", "testimonials", renderTestimonials],
      ["[data-vpa=directory]", "directory", renderDirectory],
      ["[data-vpa=member-names]", "directory", renderMemberNames]
    ];
    map.forEach(function (m) {
      var box = $(m[0]);
      if (box) jobs.push(getData(m[1]).then(function (rows) { m[2](box, rows); }));
    });
    Promise.all(jobs).catch(function (e) { if (window.console) console.info("[VPA] render issue:", e); });
  }

  /* ---------- menu ---------- */
  function initMenu() {
    var btn = $(".menu-btn"), panel = $("#site-menu");
    if (!btn || !panel) return;
    btn.addEventListener("click", function () {
      var open = panel.classList.toggle("open");
      btn.setAttribute("aria-expanded", String(open));
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && panel.classList.contains("open")) { panel.classList.remove("open"); btn.setAttribute("aria-expanded", "false"); btn.focus(); }
    });
  }

  /* ---------- application form ---------- */
  function initForm() {
    var form = $("#apply-form");
    if (!form) return;
    var msg = $("#form-msg"), btn = $("button[type=submit]", form);
    var rules = [
      ["business_name", "Enter your business name."], ["owner_name", "Enter the owner's name."],
      ["email", "Enter a valid email address."], ["phone", "Enter a phone number."],
      ["address", "Enter your business address."], ["category", "Choose a category."],
      ["owner_confirm", "Please confirm that you are an owner of this business."]
    ];
    function setErr(name, text) {
      var f = form.elements[name], p = $("#err-" + name);
      if (!f || !p) return;
      p.textContent = text || "";
      if (text) f.setAttribute("aria-invalid", "true"); else f.removeAttribute("aria-invalid");
    }
    function validate() {
      var first = null, ok = true;
      rules.forEach(function (r) {
        var f = form.elements[r[0]], bad;
        if (f.type === "checkbox") bad = !f.checked;
        else {
          var v = (f.value || "").trim();
          bad = !v || (r[0] === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) || (r[0] === "phone" && v.replace(/\D/g, "").length < 7);
        }
        setErr(r[0], bad ? r[1] : "");
        if (bad) { ok = false; if (!first) first = f; }
      });
      if (first) first.focus();
      return ok;
    }
    function show(kind, nodes) {
      clear(msg);
      msg.className = "form-msg " + kind;
      nodes.forEach(function (n) { msg.appendChild(typeof n === "string" ? document.createTextNode(n) : n); });
    }
    form.addEventListener("submit", function (ev) {
      ev.preventDefault();
      clear(msg); msg.className = "form-msg";
      if (!validate()) return;
      if (form.elements.company_website.value) {          // honeypot: silently drop
        show("ok", ["Thanks! Your application is in. The Board reviews applications monthly and will email you."]);
        form.reset(); return;
      }
      var endpoint = (CFG.applicationEndpoint || "").trim();
      if (!endpoint) { show("bad", ["This form isn't connected yet."]); return; }
      btn.disabled = true; var label = btn.textContent; btn.textContent = "Sending...";
      var body = new URLSearchParams(new FormData(form));
      fetch(endpoint, { method: "POST", mode: "no-cors", body: body }).then(function () {
        show("ok", ["Thanks! Your application is in. The Board reviews applications monthly and will email you."]);
        form.reset();
      }).catch(function () {
        var mail = SETTINGS.contact_email, node;
        if (mail && /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(mail)) node = el("a", { href: "mailto:" + mail, text: mail });
        else node = document.createTextNode("[contact email]");
        show("bad", ["Sorry, something went wrong sending your application. Please try again, or email ", node, "."]);
      }).then(function () { btn.disabled = false; btn.textContent = label; });
    });
    form.addEventListener("input", function (e) { if (e.target && e.target.name && $("#err-" + e.target.name)) setErr(e.target.name, ""); });
  }

  function boot() { initMenu(); init(); initForm(); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();

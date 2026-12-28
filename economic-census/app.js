"use strict";
/* Data: data/census.js (same file as the old dashboard) and data/geo.js (map shapes, simplified).
   To update the numbers, replace data/census.js; nothing here needs to change. */

const C = window.CENSUS, D = C.districts, PROVS = C.provinces;
const NAMES = Object.keys(D).sort();
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

const state = { page: "overview", prov: "", dist: "", m: 0, ind: "all", view: "count", scatterY: "size" };

/* ---------- numbers ---------- */
const full = v => v == null ? "–" : Math.round(v).toLocaleString("en");
const short = v => v == null ? "–" : v >= 1e6 ? (v / 1e6).toLocaleString("en", { maximumFractionDigits: 2 }) + " M"
  : v >= 1e4 ? (v / 1e3).toLocaleString("en", { maximumFractionDigits: v >= 1e5 ? 0 : 1 }) + "K" : full(v);
const dec = v => v == null || !isFinite(v) ? "–" : v.toLocaleString("en", { maximumFractionDigits: 1 });
const pct = v => v == null || !isFinite(v) ? "–" : (v > 0 && v < 0.1 ? "<0.1" : v.toLocaleString("en", { maximumFractionDigits: 1 })) + "%";
const WHAT = ["businesses", "workers"];

/* a "scope" is any set of districts; totals are cached per set */
const names = (prov = state.prov, dist = state.dist) => dist ? [dist] : prov ? NAMES.filter(n => D[n].province === prov) : NAMES;
const SUMS = new Map();
function sums(list) {
  const key = list.join("|");
  if (SUMS.has(key)) return SUMS.get(key);
  const out = { psic: {}, units: {}, all: [0, 0] };
  for (const n of list) for (const set of ["psic", "units"]) for (const [k, [e, w]] of Object.entries(D[n][set])) {
    const t = out[set][k] || (out[set][k] = [0, 0]);
    t[0] += e; t[1] += w;
    if (set === "psic") { out.all[0] += e; out.all[1] += w; }
  }
  SUMS.set(key, out);
  return out;
}
const NAT = sums(NAMES);
const setOf = ind => ind[0] === "u" ? "units" : "psic";
const pick = (t, ind) => ind === "all" ? t.all : t[setOf(ind)][ind.slice(2)] || [0, 0];
const share = (list, ind, m) => { const t = sums(list); return t.all[m] ? 100 * pick(t, ind)[m] / t.all[m] : null; };
/* specialisation (location quotient): the place's share of a category divided by the national share */
const lq = (list, ind, m) => { const n = 100 * pick(NAT, ind)[m] / NAT.all[m], s = share(list, ind, m); return n && s != null ? s / n : null; };

/* ---------- names ---------- */
const SHORT = { 1: "Farming, forestry and fishing", 2: "Mining and quarrying", 3: "Manufacturing", 4: "Electricity and gas", 5: "Water and waste", 6: "Construction", 7: "Shops and trade", 8: "Transport and storage", 9: "Hotels and food", 10: "Information and communication", 11: "Banks and insurance", 12: "Real estate", 13: "Professional services", 14: "Business support services", 15: "Government and defence", 16: "Education", 17: "Health and social work", 18: "Arts and recreation", 19: "Other services", 20: "Foreign bodies", 21: "Not classified" };
const secName = k => SHORT[k] || C.sectors[k].label;
const indName = ind => ind === "all" ? "All businesses" : ind[0] === "u" ? C.units[ind.slice(2)] : secName(ind.slice(2));
const FAMILIES = {
  trade: { label: "Shops and trade", ids: ["7"] },
  make: { label: "Making and building", ids: ["3", "4", "5", "6"] },
  farm: { label: "Farming and mining", ids: ["1", "2"] },
  serv: { label: "Services, schools, health and government", ids: [] },
};
const famOf = k => Object.keys(FAMILIES).find(f => FAMILIES[f].ids.includes(k)) || "serv";
const placeName = () => state.dist || state.prov || "Pakistan";

/* ---------- icons ---------- */
const ICONS = {
  overview: "M3 3h8v10H3zM13 3h8v6h-8zM13 11h8v10h-8zM3 15h8v6H3z",
  map: "M9 4 3 6v14l6-2 6 2 6-2V4l-6 2zM9 4v14M15 6v14",
  sectors: "M12 3v9h9a9 9 0 1 1-9-9zM16 3.500A9 9 0 0 1 20.500 8H16z",
  places: "M4 21V10l8-6 8 6v11M9 21v-6h6v6M2 21h20",
  compare: "M4 4v16h16M8 14h.01M11 10h.01M15 12h.01M18 6h.01",
  data: "M3 5h18v14H3zM3 10h18M9 10v9",
  shop: "M4 10v10h16V10M3 10l2-6h14l2 6a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0zM10 20v-5h4v5",
  box: "M3 8l9-5 9 5v8l-9 5-9-5zM3 8l9 5 9-5M12 13v8",
  wrench: "M14.500 6a4 4 0 0 0 5 5L11 19.500a2.100 2.1 0 0 1-3-3L16.500 8M14.500 6a4 4 0 0 1 4-2l-2.500 2.500",
  gear: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2",
  factory: "M3 21V10l6 4v-4l6 4V5h4l2 16zM7 18h2M12 18h2",
  cattle: "M7 9C4 9 3 7 3 4c2 2 3 2 5 2h8c2 0 3 0 5-2 0 3-1 5-4 5M8 6v9a4 4 0 0 0 8 0V6M10.500 11h.01M13.500 11h.01M10 16h4",
  school: "M2 9l10-5 10 5-10 5zM6 11.500V17c3.500 2.500 8.500 2.500 12 0v-5.500M22 9v6",
  book: "M4 5a3 3 0 0 1 3-1h5v15H7a3 3 0 0 0-3 1zM20 5a3 3 0 0 0-3-1h-5v15h5a3 3 0 0 1 3 1z",
  mosque: "M5 21v-8c0-4 3-4 7-8 4 4 7 4 7 8v8M3 21h18M10 21v-4a2 2 0 0 1 4 0v4M12 5V3",
  health: "M9 3h6v6h6v6h-6v6H9v-6H3V9h6z",
  home: "M3 11 12 4l9 7M5 10v10h14V10M12 17s-3-1.700-3-3.600a1.600 1.6 0 0 1 3-.8 1.600 1.6 0 0 1 3 .8c0 1.900-3 3.600-3 3.600z",
  bed: "M3 6v14M3 16h18v4M21 16v-4a3 3 0 0 0-3-3h-8v7M6.500 12a1.500 1.500 0 1 0 0-.010",
  bank: "M3 9l9-5 9 5zM5 10v8M10 10v8M14 10v8M19 10v8M3 21h18",
  office: "M5 21V3h14v18M3 21h18M9 7h2M13 7h2M9 11h2M13 11h2M9 15h2M13 15h2",
  mail: "M3 6h18v12H3zM3 7l9 7 9-7",
  shield: "M12 3l8 3v6c0 5-3.500 7.800-8 9-4.500-1.200-8-4-8-9V6z",
  dots: "M6 12h.01M12 12h.01M18 12h.01",
};
const icon = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[n]}"/></svg>`;

/* ---------- shared pieces ---------- */
const card = (cls, title, sub, body, tools = "") => `<section class="card ${cls}"><div class="head"><div><h3>${title}</h3><p class="sub">${sub}</p></div><div class="tools">${tools}</div></div>${body}</section>`;
const seg = (key, options, label) => `<div class="seg" role="group" aria-label="${label}">${options.map(([v, t, off]) =>
  `<button type="button" data-set="${key}" data-v="${v}" aria-pressed="${String(state[key]) === String(v)}"${off ? " disabled" : ""}>${t}</button>`).join("")}</div>`;
const measureSeg = () => seg("m", [[0, "Businesses"], [1, "Workers"]], "Count businesses or workers");

function hero() {
  const list = names(), t = sums(list), [e, w] = t.all;
  const part = i => state.prov ? `${pct(100 * t.all[i] / NAT.all[i])} of the four-province total` : "Four provinces";
  let fourth;
  if (state.dist) {
    const peers = names(state.prov, "").sort((a, b) => sums([b]).all[0] - sums([a]).all[0]);
    fourth = ["Rank by number of businesses", `${peers.indexOf(state.dist) + 1} of ${peers.length}`, "districts in " + state.prov];
  } else fourth = ["Districts", list.length, state.prov ? "in " + state.prov : "in four provinces"];
  return `<div class="hero">
    <div><p>Businesses and institutions</p><b title="${full(e)}">${short(e)}</b><small>${part(0)}</small></div>
    <div><p>People working in them</p><b title="${full(w)}">${short(w)}</b><small>${part(1)}</small></div>
    <div><p>Workers per workplace</p><b>${dec(w / e)}</b><small>${state.prov ? "Four-province average: " + dec(NAT.all[1] / NAT.all[0]) : "Average size of a workplace"}</small></div>
    <div><p>${fourth[0]}</p><b>${fourth[1]}</b><small>${fourth[2]}</small></div></div>`;
}

/* ---------- treemap ---------- */
/* squarified layout: returns [item, x, y, w, h] in the units of the box */
function squarify(items, x, y, w, h) {
  const total = items.reduce((a, b) => a + b.v, 0), scale = w * h / total, out = [];
  let rest = items.map(i => ({ ...i, a: i.v * scale }));
  while (rest.length) {
    const side = Math.min(w, h);
    let row = [], worst = Infinity;
    for (const it of rest) {
      const next = [...row, it], s = next.reduce((a, b) => a + b.a, 0);
      const bad = Math.max(...next.map(n => Math.max(side * side * n.a / (s * s), s * s / (side * side * n.a))));
      if (bad > worst) break;
      row = next; worst = bad;
    }
    const s = row.reduce((a, b) => a + b.a, 0), thick = s / side;
    let at = 0;
    for (const it of row) {
      const len = it.a / thick;
      out.push(w >= h ? [it, x, y + at, thick, len] : [it, x + at, y, len, thick]);
      at += len;
    }
    if (w >= h) { x += thick; w -= thick; } else { y += thick; h -= thick; }
    rest = rest.slice(row.length);
  }
  return out;
}
function drawTree() {
  const el = $("tree");
  if (!el) return;
  const t = sums(names()), m = state.m, total = t.all[m];
  const items = [], rest = {};
  for (const [k, v] of Object.entries(t.psic)) {
    if (!v[m]) continue;
    if (v[m] / total >= 0.012) items.push({ k, fam: famOf(k), name: secName(k), v: v[m] });
    else { const r = rest[famOf(k)] || (rest[famOf(k)] = { v: 0, parts: [] }); r.v += v[m]; r.parts.push(`${secName(k)}: ${full(v[m])}`); }
  }
  for (const [fam, r] of Object.entries(rest)) items.push({ fam, name: "Smaller activities", v: r.v, parts: r.parts });
  items.sort((a, b) => b.v - a.v);
  const drawn = items.filter(i => i.v / total >= 0.004); // smaller blocks would be invisible slivers
  const W = el.clientWidth, H = el.clientHeight;
  el.innerHTML = squarify(drawn, 0, 0, W, H).map(([it, x, y, w, h]) => {
    const p = 100 * it.v / total, tiny = w < 96 || h < 58, none = w < 64 || h < 40;
    const two = !tiny && it.name.length > 18 && h < 78;
    const tip = it.parts ? `${FAMILIES[it.fam].label}, smaller activities (${pct(p)})\n${it.parts.join("\n")}` : `${it.name}\n${full(it.v)} ${WHAT[m]} (${pct(p)})`;
    return `<button type="button" class="tile ${it.fam}${tiny || two ? " small" : ""}${none ? " none" : ""}" style="left:${100 * x / W}%;top:${100 * y / H}%;width:${100 * w / W}%;height:${100 * h / H}%;--c:var(--f-${it.fam});--on:var(--i-${it.fam})"
      ${it.k ? `data-sector="${it.k}"` : ""} data-tip="${esc(tip)}" aria-label="${esc(tip)}"><span>${none ? "" : `${tiny || two ? "" : it.name}<b>${pct(p)}</b>`}</span></button>`;
  }).join("");
}

/* ---------- overview ---------- */
function shopsOrJobs() {
  const t = sums(names());
  const rows = Object.keys(t.psic).map(k => ({ k, e: 100 * t.psic[k][0] / t.all[0], w: 100 * t.psic[k][1] / t.all[1] }))
    .sort((a, b) => Math.max(b.e, b.w) - Math.max(a.e, a.w)).slice(0, 8);
  const max = Math.ceil(Math.max(...rows.map(r => Math.max(r.e, r.w))) / 10) * 10;
  const body = rows.map(r => `<div class="duo" data-tip="${esc(secName(r.k))}\n${pct(r.e)} of businesses\n${pct(r.w)} of workers"><span>${secName(r.k)}</span>
    <div class="track"><i style="left:${100 * Math.min(r.e, r.w) / max}%;width:${100 * Math.abs(r.e - r.w) / max}%"></i>
    <em style="left:${100 * r.e / max}%"></em><em class="w" style="left:${100 * r.w / max}%"></em></div></div>`).join("");
  return body + `<div class="scale-row"><span></span><div class="scale"><span>0%</span><span>${max / 2}%</span><span>${max}%</span></div></div>
    <div class="legend"><span><i style="background:var(--accent)"></i>Share of businesses</span><span><i style="background:var(--f-make)"></i>Share of workers</span></div>`;
}
function standing() {
  if (!state.prov) {
    return card("c12", "The four provinces", "Select a province to look inside it",
      `<div class="provs">${PROVS.map(p => { const t = sums(names(p, "")), s = 100 * t.all[state.m] / NAT.all[state.m];
        return `<button type="button" class="prov" data-prov="${esc(p)}"><h4>${p}</h4><b>${pct(s)}</b><small>of all ${WHAT[state.m]}</small><div class="meter"><i style="width:${s}%"></i></div>
        <small style="margin-top:8px">${short(t.all[0])} businesses · ${short(t.all[1])} workers</small></button>`; }).join("")}</div>`, measureSeg());
  }
  const list = names(), t = sums(list);
  const top = Object.keys(t.psic).map(k => ({ k, s: share(list, "s:" + k, state.m), q: lq(list, "s:" + k, state.m) }))
    .filter(x => x.s >= 1 && x.q != null).sort((a, b) => b.q - a.q)[0];
  const facts = [["Largest activity", secName(Object.keys(t.psic).sort((a, b) => t.psic[b][state.m] - t.psic[a][state.m])[0]), "by number of " + WHAT[state.m]]];
  if (top) facts.push(["Stands out in", secName(top.k), `${dec(top.q)} times the national share of ${WHAT[state.m]}`]);
  if (!state.dist) {
    const ds = list.slice().sort((a, b) => sums([b]).all[state.m] - sums([a]).all[state.m]);
    facts.push(["Biggest district", ds[0], `${full(sums([ds[0]]).all[state.m])} ${WHAT[state.m]}`], ["Smallest district", ds[ds.length - 1], `${full(sums([ds[ds.length - 1]]).all[state.m])} ${WHAT[state.m]}`]);
  } else {
    const all = NAMES.slice().sort((a, b) => sums([b]).all[state.m] - sums([a]).all[state.m]);
    facts.push(["Place among all districts", `${all.indexOf(state.dist) + 1} of ${all.length}`, "by number of " + WHAT[state.m]], ["Share of " + state.prov, pct(100 * t.all[state.m] / sums(names(state.prov, "")).all[state.m]), `of the province's ${WHAT[state.m]}`]);
  }
  const note = state.dist && !D[state.dist].geo && C.no_geo_note[state.dist] ? `<p class="sub" style="margin-top:12px">${esc(C.no_geo_note[state.dist])}</p>` : "";
  return card("c12", `${esc(placeName())} at a glance`, "What makes this place different",
    `<div class="facts">${facts.map(([a, b, c]) => `<div class="fact"><p>${a}</p><b>${esc(b)}</b><small>${c}</small></div>`).join("")}</div>${note}`, measureSeg());
}
function overview() {
  const fam = `<div class="legend">${Object.entries(FAMILIES).map(([k, f]) => `<span><i style="background:var(--f-${k})"></i>${f.label}</span>`).join("")}</div>`;
  return hero() + `<div class="grid">${standing()}</div><div class="grid">
    ${card("c8", "What do businesses here do?", `Each block's size is its share of ${WHAT[state.m]}. Select a block to see it on the map. The tiniest are listed under Activities.`, `<div class="tree" id="tree"></div>${fam}`, measureSeg())}
    ${card("c4", "Businesses or jobs?", "Where the two dots are far apart, an activity has unusually large or small workplaces.", shopsOrJobs())}</div>`;
}

/* ---------- map ---------- */
const project = ([lon, lat]) => [lon * 34.64, -lat * 40];
function shape(f) {
  let d = "", x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, big = null, bigArea = 0;
  for (const poly of f.geometry.coordinates) {
    const pts = poly[0].map(project);
    let area = 0, cx = 0, cy = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const c = pts[i][0] * pts[i + 1][1] - pts[i + 1][0] * pts[i][1];
      area += c; cx += (pts[i][0] + pts[i + 1][0]) * c; cy += (pts[i][1] + pts[i + 1][1]) * c;
    }
    if (Math.abs(area) > bigArea) { bigArea = Math.abs(area); big = [cx / (3 * area), cy / (3 * area)]; }
    for (const r of poly) d += "M" + r.map(c => {
      const [x, y] = project(c);
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      return x.toFixed(1) + "," + y.toFixed(1);
    }).join("L") + "Z";
  }
  return { d, box: [x0, y0, x1, y1], mid: big, n: f.properties.n, p: f.properties.p };
}
const DSHAPES = window.GEO_DISTRICTS.features.map(shape), PSHAPES = window.GEO_PROVINCES.features.map(shape);
/* post-split districts with no boundary of their own are drawn with their parent */
const merged = n => D[n] ? [n, ...Object.keys(C.merge_into).filter(s => C.merge_into[s] === n)] : [];
const valueOf = list => state.view === "count" ? pick(sums(list), state.ind)[state.m] : state.view === "share" ? share(list, state.ind, state.m) : lq(list, state.ind, state.m);
const showValue = v => state.view === "count" ? full(v) : state.view === "share" ? pct(v) : dec(v) + "×";

function mapCard() {
  const vals = DSHAPES.map(s => D[s.n] ? valueOf(merged(s.n)) : null);
  const sorted = vals.filter(v => v != null).sort((a, b) => a - b);
  const q = p => sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))];
  const breaks = state.view === "share" ? [q(.2), q(.4), q(.6), q(.8)] : [0.5, 0.8, 1.25, 2];
  const max = Math.max(...sorted, 1), radius = v => 2 + 20 * Math.sqrt(v / max);
  const colour = v => `var(--${state.view === "share" ? "q" : "d"}${breaks.filter(b => v > b).length})`;
  const inPlace = s => !state.prov || s.p === state.prov;
  const focus = DSHAPES.filter(inPlace);
  const b = focus.reduce((a, s) => [Math.min(a[0], s.box[0]), Math.min(a[1], s.box[1]), Math.max(a[2], s.box[2]), Math.max(a[3], s.box[3])], [1e9, 1e9, -1e9, -1e9]);
  const pad = Math.max(b[2] - b[0], b[3] - b[1]) * 0.05;
  const zoom = Math.max(b[2] - b[0], b[3] - b[1]) / 580; // keeps bubbles the same size on screen when zoomed
  const tip = (s, v) => `${s.n}, ${s.p}\n` + (v == null ? "Counted under its parent district" : `${indName(state.ind)}: ${showValue(v)}${state.view === "count" ? " " + WHAT[state.m] : state.view === "share" ? " of district " + WHAT[state.m] : " the national share"}` + (merged(s.n).length > 1 ? "\nIncludes " + merged(s.n).slice(1).join(", ") : ""));
  const areas = DSHAPES.map((s, i) => `<path class="dist${inPlace(s) ? "" : " dim"}" d="${s.d}" style="fill:${state.view === "count" || vals[i] == null ? "var(--land)" : colour(vals[i])}" data-dist="${esc(s.n)}" data-tip="${esc(tip(s, vals[i]))}"/>`).join("");
  const bubbles = state.view !== "count" ? "" : DSHAPES.map((s, i) => ({ s, v: vals[i] })).filter(x => x.v).sort((a, b2) => b2.v - a.v)
    .map(({ s, v }) => `<circle cx="${s.mid[0].toFixed(1)}" cy="${s.mid[1].toFixed(1)}" r="${(radius(v) * zoom).toFixed(2)}" class="${merged(s.n).includes(state.dist) ? "on" : inPlace(s) ? "" : "dim"}" data-dist="${esc(s.n)}" data-tip="${esc(tip(s, v))}"/>`).join("");
  const sel = state.dist ? DSHAPES.filter(s => merged(s.n).includes(state.dist)).map(s => `<path class="sel" d="${s.d}"/>`).join("") : "";
  const legend = state.view === "count"
    ? `<div class="legend">Circle size = number of ${WHAT[state.m]}: ${[.05, .3, 1].map(f => `<span><span class="bubble" style="width:${2 * radius(max * f)}px;height:${2 * radius(max * f)}px"></span>${short(max * f)}</span>`).join("")}</div>`
    : state.view === "share"
      ? `<div class="legend">${[0, 1, 2, 3, 4].map(k => `<span><i style="background:var(--q${k})"></i>${pct([sorted[0], ...breaks][k])} – ${pct([...breaks, sorted[sorted.length - 1]][k])}</span>`).join("")}</div>`
      : `<div class="legend">${["Under 0.5×: far less than usual", "0.5–0.8×", "0.8–1.25×: about average", "1.25–2×", "Over 2×: far more than usual"].map((t, k) => `<span><i style="background:var(--d${k})"></i>${t}</span>`).join("")}</div>`;
  const all = state.ind === "all";
  const select = `<select id="selInd" aria-label="What to show"><option value="all">All businesses</option>
    <optgroup label="By activity">${Object.keys(C.sectors).map(k => `<option value="s:${k}"${state.ind === "s:" + k ? " selected" : ""}>${secName(k)}</option>`).join("")}</optgroup>
    <optgroup label="By type of place">${Object.keys(C.units).map(k => `<option value="u:${k}"${state.ind === "u:" + k ? " selected" : ""}>${C.units[k]}</option>`).join("")}</optgroup></select>`;
  const help = state.view === "count" ? "Bigger circles mean more." : state.view === "share" ? "Darker shading means a bigger part of the district's total."
    : "Compares each district's share with the national share.";
  return card("c8", `${esc(indName(state.ind))} across districts`, `${help} Select a district to open it.`,
    `<div class="map"><svg viewBox="${b[0] - pad} ${b[1] - pad} ${b[2] - b[0] + 2 * pad} ${b[3] - b[1] + 2 * pad}" role="img" aria-label="Map of ${esc(indName(state.ind))} by district">
    ${PSHAPES.map(s => `<path class="prov-shape" d="${s.d}"/>`).join("")}${areas}${PSHAPES.filter(s => PROVS.includes(s.n)).map(s => `<path class="border" d="${s.d}"/>`).join("")}${bubbles}${sel}</svg></div>${legend}<p class="sub" style="margin-top:8px">Keamari is drawn with West Karachi. Surab has no boundary on this map, so it appears in lists only.</p>`,
    select + measureSeg() + seg("view", [["count", "Number"], ["share", "Share", all], ["spec", "Specialisation", all]], "How to show it"));
}
const listRow = (n, value, rank) => `<li><button type="button" class="${n === state.dist ? "here" : ""}" data-dist="${esc(n)}"><span class="n">${rank}</span><span><b>${esc(n)}</b><small>${D[n].province}</small></span><b>${value}</b></button></li>`;
function rankCard() {
  /* shares and specialisation from very small districts swing wildly, so those need 5,000 businesses to be ranked */
  const pool = names(state.prov, "").filter(n => state.view === "count" || sums([n]).all[0] >= 5000);
  const ranked = pool.map(n => [n, valueOf([n])]).filter(x => x[1] != null).sort((a, b) => b[1] - a[1]);
  const rows = (part, from) => `<ol class="list">${part.map(([n, v], i) => listRow(n, showValue(v), from + i + 1)).join("")}</ol>`;
  const mine = state.dist ? ranked.findIndex(x => x[0] === state.dist) : -1;
  const own = mine >= 5 && mine < ranked.length - 5 ? `<p class="eyebrow">Your district</p>${rows([ranked[mine]], mine)}` : "";
  return card("c4", "District ranking", `${esc(indName(state.ind))}, ${state.prov || "all four provinces"}${state.view === "count" ? "" : ". Districts with 5,000+ businesses"}`,
    `<p class="eyebrow">Highest</p>${rows(ranked.slice(0, 5), 0)}${own}<p class="eyebrow">Lowest</p>${rows(ranked.slice(-5), Math.max(0, ranked.length - 5))}`);
}
const mapPage = () => `<div class="grid">${mapCard()}${rankCard()}</div>`;

/* ---------- sectors ---------- */
function sectorsPage() {
  const list = names(), t = sums(list), m = state.m;
  const keys = Object.keys(t.psic).filter(k => t.psic[k][0]).sort((a, b) => t.psic[b][m] - t.psic[a][m]);
  const cards = keys.map(k => {
    const [e, w] = t.psic[k], s = share(list, "s:" + k, m), q = lq(list, "s:" + k, m);
    const at = q == null || q <= 0 ? 0 : Math.max(0, Math.min(100, 50 + 25 * Math.log2(q)));
    const spec = !state.prov ? "" : `<div class="spec" data-tip="${dec(q)} times the national share.\nThe middle line is the national average."><div class="line"><em style="left:${at}%"></em></div>
      <p>${q > 1.25 ? "More than usual" : q < 0.8 ? "Less than usual" : "About the national average"} (${dec(q)}×)</p></div>`;
    return `<article class="card sector" style="--c:var(--f-${famOf(k)})"><h4>${secName(k)}</h4><p class="v">${short([e, w][m])}</p><p class="sub">${WHAT[m]}, ${pct(s)} of the total</p>
      <dl><dt>${m ? "Businesses" : "Workers"}</dt><dd>${short([w, e][m])}</dd><dt>Workers per workplace</dt><dd>${dec(w / e)}</dd></dl>${spec}</article>`;
  }).join("");
  const fam = `<div class="legend">${Object.entries(FAMILIES).map(([k, f]) => `<span><i style="background:var(--f-${k})"></i>${f.label}</span>`).join("")}</div>`;
  return `<div class="grid">${card("c12", `Every activity in ${esc(placeName())}`, state.prov ? "The dot on each line shows how common the activity is here: right of the middle means more than in the country as a whole." : "Largest first. Pick a province or district to see what it specialises in.", fam, measureSeg())}</div><div class="cards">${cards}</div>`;
}

/* ---------- places on the ground (unit types) ---------- */
const GROUPS = [
  ["Shops and markets", "f-trade", [["12", "shop"], ["13", "box"], ["14", "wrench"], ["15", "gear"]]],
  ["Factories and farms", "f-farm", [["16", "factory"], ["22", "cattle"]]],
  ["Learning", "f-serv", [["8", "school"], ["9", "book"], ["10", "school"], ["7", "book"]]],
  ["Worship, health and care", "f-farm", [["11", "mosque"], ["6", "health"], ["2", "home"]]],
  ["Places to stay", "f-make", [["4", "bed"], ["3", "bed"]]],
  ["Government, money and post", "f-serv", [["18", "office"], ["17", "office"], ["20", "bank"], ["19", "mail"], ["21", "shield"]]],
  ["Everything else", "f-trade", [["24", "dots"]]],
];
function placesPage() {
  const t = sums(names());
  const known = GROUPS.flatMap(g => g[2].map(x => x[0]));
  const extra = Object.keys(C.units).filter(k => !known.includes(k)).map(k => [k, "dots"]);
  const groups = GROUPS.map(([title, c, items]) => [title, c, title === "Everything else" ? [...items, ...extra] : items]);
  return `<div class="grid">${card("c12", `What is on the ground in ${esc(placeName())}`, "Counts of each type of place and the people working there. Select one to see it on the map.", "")}</div>` +
    groups.map(([title, c, items]) => `<section class="group"><h3>${title}</h3><div class="tiles">${items.filter(([k]) => C.units[k]).map(([k, ic]) => {
      const [e, w] = t.units[k] || [0, 0];
      return `<button type="button" class="card unit" style="--c:var(--${c});border:0;text-align:left;cursor:pointer" data-unit="${k}"><span class="ico">${icon(ic)}</span>
        <span><b title="${full(e)}">${short(e)}</b><p>${C.units[k]}</p><small>${short(w)} workers${state.prov && pick(NAT, "u:" + k)[0] ? ` · ${pct(100 * e / pick(NAT, "u:" + k)[0])} of national` : ""}</small></span></button>`;
    }).join("")}</div></section>`).join("");
}

/* ---------- compare ---------- */
function scatter() {
  const W = 900, H = 440, L = 56, R = 16, T = 14, B = 44;
  const size = state.scatterY === "size";
  const pts = NAMES.map(n => { const [e, w] = sums([n]).all; return { n, x: e, y: size ? w / e : w, p: D[n].province }; }).filter(p => p.x > 0);
  const lx = v => Math.log10(v), xs = pts.map(p => lx(p.x)), x0 = Math.min(...xs), x1 = Math.max(...xs);
  const ys = pts.map(p => size ? p.y : lx(p.y)), y0 = size ? 0 : Math.min(...ys), y1 = size ? Math.ceil(Math.max(...ys)) : Math.max(...ys);
  const X = v => L + (lx(v) - x0) / (x1 - x0) * (W - L - R), Y = v => H - B - ((size ? v : lx(v)) - y0) / (y1 - y0) * (H - T - B);
  const ticks = (lo, hi) => [1000, 3000, 10000, 30000, 100000, 300000, 1000000].filter(v => lx(v) >= lo && lx(v) <= hi);
  const yt = size ? Array.from({ length: Math.floor(y1 / 2) + 1 }, (_, i) => i * 2) : ticks(y0, y1);
  const isOn = p => p.n === state.dist, isOff = p => state.prov && p.p !== state.prov;
  const labelled = new Set([state.dist, ...pts.slice().sort((a, b) => b.x - a.x).slice(0, 3).map(p => p.n), ...pts.slice().sort((a, b) => b.y - a.y).slice(0, 2).map(p => p.n)]);
  return `<div class="plot"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Each district's businesses against ${size ? "average workplace size" : "workers"}">
    ${yt.map(v => `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}"/><text x="${L - 8}" y="${Y(v) + 4}" text-anchor="end">${size ? v : short(v)}</text>`).join("")}
    ${ticks(x0, x1).map(v => `<line y1="${T}" y2="${H - B}" x1="${X(v)}" x2="${X(v)}"/><text x="${X(v)}" y="${H - B + 18}" text-anchor="middle">${short(v)}</text>`).join("")}
    <text x="${(L + W - R) / 2}" y="${H - 6}" text-anchor="middle">Number of businesses</text>
    ${pts.sort((a, b) => isOn(a) - isOn(b) || !isOff(a) - !isOff(b)).map(p => `<circle cx="${X(p.x).toFixed(1)}" cy="${Y(p.y).toFixed(1)}" r="${isOn(p) ? 9 : 5.5}" class="${isOn(p) ? "on" : isOff(p) ? "off" : ""}" data-dist="${esc(p.n)}"
      data-tip="${esc(p.n)}, ${p.p}\n${full(p.x)} businesses\n${full(sums([p.n]).all[1])} workers\n${dec(sums([p.n]).all[1] / p.x)} per workplace"/>`).join("")}
    ${pts.filter(p => labelled.has(p.n) && !isOff(p)).map(p => `<text class="lab" x="${X(p.x) + (X(p.x) > W - 110 ? -10 : 10)}" y="${Y(p.y) - 8}" text-anchor="${X(p.x) > W - 110 ? "end" : "start"}">${esc(p.n)}</text>`).join("")}</svg></div>`;
}
function comparePage() {
  const pool = names(state.prov, "");
  const variety = pool.filter(n => sums([n]).all[0] >= 1000).map(n => {
    const t = sums([n]);
    return [n, 100 * (1 - Object.values(t.psic).reduce((a, [e]) => a + (e / t.all[0]) ** 2, 0))];
  }).sort((a, b) => b[1] - a[1]);
  const sizes = pool.filter(n => sums([n]).all[0] >= 5000).map(n => [n, sums([n]).all[1] / sums([n]).all[0]]).sort((a, b) => b[1] - a[1]);
  const pair = (rows, a, b, f) => `<p class="eyebrow">${a}</p><ol class="list">${rows.slice(0, 5).map(([n, v], i) => listRow(n, f(v), i + 1)).join("")}</ol>
    <p class="eyebrow">${b}</p><ol class="list">${rows.slice(-5).map(([n, v], i) => listRow(n, f(v), rows.length - Math.min(5, rows.length) + i + 1)).join("")}</ol>`;
  return `<div class="grid">${card("c12", "Every district side by side", "Each circle is a district. Further right means more businesses; higher means " + (state.scatterY === "size" ? "bigger workplaces." : "more workers."), scatter(),
      seg("scatterY", [["size", "Workplace size"], ["workers", "Total workers"]], "What the height shows"))}</div>
    <div class="grid">${card("c6", "Big and small workplaces", "Workers per workplace. Districts with 5,000+ businesses.", pair(sizes, "Biggest on average", "Smallest on average", dec))}
    ${card("c6", "Varied or concentrated economies", "Variety score out of 100: higher means businesses are spread over more activities.", pair(variety, "Most varied", "Most concentrated", v => v.toFixed(0)))}</div>`;
}

/* ---------- data ---------- */
function tableRows() {
  return names(state.prov, "").map(n => {
    const t = sums([n]), top = Object.keys(t.psic).sort((a, b) => t.psic[b][0] - t.psic[a][0])[0];
    return { n, p: D[n].province, e: t.all[0], w: t.all[1], top: secName(top) };
  }).sort((a, b) => b.e - a.e);
}
function dataPage() {
  const rows = tableRows().map(r => `<tr${r.n === state.dist ? ' style="background:var(--soft)"' : ""}><td><button type="button" data-dist="${esc(r.n)}">${esc(r.n)}</button></td><td class="l">${r.p}</td><td>${full(r.e)}</td><td>${full(r.w)}</td><td>${dec(r.w / r.e)}</td><td class="l">${r.top}</td></tr>`).join("");
  const t = sums(names());
  const cats = [["By activity", "psic", k => secName(k)], ["By type of place", "units", k => C.units[k]]].map(([title, set, name]) =>
    `<tr><td colspan="4" class="l"><b>${title}</b></td></tr>` + Object.keys(set === "psic" ? C.sectors : C.units).map(k => { const [e, w] = t[set][k] || [0, 0];
      return `<tr><td>${name(k)}</td><td>${full(e)}</td><td>${full(w)}</td><td>${pct(100 * e / t.all[0])}</td></tr>`; }).join("")).join("");
  return `<div class="grid">${card("c12", `Districts of ${esc(state.prov || "Pakistan")}`, "Largest first. Select a name to open it.",
      `<div class="scroll"><table><thead><tr><th>District</th><th class="l">Province</th><th>Businesses</th><th>Workers</th><th>Per workplace</th><th class="l">Largest activity</th></tr></thead><tbody>${rows}</tbody></table></div>`,
      `<button type="button" class="btn" data-csv="districts">Download CSV</button>`)}</div>
    <div class="grid">${card("c12", `Full breakdown for ${esc(placeName())}`, "Activities and types of place",
      `<div class="scroll"><table><thead><tr><th>Category</th><th>Businesses</th><th>Workers</th><th>Share of businesses</th></tr></thead><tbody>${cats}</tbody></table></div>`,
      `<button type="button" class="btn" data-csv="breakdown">Download CSV</button>`)}</div>`;
}
function downloadCsv(kind) {
  const t = sums(names());
  const lines = kind === "districts"
    ? [["District", "Province", "Businesses", "Workers", "Workers per workplace", "Largest activity"], ...tableRows().map(r => [r.n, r.p, r.e, r.w, (r.w / r.e).toFixed(2), r.top])]
    : [["Place", "Type", "Category", "Businesses", "Workers"], ...["psic", "units"].flatMap(set => Object.keys(set === "psic" ? C.sectors : C.units).map(k =>
      [placeName(), set === "psic" ? "Activity" : "Type of place", set === "psic" ? C.sectors[k].label : C.units[k], ...(t[set][k] || [0, 0])]))];
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob(["﻿" + lines.map(l => l.map(s => `"${String(s).replace(/"/g, '""')}"`).join(",")).join("\r\n")], { type: "text/csv" }));
  a.download = `census-${kind}-${placeName().replace(/\W+/g, "-")}.csv`;
  a.click(); URL.revokeObjectURL(a.href);
}

/* ---------- render and controls ---------- */
const PAGES = [["overview", "Overview", overview], ["map", "Map", mapPage], ["sectors", "Activities", sectorsPage], ["places", "Places on the ground", placesPage], ["compare", "Compare districts", comparePage], ["data", "All data", dataPage]];
function render() {
  const page = PAGES.find(p => p[0] === state.page) || PAGES[0];
  if (state.ind === "all") state.view = "count";
  $("nav").innerHTML = PAGES.map(([id, label]) => `<button type="button" data-page="${id}"${id === page[0] ? ' aria-current="page"' : ""}>${icon(id)}${label}</button>`).join("");
  $("placeName").textContent = placeName();
  $("crumb").textContent = state.dist ? `${state.prov} / District` : state.prov ? "Province" : "Four provinces";
  $("selProv").innerHTML = `<option value="">All provinces</option>` + PROVS.map(p => `<option${p === state.prov ? " selected" : ""}>${p}</option>`).join("");
  $("selDist").innerHTML = `<option value="">${state.prov ? "All districts" : "Pick a province first"}</option>` + (state.prov ? names(state.prov, "").map(n => `<option${n === state.dist ? " selected" : ""}>${esc(n)}</option>`).join("") : "");
  $("selDist").disabled = !state.prov;
  $("view").innerHTML = page[2]();
  drawTree();
  $("tip").hidden = true;
  const hash = new URLSearchParams({ page: page[0] });
  if (state.prov) hash.set("prov", state.prov);
  if (state.dist) hash.set("dist", state.dist);
  if (state.ind !== "all") hash.set("show", state.ind);
  if (state.view !== "count") hash.set("view", state.view);
  history.replaceState(null, "", "#" + hash);
}
const setPlace = (prov, dist = "") => { state.prov = prov; state.dist = dist; render(); };
const goDistrict = n => setPlace(D[n].province, n);
const goPage = p => { state.page = p; render(); window.scrollTo(0, 0); };

$("nav").onclick = e => { const b = e.target.closest("[data-page]"); if (b) goPage(b.dataset.page); };
$("selProv").onchange = e => setPlace(e.target.value);
$("selDist").onchange = e => setPlace(state.prov, e.target.value);
$("reset").onclick = () => setPlace("");
$("view").addEventListener("change", e => { if (e.target.id === "selInd") { state.ind = e.target.value; render(); } });
$("view").addEventListener("click", e => {
  const hit = e.target.closest("[data-set], [data-prov], [data-dist], [data-sector], [data-unit], [data-csv]");
  if (!hit) return;
  const d = hit.dataset;
  if (d.set) { state[d.set] = d.set === "m" ? +d.v : d.v; render(); }
  else if (d.prov) setPlace(d.prov);
  else if (d.dist) { if (D[d.dist]) goDistrict(d.dist); }
  else if (d.sector) { state.ind = "s:" + d.sector; goPage("map"); }
  else if (d.unit) { state.ind = "u:" + d.unit; goPage("map"); }
  else if (d.csv) downloadCsv(d.csv);
});
document.addEventListener("mousemove", e => {
  const el = e.target.closest?.("[data-tip]"), tip = $("tip");
  if (!el) { tip.hidden = true; return; }
  tip.textContent = el.dataset.tip; tip.hidden = false;
  tip.style.left = Math.max(8, Math.min(e.clientX + 14, innerWidth - tip.offsetWidth - 8)) + "px";
  tip.style.top = Math.max(8, Math.min(e.clientY + 14, innerHeight - tip.offsetHeight - 8)) + "px";
});
let resizing;
window.addEventListener("resize", () => { clearTimeout(resizing); resizing = setTimeout(drawTree, 150); });

/* search box */
const PLACES = [...NAMES.map(n => ({ n, kind: "District", go: () => goDistrict(n) })), ...PROVS.map(p => ({ n: p, kind: "Province", go: () => setPlace(p) }))];
let hits = [], at = 0;
function suggest() {
  const q = $("search").value.trim().toLowerCase();
  hits = q ? PLACES.filter(x => x.n.toLowerCase().includes(q)).sort((a, b) => b.n.toLowerCase().startsWith(q) - a.n.toLowerCase().startsWith(q)).slice(0, 8) : [];
  $("suggest").hidden = !q;
  $("suggest").innerHTML = hits.map((x, k) => `<li><button type="button" data-k="${k}" class="${k === at ? "on" : ""}"><span>${esc(x.n)}</span><small>${x.kind}</small></button></li>`).join("") || `<li><button type="button" disabled>No place with that name</button></li>`;
}
function choose(k) { if (!hits[k]) return; $("search").value = ""; $("suggest").hidden = true; hits[k].go(); }
$("search").oninput = () => { at = 0; suggest(); };
$("search").onkeydown = e => {
  if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); at = Math.max(0, Math.min(hits.length - 1, at + (e.key === "ArrowDown" ? 1 : -1))); suggest(); }
  else if (e.key === "Enter") choose(at);
  else if (e.key === "Escape") $("suggest").hidden = true;
};
$("suggest").onclick = e => { const b = e.target.closest("[data-k]"); if (b) choose(+b.dataset.k); };
document.addEventListener("click", e => { if (!e.target.closest(".search")) $("suggest").hidden = true; });

/* open on the page and place named in the address, so a view can be shared as a link */
(() => {
  const h = new URLSearchParams(location.hash.slice(1));
  state.page = h.get("page") || "overview";
  const dist = D[h.get("dist")] ? h.get("dist") : "";
  state.dist = dist;
  state.prov = dist ? D[dist].province : PROVS.includes(h.get("prov")) ? h.get("prov") : "";
  const show = h.get("show") || "all";
  state.ind = show === "all" || (show.startsWith("s:") && C.sectors[show.slice(2)]) || (show.startsWith("u:") && C.units[show.slice(2)]) ? show : "all";
  state.view = ["share", "spec"].includes(h.get("view")) ? h.get("view") : "count";
  render();
})();

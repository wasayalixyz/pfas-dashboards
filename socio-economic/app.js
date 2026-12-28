"use strict";
/* Data comes from data/survey-data.js (same structure as the old dashboard) and data/districts.js.
   To update the numbers, replace those two files; nothing here needs to change. */

const P = window.SURVEY_DATA, GEO = window.DISTRICTS;
const S = P.surveys, IND = P.inds, DV = P.divs, DT = P.dists, R = P.rows;
const SURVEY = { P: "PSLM 2019-20", H: "HIES 2024-25", L: "LFS 2024-25", D: "PDS 2020" };
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

/* ---------- lookups ---------- */
const V = [new Map(), new Map(), new Map(), new Map()];
for (let k = 0; k < R.i.length; k++) {
  const l = R.l[k], geo = l === 0 ? -1 : l === 1 ? R.p[k] : l === 2 ? R.d[k] : R.t[k];
  V[l].set(R.i[k] + "|" + geo, { v: R.v[k], b: R.b[k], o: R.o[k] });
}
const INDEX = new Map(IND.n.map((n, i) => [S[IND.s[i]] + "|" + n, i]));
const find = (s, name) => INDEX.has(SURVEY[s] + "|" + name) ? INDEX.get(SURVEY[s] + "|" + name) : -1;

const state = { tab: "overview", p: -1, d: -1, t: -1, mapInd: null, table: { s: "", dom: "", q: "" } };
const level = () => state.t >= 0 ? 3 : state.d >= 0 ? 2 : state.p >= 0 ? 1 : 0;
const geoId = () => [-1, state.p, state.d, state.t][level()];
const placeName = () => level() === 3 ? DT.n[state.t] : level() === 2 ? DV.n[state.d] + " Division" : level() === 1 ? P.provs[state.p] : "Pakistan";

/* value at a place, falling back to the wider area when the survey has nothing finer */
function valAt(i, lvl = level(), id = geoId()) {
  if (i < 0) return null;
  let l = lvl, g = id;
  while (l >= 0) {
    const r = V[l].get(i + "|" + g);
    if (r && r.v != null) return { ...r, lvl: l };
    g = l === 3 ? +DT.d[g] : l === 2 ? +DV.p[g] : -1;
    l--;
  }
  return null;
}
const isCount = i => (IND.u[i] === "persons" || IND.u[i] === "households") && IND.ty[i] !== "mean";
const SMALL = 30; // fewer survey observations than this is too few to rely on
const isMoney = i => IND.u[i].startsWith("PKR");
const isPct = i => IND.ty[i] === "pct" && !IND.u[i].startsWith("per ") && !isCount(i);
function big(v) {
  if (v == null) return "–";
  if (v >= 1e6) return (v / 1e6).toLocaleString("en", { maximumFractionDigits: 1 }) + " M";
  return Math.round(v).toLocaleString("en");
}
function fmt(i, r) {
  if (!r) return "–";
  if (isCount(i)) return big(r.b);
  if (isMoney(i)) return "Rs " + Math.round(r.v).toLocaleString("en");
  return (+r.v).toLocaleString("en", { maximumFractionDigits: 1 }) + (isPct(i) ? "%" : "");
}
/* note shown when a figure is not exactly for the selected place */
function scope(i, r) {
  if (!r) return "";
  if (r.lvl < level()) return ["National", "Province", "Division"][r.lvl] + " figure";
  const notes = [];
  if (r.lvl === 3 && (S[IND.s[i]] === SURVEY.H || S[IND.s[i]] === SURVEY.L)) notes.push("Rural only");
  if (r.o < SMALL && !isCount(i)) notes.push(notes.length ? "small sample" : "Small sample");
  return notes.join(", ");
}
const tag = t => t ? `<span class="tag">${t}</span>` : "";
/* comparison with Pakistan; good = +1 when higher is better, -1 when lower is better */
function delta(i, r, good) {
  if (!r || level() === 0 || r.lvl === 0 || isCount(i)) return "";
  const nat = IND.nat[i], diff = r.v - nat;
  const size = isMoney(i) ? "Rs " + Math.abs(Math.round(diff)).toLocaleString("en")
    : Math.abs(diff).toFixed(1) + (isPct(i) ? " points" : "");
  if (Math.abs(diff) < 0.05) return `<span class="delta">Same as Pakistan</span>`;
  const cls = !good ? "" : diff * good > 0 ? "good" : "bad";
  return `<span class="delta ${cls}">${diff > 0 ? "▲" : "▼"} ${size} ${diff > 0 ? "above" : "below"} Pakistan</span>`;
}

/* ---------- icons ---------- */
const ICONS = {
  home: "M3 11 12 4l9 7M5 10v10h14V10M10 20v-5h4v5",
  book: "M4 5a3 3 0 0 1 3-1h5v15H7a3 3 0 0 0-3 1zM20 5a3 3 0 0 0-3-1h-5v15h5a3 3 0 0 1 3 1z",
  heart: "M12 20s-8-4.5-8-11a4.5 4.5 0 0 1 8-2.800 4.5 4.5 0 0 1 8 2.8c0 6.500-8 11-8 11z",
  work: "M3 8h18v12H3zM8 8V5h8v3M3 13h18",
  drop: "M12 3s7 7.200 7 12a7 7 0 0 1-14 0c0-4.800 7-12 7-12z",
  people: "M9 11a3.5 3.5 0 1 0 0-7 3.500 3.5 0 0 0 0 7zM2.500 20a6.500 6.5 0 0 1 13 0M17 11a3 3 0 1 0-1-5.800M18 14.500a6 6 0 0 1 3.500 5.500",
  table: "M3 5h18v14H3zM3 10h18M9 10v9",
  money: "M3 7h18v11H3zM12 15a2.500 2.5 0 1 0 0-5 2.500 2.5 0 0 0 0 5zM6 10v.01M18 15v.01",
  bowl: "M3 11h18a9 9 0 0 1-18 0zM8 7c0-2 2-2 2-4M13 7c0-2 2-2 2-4",
  school: "M2 9l10-5 10 5-10 5zM6 11.500V17c3.500 2.5 8.500 2.5 12 0v-5.5",
  shield: "M12 3l8 3v6c0 5-3.500 7.8-8 9-4.500-1.2-8-4-8-9V6zM8.500 12l2.500 2.5 4.500-5",
};
const icon = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[n]}"/></svg>`;
const COLORS = ["var(--blue)", "var(--purple)", "var(--teal)", "var(--amber)", "var(--sky)", "var(--pk)"];
const SLICES = ["var(--s0)", "var(--s1)", "var(--s2)", "var(--s3)"];

/* ---------- indicators: [survey, data name, plain-language label, good direction, icon] ---------- */
const I = (s, n, label, good = 0, ic = "shield") => ({ s, n, label, good, ic, i: find(s, n) });
const lit = I("P", "Literacy rate (10 years and older)", "Can read and write (age 10+)", 1, "book");
const oos = I("P", "Out-of-school children (5-16)", "Children out of school (5–16)", -1, "school");
const unemp = I("L", "Unemployment rate", "Unemployment", -1, "work");
const income = I("H", "Average monthly household income", "Household income per month", 1, "money");
const food = I("H", "Moderate or severe food insecurity (FIES raw score 4+)", "Households short of food", -1, "bowl");
const immun = I("P", "Fully immunized children 12-23 months (record & recall)", "Children fully immunised", 1, "shield");
const water = I("P", "Improved drinking water source", "Safe drinking water", 1, "drop");
const toilet = I("P", "Flush toilet (sewer/septic/drain/pit)", "Flush toilet", 1, "home");
const power = I("P", "Electricity as main lighting fuel", "Electricity for light", 1, "home");
const net = I("H", "Used internet in last 3 months (10+)", "Use the internet (age 10+)", 1, "people");
const nerP = I("P", "Net enrolment rate - primary (age 6-10, class 1-5)", "Primary (ages 6–10)", 1);
const nerM = I("P", "Net enrolment rate - middle (age 11-13, class 6-8)", "Middle (ages 11–13)", 1);
const nerX = I("P", "Net enrolment rate - matric (age 14-15, class 9-10)", "Matric (ages 14–15)", 1);
const skilled = I("P", "Skilled birth attendance (doctor/nurse/midwife/LHV)", "Skilled help at birth", 1, "heart");
const mothers = [
  I("P", "Prenatal consultation (births in last 3 years)", "Check-up before birth", 1),
  I("P", "Tetanus toxoid injection during pregnancy", "Tetanus injection", 1),
  I("P", "Institutional delivery (govt/private facility)", "Born in a clinic or hospital", 1),
  skilled,
  I("P", "Postnatal checkup within 6 weeks", "Check-up after birth", 1),
];
const lfp = I("L", "Labour force participation rate (10+)", "Working or looking for work", 1, "people");
const lfpF = I("L", "Female labour force participation rate (10+)", "Women working or looking", 1, "people");
const lfpM = I("L", "Male labour force participation rate (10+)", "Men working or looking", 1, "people");
const youth = I("L", "Youth unemployment rate (15-24)", "Youth unemployment (15–24)", -1, "work");
const wage = I("L", "Average monthly wage of paid employees", "Average monthly wage", 1, "money");
const popH = I("H", "Population (extrapolated)", "Population", 0, "people");
const popP = I("P", "Population (extrapolated)", "Population", 0, "people");
const popD = I("D", "Population (extrapolated)", "Population", 0, "people");

/* ---------- components ---------- */
function kpis(list) {
  return `<div class="kpis">` + list.map((m, k) => {
    const r = valAt(m.i);
    return `<article class="card kpi${k === 0 ? " feature" : ""}" style="--c:${COLORS[k % COLORS.length]}">
      <span class="ico">${icon(m.ic)}</span><p class="label">${m.label}</p><p class="value">${fmt(m.i, r)}</p>
      ${delta(m.i, r, m.good)}<p class="meta">${m.i < 0 ? "" : S[IND.s[m.i]]} ${tag(scope(m.i, r))}</p></article>`;
  }).join("") + `</div>`;
}
const card = (cls, title, sub, body, extra = "") =>
  `<section class="card ${cls}"><div class="head"><div><h3>${title}</h3><p class="sub">${sub}</p></div>${extra}</div>${body}</section>`;

/* places drawn as small dots: the areas inside the selection, or the province of a district */
function peers(i) {
  const l = level();
  if (l === 0) return P.provs.map((n, j) => [n, V[1].get(i + "|" + j), "pv" + j]);
  if (l === 1) return DV.n.map((n, j) => [n + " Division", +DV.p[j] === state.p ? V[2].get(i + "|" + j) : null]);
  if (l === 2) return DT.n.map((n, j) => [n, +DT.d[j] === state.d ? V[3].get(i + "|" + j) : null]);
  const p = +DV.p[+DT.d[state.t]];
  return [[P.provs[p] + " province", V[1].get(i + "|" + p), "pv" + p]];
}
function dotPlot(list, title, cls = "c12") {
  const l = level(), peerName = ["", "Divisions", "Districts", ""][l];
  const rows = list.filter(m => m.i >= 0).map(m => {
    const r = valAt(m.i), nat = IND.nat[m.i];
    const dot = (c, v, text) => v == null ? "" : `<span class="dot ${c}" style="left:${Math.max(0, Math.min(100, v))}%" data-tip="${esc(text)}"></span>`;
    const others = peers(m.i).filter(x => x[1] && x[1].v != null)
      .map(([n, x, c]) => dot(c || "", x.v, `${n}: ${x.v.toFixed(1)}%`)).join("");
    return `<div class="dotrow"><span class="name">${m.label} ${tag(scope(m.i, r))}</span>
      <div class="track">${others}${dot("pk", nat, "Pakistan: " + nat.toFixed(1) + "%")}${l && r ? dot("me", r.v, placeName() + ": " + r.v.toFixed(1) + "%") : ""}</div>
      <span class="val">${l ? fmt(m.i, r) : nat.toFixed(1) + "%"}</span></div>`;
  }).join("");
  const swatch = (c, name) => `<span><span class="dot ${c} key"></span>${esc(name)}</span>`;
  const home = l === 3 ? +DV.p[+DT.d[state.t]] : -1;
  const provKey = l === 0 ? P.provs.map((n, j) => swatch("pv" + j, n)).join("")
    : l === 3 ? swatch("pv" + home, P.provs[home] + " province") : swatch("", peerName);
  const key = `<div class="legend">${l ? `<span><span class="dot me key"></span>${esc(placeName())}</span>` : ""}
    <span><span class="dot pk key"></span>Pakistan</span>${provKey}</div>`;
  return card(cls, title, "Each line runs from 0% to 100%. Point at a dot for its value.", key + `<div class="dots">${rows}</div>`);
}

function donut(cls, title, sub, parts, midLabel) {
  const vals = parts.map(([label, v]) => ({ label, v: v ?? 0 }));
  const total = vals.reduce((a, b) => a + b.v, 0) || 1, C = 2 * Math.PI * 70;
  let at = 0;
  const arcs = vals.map((x, k) => {
    const len = x.v / total * C, gap = 2.5;
    const out = `<circle class="arc" r="70" cx="90" cy="90" style="stroke:${SLICES[k]}" stroke-dasharray="${Math.max(0, len - gap)} ${C}" stroke-dashoffset="${-at}" transform="rotate(-90 90 90)" data-tip="${esc(x.label)}: ${x.v.toFixed(1)}%"/>`;
    at += len; return out;
  }).join("");
  const top = vals.reduce((a, b) => b.v > a.v ? b : a);
  return card(cls, title, sub, `<div class="donut"><svg viewBox="0 0 180 180" role="img" aria-label="${esc(title)}">${arcs}
    <text class="mid" x="90" y="92" text-anchor="middle">${top.v.toFixed(0)}%</text>
    <text class="midsub" x="90" y="110" text-anchor="middle">${esc(midLabel || top.label)}</text></svg>
    <ul>${vals.map((x, k) => `<li><i style="background:${SLICES[k]}"></i><span>${x.label}</span><b>${x.v.toFixed(1)}%</b></li>`).join("")}</ul></div>`);
}

function ring(m, k) {
  const r = valAt(m.i), C = 2 * Math.PI * 42, v = r ? Math.max(0, Math.min(100, r.v)) : 0;
  const nat = m.i < 0 ? 0 : IND.nat[m.i], a = nat / 100 * 2 * Math.PI - Math.PI / 2;
  const mark = level() ? `<line class="pkm" x1="${52 + 35 * Math.cos(a)}" y1="${52 + 35 * Math.sin(a)}" x2="${52 + 49 * Math.cos(a)}" y2="${52 + 49 * Math.sin(a)}"/>` : "";
  return `<div class="ring" style="--c:${COLORS[k % COLORS.length]}" data-tip="${esc(m.label)}\n${esc(placeName())}: ${fmt(m.i, r)}\nPakistan: ${nat.toFixed(1)}%">
    <svg viewBox="0 0 104 104" role="img" aria-label="${esc(m.label)} ${fmt(m.i, r)}"><circle class="bgc" cx="52" cy="52" r="42"/>
    <circle class="fg" cx="52" cy="52" r="42" stroke-dasharray="${v / 100 * C} ${C}" transform="rotate(-90 52 52)"/>${mark}
    <text x="52" y="59" text-anchor="middle">${r ? v.toFixed(0) + "%" : "–"}</text></svg><p>${m.label}</p>${tag(scope(m.i, r))}</div>`;
}
const ringNote = () => level() ? "The small tick on each ring shows the Pakistan figure." : "Share across Pakistan.";
const rings = (cls, title, list) => card(cls, title, ringNote(), `<div class="rings">${list.map(ring).join("")}</div>`);
const journey = (title, list) => card("c12", title, ringNote(),
  `<div class="journey">${list.map(ring).join(`<span class="arrow">${icon("home").replace(ICONS.home, "M4 12h15M13 6l6 6-6 6")}</span>`)}</div>`);

function figures(cls, title, sub, list) {
  return card(cls, title, sub, `<div class="figs">` + list.map(m => {
    const r = valAt(m.i);
    return `<div class="fig"><p>${m.label}</p><div class="v">${fmt(m.i, r)}</div>${delta(m.i, r, m.good)} ${tag(scope(m.i, r))}</div>`;
  }).join("") + `</div>`);
}

/* enrolment across school stages, as a line */
function schoolLine(cls) {
  const list = [nerP, nerM, nerX], xs = [80, 320, 560], y = v => 200 - v * 1.7;
  const series = [{ name: "Pakistan", color: "var(--pk)", vals: list.map(m => IND.nat[m.i]) }];
  if (level()) series.push({ name: placeName(), color: "var(--s1)", vals: list.map(m => valAt(m.i)?.v) });
  const body = series.map((s, k) => {
    const pts = s.vals.map((v, j) => [xs[j], y(v ?? 0)]);
    const d = "M" + pts.map(p => p.join(",")).join(" L");
    const above = level() === 0 || (k === 1) === (s.vals[0] >= series[0].vals[0]);
    return (k === series.length - 1 ? `<path d="${d} L560,200 L80,200Z" style="fill:${s.color}" opacity=".08"/>` : "") +
      `<path class="draw" d="${d}" fill="none" style="stroke:${s.color}" stroke-width="3"/>` +
      pts.map((p, j) => `<circle cx="${p[0]}" cy="${p[1]}" r="6" style="fill:${s.color};stroke:var(--card)" stroke-width="2" data-tip="${esc(s.name)}, ${list[j].label}: ${s.vals[j]?.toFixed(1)}%"/>
        <text class="v" x="${p[0]}" y="${p[1] + (above ? -12 : 24)}" text-anchor="middle">${s.vals[j]?.toFixed(0)}%</text>`).join("");
  }).join("");
  const key = `<div class="legend">${series.map(s => `<span><i style="background:${s.color}"></i>${esc(s.name)}</span>`).join("")}</div>`;
  return card(cls, "How many children stay in school?", "Share of each age group enrolled at the matching level, PSLM 2019-20",
    key + `<div class="line"><svg viewBox="0 0 640 235" role="img" aria-label="Enrolment from primary to matric">
    <path d="M40 200H600" style="stroke:var(--line)"/>${body}${list.map((m, j) => `<text x="${xs[j]}" y="225" text-anchor="middle">${m.label}</text>`).join("")}</svg></div>`);
}

/* ---------- map ---------- */
const RAMP = ["var(--r0)", "var(--r1)", "var(--r2)", "var(--r3)", "var(--r4)"];
const distByName = new Map(DT.n.map((n, j) => [n, j])), divByName = new Map(DV.n.map((n, j) => [n, j]));
const SHAPES = (() => {
  const px = lon => lon * 0.866 * 40, py = lat => -lat * 40;
  return GEO.features.map(f => {
    const polys = f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates;
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, d = "";
    polys.forEach(poly => poly.forEach(ringPts => {
      d += "M" + ringPts.map(([lon, lat]) => {
        const x = px(lon), y = py(lat);
        x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
        return x.toFixed(1) + "," + y.toFixed(1);
      }).join("L") + "Z";
    }));
    const pr = f.properties;
    return { d, box: [x0, y0, x1, y1], pr, div: divByName.get(pr.division), prov: P.provs.indexOf(pr.province) };
  });
})();
function shapeValue(sh, i) {
  const s = S[IND.s[i]];
  const t = s === SURVEY.D ? undefined : distByName.get(s === SURVEY.P ? sh.pr.d_pslm : sh.pr.d_hies);
  let r = t === undefined ? null : V[3].get(i + "|" + t), lvl = 3;
  if (!r && sh.div !== undefined) { r = V[2].get(i + "|" + sh.div); lvl = 2; }
  return r && r.v != null ? { ...r, lvl, t } : null;
}
function mapBlock(list) {
  const opts = list.filter(m => m.i >= 0);
  const m = opts.find(x => x.i === state.mapInd) || opts[0];
  const i = m.i, recs = SHAPES.map(sh => shapeValue(sh, i));
  const sorted = recs.filter(Boolean).map(r => r.v).sort((a, b) => a - b);
  const q = p => sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))] ?? 0;
  const br = [q(.2), q(.4), q(.6), q(.8)];
  const l = level();
  const inSel = (sh, r) => l === 1 ? sh.prov === state.p : l === 2 ? sh.div === state.d :
    l === 3 ? (sh.pr.d_pslm === DT.n[state.t] || sh.pr.d_hies === DT.n[state.t]) : false;
  const focus = SHAPES.filter((sh, j) => l === 0 ? recs[j] : sh.prov === state.p);
  const b = (focus.length ? focus : SHAPES).reduce((a, sh) => [Math.min(a[0], sh.box[0]), Math.min(a[1], sh.box[1]), Math.max(a[2], sh.box[2]), Math.max(a[3], sh.box[3])], [1e9, 1e9, -1e9, -1e9]);
  const pad = Math.max(b[2] - b[0], b[3] - b[1]) * 0.04;
  const paths = SHAPES.map((sh, j) => {
    const r = recs[j], sel = l && inSel(sh);
    const tip = `${sh.pr.name}, ${sh.pr.province}\n` + (r ? `${m.label}: ${fmt(i, r)}${r.lvl === 2 ? "\n(" + sh.pr.division + " division figure)" : ""}${r.o < SMALL && !isCount(i) ? "\nSmall sample, treat with care" : ""}` : "Not covered by this survey");
    return { sel, html: `<path d="${sh.d}" class="${l === 3 ? (sel ? "sel" : sh.prov === state.p ? "" : "dim") : l && !sel ? "dim" : ""}" style="fill:${r ? RAMP[br.filter(x => r.v > x).length] : "var(--nodata)"}" data-j="${j}" data-tip="${esc(tip)}"/>` };
  });
  paths.sort((a, b2) => a.sel - b2.sel);
  const short = v => fmt(i, { v, b: v });
  const edges = [sorted[0] ?? 0, ...br, sorted[sorted.length - 1] ?? 0];
  const legend = `<div class="legend">${RAMP.map((c, k) => `<span><i style="background:${c}"></i>${short(edges[k])} – ${short(edges[k + 1])}</span>`).join("")}<span><i style="background:var(--nodata)"></i>No data</span></div>`;
  const select = `<select id="mapInd" aria-label="What the map shows">${opts.map(x => `<option value="${x.i}"${x.i === i ? " selected" : ""}>${x.label}</option>`).join("")}</select>`;
  const map = card("c8", "Across the country", `${S[IND.s[i]]}. <span class="hi-light">Darker</span><span class="hi-dark">Brighter</span> means higher. Select a district to open it.`,
    `<div class="map-box"><svg viewBox="${b[0] - pad} ${b[1] - pad} ${b[2] - b[0] + 2 * pad} ${b[3] - b[1] + 2 * pad}" role="img" aria-label="Map of ${esc(m.label)} by district">${paths.map(p => p.html).join("")}</svg></div>${legend}`, select);

  /* ranking: district figures only, limited to the selected province or division */
  const seen = new Set();
  const ranked = SHAPES.map((sh, j) => ({ sh, r: recs[j] }))
    .filter(x => x.r && x.r.lvl === 3 && (isCount(i) || x.r.o >= SMALL) && !seen.has(x.r.t) && seen.add(x.r.t))
    .filter(x => l === 0 || (l === 1 ? x.sh.prov === state.p : x.sh.prov === +DV.p[l === 2 ? state.d : +DT.d[state.t]]))
    .sort((a, b2) => (b2.r.v - a.r.v) * (m.good === -1 ? -1 : 1));
  const row = (x, n) => `<li><button type="button" class="${x.r.t === state.t ? "here" : ""}" data-goto="${x.r.t}"><b class="n">${n}</b><span><strong>${esc(x.sh.pr.name)}</strong><small>${esc(x.sh.pr.province)}</small></span><b>${fmt(i, x.r)}</b></button></li>`;
  const ends = m.good ? ["Doing best", "Needs most attention"] : ["Highest", "Lowest"];
  const body = ranked.length < 2 ? `<p class="sub">This survey has no district figures for this measure, so the map shows divisions.</p>` :
    `<p class="eyebrow">${ends[0]}</p><ol class="rank">${ranked.slice(0, 4).map((x, k) => row(x, k + 1)).join("")}</ol>
     <p class="eyebrow">${ends[1]}</p><ol class="rank">${ranked.slice(-4).map((x, k) => row(x, ranked.length - Math.min(4, ranked.length) + k + 1)).join("")}</ol>`;
  const area = l === 0 ? "all districts" : "districts of " + P.provs[l === 1 ? state.p : +DV.p[l === 2 ? state.d : +DT.d[state.t]]];
  return `<div class="grid">${map}${card("c4", "District ranking", `${m.label}, ${area}${S[IND.s[i]] === SURVEY.H || S[IND.s[i]] === SURVEY.L ? " (rural only)" : ""}`, body)}</div>`;
}

/* ---------- tabs ---------- */
const val = m => valAt(m.i)?.v;
const grid = (...cards) => `<div class="grid">${cards.join("")}</div>`;
const TABS = [
  ["overview", "Overview", "home", () => {
    const jobs = [
      ["Services", val(I("L", "Employment in services", ""))],
      ["Agriculture", val(I("L", "Employment in agriculture", ""))],
      ["Industry", val(I("L", "Employment in industry (mining/manufacturing/utilities/construction)", ""))]];
    return kpis([level() === 3 ? popP : popH, lit, oos, unemp, income, food]) + mapBlock([lit, oos, immun, water, unemp, income, food]) +
      grid(dotPlot([lit, nerP, immun, skilled, water, toilet, power, net], "How does it compare?", "c7"),
        `<div class="c5" style="display:grid;gap:16px;align-content:start;min-width:0">${donut("", "Where people work", "Share of employed people, LFS 2024-25", jobs)}${rings("", "Home and daily life", [water, toilet, power, net])}</div>`);
  }],
  ["education", "Education", "book", () => {
    const adult = I("P", "Adult literacy rate (15 years and older)", "Adults who can read (15+)", 1, "book");
    const ever = I("P", "Ever attended school (10+)", "Ever been to school (10+)", 1, "school");
    const sch = [["Government", val(I("P", "Primary enrolment in government schools", ""))], ["Private", val(I("P", "Primary enrolment in private schools", ""))]];
    const known = sch.reduce((a, x) => a + (x[1] || 0), 0);
    if (known) sch.push(["Other", Math.max(0, 100 - known)]);
    return kpis([lit, adult, nerP, oos, ever]) + mapBlock([lit, adult, ever, oos, nerP, nerM, nerX]) +
      grid(schoolLine("c7"), donut("c5", "Which primary schools?", "Share of primary pupils, PSLM 2019-20", sch)) +
      grid(dotPlot([lit, adult, ever, nerP, nerM, nerX, oos], "Education compared"));
  }],
  ["health", "Health", "heart", () => {
    const diar = I("P", "Children under 5 with diarrhoea in last 15 days", "Young children with recent diarrhoea", -1, "drop");
    const lhw = I("P", "Household visited by Lady Health Worker in last month", "Homes visited by a Lady Health Worker", 1, "home");
    const card2 = I("P", "Immunization card held (children 12-23 months)", "Children with a vaccine card", 1);
    const consult = I("P", "Consulted for treatment when sick (past 2 weeks)", "Sick people who sought care", 1);
    return kpis([immun, skilled, diar, lhw]) + mapBlock([immun, skilled, mothers[0], mothers[2], diar, lhw]) +
      grid(journey("Care for mothers, from pregnancy to after birth", mothers)) +
      grid(dotPlot([immun, card2, consult, lhw, diar], "Child and family health compared"));
  }],
  ["work", "Work & income", "work", () => {
    const status = [["Paid employees", "Paid employees"], ["Own-account", "Own-account (independent) workers"], ["Family helpers", "Contributing family workers / dependent contractors"], ["Employers", "Employers"]]
      .map(([label, n]) => [label, val(I("L", n, ""))]);
    const sect = [["Services", "Employment in services"], ["Agriculture", "Employment in agriculture"], ["Industry", "Employment in industry (mining/manufacturing/utilities/construction)"]]
      .map(([label, n]) => [label, val(I("L", n, ""))]);
    const spend = I("H", "Average monthly household consumption expenditure", "Household spending per month", 0);
    const pci = I("H", "Average monthly per-capita income", "Income per person per month", 1);
    const pcc = I("H", "Average monthly per-capita consumption expenditure", "Spending per person per month", 0);
    const leave = I("L", "Paid employees with paid annual leave", "Employees with paid leave", 1);
    const pension = I("L", "Paid employees with old-age pension coverage", "Employees with a pension", 1);
    return kpis([lfp, unemp, youth, wage, income]) + mapBlock([unemp, lfp, lfpF, youth, wage, income, spend]) +
      grid(donut("c6", "Where people work", "By sector, LFS 2024-25", sect), donut("c6", "How people work", "By job type, LFS 2024-25", status)) +
      grid(rings("c6", "Women and men at work", [lfpF, lfpM, youth]), figures("c6", "Money in the household", "Monthly averages, HIES 2024-25", [income, spend, pci, pcc])) +
      grid(figures("c12", "Conditions for paid employees", "LFS 2024-25", [wage, I("L", "Average actual weekly working hours", "Hours worked per week", 0), leave, pension]));
  }],
  ["living", "Living standards", "drop", () => {
    const drain = I("P", "Connected to covered/underground drainage", "Covered drainage", 1);
    const soap = I("P", "Handwashing place with soap and water", "Soap and water to wash hands", 1);
    const piped = I("P", "Piped water as main drinking source", "Piped water", 1);
    const gas = I("P", "Gas/LPG as main cooking fuel", "Cook with gas or LPG", 1);
    const roof = I("P", "RCC/RBC roof", "Concrete roof", 1);
    const floor = I("P", "Finished floor (tiles/wood/cement/brick)", "Finished floor", 1);
    const garbage = I("P", "Garbage collected (municipal or private)", "Rubbish collected", 1);
    const assets = [["television", "Television"], ["refrigerator", "Refrigerator"], ["washing machine", "Washing machine"], ["motorcycle/scooter", "Motorcycle"], ["car", "Car"], ["solar panel", "Solar panel"]]
      .map(([n, label]) => I("P", "Owns " + n, label, 1));
    const online = [I("H", "Household has internet facility", "Internet at home", 1), net, I("H", "Owns a smart phone (10+)", "Own a smartphone", 1), I("H", "Has bank or mobile-money account (15+)", "Bank or mobile account", 1)];
    return kpis([water, toilet, power, I("H", "Household has internet facility", "Internet at home", 1, "people"), food]) +
      mapBlock([water, toilet, drain, piped, power, gas, garbage, food, online[0]]) +
      grid(rings("c6", "Water and sanitation", [water, piped, toilet, soap, drain, garbage]), rings("c6", "The house", [power, gas, roof, floor])) +
      grid(rings("c6", "What households own", assets), rings("c6", "Phones, internet and banking", online));
  }],
  ["population", "Population", "people", () => {
    const size = I("D", "Average household size", "People per household", 0, "home");
    const birth = I("D", "Crude birth rate (births in 2020 per 1,000 population)", "Births per 1,000 people", 0, "people");
    const death = I("D", "Crude death rate (deaths in 2020 per 1,000 population)", "Deaths per 1,000 people", -1, "people");
    const imr = I("D", "Infant deaths per 1,000 live births (IMR, births of last 3 years)", "Infant deaths per 1,000 births", -1, "heart");
    const kids = I("D", "Mean children ever born (ever-married women 15-49)", "Children per married woman", 0);
    const marry = I("D", "Mean age at first marriage (ever-married women 15-49)", "Women's age at first marriage", 0);
    const young = val(I("D", "Population under 15 years", "")), old = val(I("D", "Population 65 years and above", ""));
    const ages = [["15 to 64", young == null ? null : 100 - young - old], ["Under 15", young], ["65 and over", old]];
    return kpis([popD, size, birth, death, imr]) + mapBlock([size, birth, death, imr, marry]) +
      grid(donut("c6", "Age of the population", "PDS 2020", ages), figures("c6", "Family life", "PDS 2020", [kids, marry, I("D", "Sex ratio (males per 100 females)", "Males per 100 females"), I("D", "Age dependency ratio", "Dependants per 100 working-age")]));
  }],
  ["data", "All data", "table", tableView],
];

/* ---------- full table ---------- */
function tableRows() {
  const f = state.table, out = [];
  for (let i = 0; i < IND.n.length; i++) {
    if (f.s && S[IND.s[i]] !== f.s) continue;
    if (f.dom && IND.d[i] !== f.dom) continue;
    if (f.q && !IND.n[i].toLowerCase().includes(f.q.toLowerCase())) continue;
    const r = valAt(i); if (r) out.push({ i, r });
  }
  return out;
}
const natText = i => isCount(i) ? big(V[0].get(i + "|-1")?.b) : fmt(i, { v: IND.nat[i] });
function tableBody() {
  return tableRows().map(({ i, r }) => `<tr><td>${esc(IND.n[i])}<small>${esc(IND.d[i])} · ${esc(IND.u[i])}</small></td><td>${S[IND.s[i]]}</td>
    <td class="num"><b>${fmt(i, r)}</b><small>${tag(scope(i, r))}</small></td><td class="num">${natText(i)}</td></tr>`).join("") ||
    `<tr><td colspan="4">No indicator matches. Clear the filters to see all of them.</td></tr>`;
}
function tableView() {
  const opt = (list, cur, all) => `<option value="">${all}</option>` + list.map(x => `<option${x === cur ? " selected" : ""}>${esc(x)}</option>`).join("");
  const filters = `<div class="filters"><select id="fSurvey" aria-label="Survey">${opt(S, state.table.s, "All surveys")}</select>
    <select id="fDom" aria-label="Topic">${opt([...new Set(IND.d)].sort(), state.table.dom, "All topics")}</select>
    <input id="fText" type="search" placeholder="Search indicators" aria-label="Search indicators" value="${esc(state.table.q)}">
    <button class="btn" id="csv" type="button">Download CSV</button></div>`;
  return grid(card("c12", "Every indicator", `${IND.n.length} indicators from four surveys, for ${esc(placeName())}`,
    `<div class="scroll"><table><thead><tr><th>Indicator</th><th>Survey</th><th class="num">${esc(placeName())}</th><th class="num">Pakistan</th></tr></thead><tbody id="rows">${tableBody()}</tbody></table></div>`, filters));
}
function downloadCsv() {
  const q = s => `"${String(s).replace(/"/g, '""')}"`;
  const lines = [["Indicator", "Topic", "Survey", "Unit", placeName(), "Note", "Pakistan"].map(q).join(",")]
    .concat(tableRows().map(({ i, r }) => [IND.n[i], IND.d[i], S[IND.s[i]], IND.u[i], isCount(i) ? r.b : r.v, scope(i, r), isCount(i) ? V[0].get(i + "|-1")?.b : IND.nat[i]].map(q).join(",")));
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob(["﻿" + lines.join("\r\n")], { type: "text/csv" }));
  a.download = placeName().replace(/\W+/g, "-") + "-indicators.csv";
  a.click(); URL.revokeObjectURL(a.href);
}

/* ---------- render and controls ---------- */
function options(el, items, blank, cur) {
  el.innerHTML = `<option value="-1">${blank}</option>` + items.map(([v, t]) => `<option value="${v}"${v === cur ? " selected" : ""}>${esc(t)}</option>`).join("");
  el.disabled = !items.length;
}
function render() {
  const p = state.p, d = state.d, l = level();
  options($("selProv"), P.provs.map((n, j) => [j, n]), "All provinces", p);
  options($("selDiv"), DV.n.map((n, j) => [j, n]).filter(([j]) => +DV.p[j] === p), p < 0 ? "Pick a province first" : "All divisions", d);
  options($("selDist"), DT.n.map((n, j) => [j, n]).filter(([j]) => +DT.d[j] === d), d < 0 ? "Pick a division first" : "All districts", state.t);
  $("placeName").textContent = placeName();
  $("crumb").textContent = ["National, survey coverage areas", "Province", P.provs[p] + " / Division", `${P.provs[p]} / ${DV.n[d]} Division / District`][l];
  const tab = TABS.find(t => t[0] === state.tab) || TABS[0];
  $("tabs").innerHTML = TABS.map(([id, label, ic]) => `<button type="button" data-tab="${id}"${id === tab[0] ? ' aria-current="page"' : ""}>${icon(ic)}${label}</button>`).join("");
  $("view").innerHTML = tab[3]();
  spreadDots();
  $("tip").hidden = true;
  const hash = new URLSearchParams({ tab: tab[0] });
  if (p >= 0) hash.set("p", p);
  if (d >= 0) hash.set("d", d);
  if (state.t >= 0) hash.set("t", state.t);
  history.replaceState(null, "", "#" + hash);
}
/* province dots that would hide each other are nudged above or below the line */
function spreadDots() {
  document.querySelectorAll(".track").forEach(track => {
    const w = track.clientWidth, x = el => parseFloat(el.style.left) / 100 * w;
    const placed = [...track.querySelectorAll(".pk, .me")].map(el => [x(el), 0]);
    [...track.querySelectorAll("[class*=pv]")].sort((a, b) => x(a) - x(b)).forEach(el => {
      const at = x(el);
      const y = [0, -7, 7, -14, 14].find(o => placed.every(([px, py]) => Math.abs(px - at) >= 10 || Math.abs(py - o) >= 6)) ?? 0;
      placed.push([at, y]);
      el.style.marginTop = y - 6 + "px";
    });
  });
}
addEventListener("resize", spreadDots);
function setPlace(p, d, t) { state.p = p; state.d = d; state.t = t; render(); }
const goDistrict = t => setPlace(+DV.p[+DT.d[t]], +DT.d[t], t);

$("selProv").onchange = e => setPlace(+e.target.value, -1, -1);
$("selDiv").onchange = e => setPlace(state.p, +e.target.value, -1);
$("selDist").onchange = e => setPlace(state.p, state.d, +e.target.value);
$("reset").onclick = () => setPlace(-1, -1, -1);
$("tabs").onclick = e => { const b = e.target.closest("button"); if (b) { state.tab = b.dataset.tab; state.mapInd = null; render(); } };

$("view").addEventListener("click", e => {
  if (e.target.id === "csv") return downloadCsv();
  const row = e.target.closest("[data-goto]");
  if (row) return goDistrict(+row.dataset.goto);
  const path = e.target.closest("path[data-j]");
  if (!path) return;
  const sh = SHAPES[+path.dataset.j];
  const t = distByName.get(sh.pr.d_pslm) ?? distByName.get(sh.pr.d_hies);
  if (t !== undefined) goDistrict(t);
  else if (sh.div !== undefined) setPlace(+DV.p[sh.div], sh.div, -1);
});
$("view").addEventListener("change", e => {
  if (e.target.id === "mapInd") { state.mapInd = +e.target.value; render(); }
  if (e.target.id === "fSurvey") { state.table.s = e.target.value; $("rows").innerHTML = tableBody(); }
  if (e.target.id === "fDom") { state.table.dom = e.target.value; $("rows").innerHTML = tableBody(); }
});
$("view").addEventListener("input", e => {
  if (e.target.id === "fText") { state.table.q = e.target.value; $("rows").innerHTML = tableBody(); }
});

document.addEventListener("mousemove", e => {
  const el = e.target.closest?.("[data-tip]"), tip = $("tip");
  if (!el) { tip.hidden = true; return; }
  tip.textContent = el.dataset.tip; tip.hidden = false;
  tip.style.left = Math.min(e.clientX + 14, innerWidth - tip.offsetWidth - 8) + "px";
  tip.style.top = Math.min(e.clientY + 14, innerHeight - tip.offsetHeight - 8) + "px";
});

/* search box */
const PLACES = [
  ...DT.n.map((n, j) => ({ n, kind: "District", go: () => goDistrict(j) })),
  ...DV.n.map((n, j) => ({ n, kind: "Division", go: () => setPlace(+DV.p[j], j, -1) })),
  ...P.provs.map((n, j) => ({ n, kind: "Province", go: () => setPlace(j, -1, -1) })),
];
let hits = [], at = 0;
function suggest() {
  const q = $("search").value.trim().toLowerCase();
  hits = q ? PLACES.filter(x => x.n.toLowerCase().includes(q))
    .sort((a, b) => b.n.toLowerCase().startsWith(q) - a.n.toLowerCase().startsWith(q)).slice(0, 8) : [];
  $("suggest").hidden = !q;
  $("suggest").innerHTML = hits.map((x, k) => `<li><button type="button" data-k="${k}" class="${k === at ? "on" : ""}"><span>${esc(x.n)}</span><small>${x.kind}</small></button></li>`).join("") ||
    `<li><button type="button" disabled>No place with that name</button></li>`;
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

/* open on the tab and place named in the address, so a view can be shared as a link */
(() => {
  const h = new URLSearchParams(location.hash.slice(1));
  const num = (k, max) => { const v = h.has(k) ? +h.get(k) : -1; return Number.isInteger(v) && v >= 0 && v < max ? v : -1; };
  state.tab = h.get("tab") || "overview";
  const t = num("t", DT.n.length), d = t >= 0 ? +DT.d[t] : num("d", DV.n.length);
  state.t = t; state.d = d; state.p = d >= 0 ? +DV.p[d] : num("p", P.provs.length);
  render();
})();
